import axios, { type InternalAxiosRequestConfig } from "axios";
import { create } from "zustand";
import { queryClient } from "@/lib/query-client";

export type Role = "master" | "admin" | "collaborator";
export type SessionUser = {
  id: number;
  name: string;
  last_name: string;
  email: string;
  role: Role;
};

type SessionStatus = "initial" | "active" | "guest" | "unavailable";
type SessionState = {
  status: SessionStatus;
  token: string | null;
  user: SessionUser | null;
  logoutFailed: boolean;
};

export const useSession = create<SessionState>(() => ({
  status: "initial",
  token: null,
  user: null,
  logoutFailed: false,
}));

export const authHttp = axios.create({
  baseURL: "/api/auth",
  allowAbsoluteUrls: false,
  timeout: 12_000,
});
export const api = axios.create({
  baseURL: "/api",
  allowAbsoluteUrls: false,
  timeout: 12_000,
});

let generation = 0;
let refreshFlight: Promise<string> | undefined;
let restoreFlight: Promise<void> | undefined;
let logoutFlight: Promise<void> | undefined;

function clearSession(status: SessionStatus) {
  generation += 1;
  useSession.setState({ status, token: null, user: null, logoutFailed: false });
  // Clearing the query client also cancels its in-flight private queries.
  queryClient.clear();
}

export function responseStatus(error: unknown) {
  return axios.isAxiosError(error) ? error.response?.status : undefined;
}

function expiresSoon(token: string) {
  const payload = token.split(".")[1];
  if (!payload) return false;
  try {
    const { exp } = JSON.parse(
      atob(payload.replace(/-/g, "+").replace(/_/g, "/")),
    ) as {
      exp?: unknown;
    };
    return typeof exp === "number" && exp <= Date.now() / 1000 + 5;
  } catch {
    return false;
  }
}

async function readUser(token: string) {
  const { data } = await authHttp.get<SessionUser>("/me", {
    headers: { Authorization: `Bearer ${token}` },
  });
  return data;
}

function refreshToken() {
  if (refreshFlight) return refreshFlight;

  const started = generation;
  const expectedUser = useSession.getState().user;
  refreshFlight = authHttp
    .post<{ access_token: string }>("/refresh")
    .then(async ({ data }) => {
      if (started !== generation) throw new axios.CanceledError();
      if (expectedUser) {
        const user = await readUser(data.access_token);
        if (started !== generation) throw new axios.CanceledError();
        if (user.id !== expectedUser.id || user.role !== expectedUser.role) {
          clearSession("guest");
          throw new axios.CanceledError();
        }
        useSession.setState({ token: data.access_token, user });
      } else {
        useSession.setState({ token: data.access_token });
      }
      return data.access_token;
    })
    .catch((error: unknown) => {
      if (started === generation) {
        clearSession(responseStatus(error) === 401 ? "guest" : "unavailable");
      }
      throw error;
    })
    .finally(() => {
      refreshFlight = undefined;
    });
  return refreshFlight;
}

async function loadUser(token: string, started: number) {
  const user = await readUser(token);
  if (started !== generation) throw new axios.CanceledError();
  useSession.setState({ status: "active", token, user });
}

export function restoreSession() {
  if (restoreFlight) return restoreFlight;
  if (useSession.getState().status !== "initial") return Promise.resolve();

  const started = generation;
  restoreFlight = refreshToken()
    .then((token) => loadUser(token, started))
    .catch((error: unknown) => {
      if (started === generation) {
        clearSession(responseStatus(error) === 401 ? "guest" : "unavailable");
      }
    })
    .finally(() => {
      restoreFlight = undefined;
    });
  return restoreFlight;
}

export function retryRestore() {
  useSession.setState({ status: "initial" });
  return restoreSession();
}

export async function signIn(credentials: { email: string; password: string }) {
  await logoutFlight;
  const previousRefresh = refreshFlight;
  clearSession("guest");
  const started = generation;
  await previousRefresh?.catch(() => undefined);

  try {
    const { data } = await authHttp.post<{ access_token: string }>(
      "/login",
      credentials,
    );
    await loadUser(data.access_token, started);
  } catch (error) {
    if (started === generation) clearSession("guest");
    throw error;
  }
}

export function signOut() {
  if (logoutFlight) return logoutFlight;

  const previousRefresh = refreshFlight;
  clearSession("guest");
  const started = generation;
  logoutFlight = Promise.resolve(previousRefresh)
    .catch(() => undefined)
    .then(() => authHttp.post("/logout"))
    .then(() => undefined)
    .catch(() => {
      if (started === generation) useSession.setState({ logoutFailed: true });
    })
    .finally(() => {
      logoutFlight = undefined;
    });
  return logoutFlight;
}

type SessionRequest = InternalAxiosRequestConfig & {
  sessionGeneration?: number;
  usedToken?: string;
  retried?: boolean;
};

api.interceptors.request.use(async (config: SessionRequest) => {
  const started = config.sessionGeneration ?? generation;
  const currentToken = useSession.getState().token;
  if (started === generation && !config.signal?.aborted) {
    if (refreshFlight) await refreshFlight;
    else if (currentToken && !config.retried && expiresSoon(currentToken))
      await refreshToken();
  }
  if (started !== generation || config.signal?.aborted) {
    throw new axios.CanceledError();
  }
  const { token } = useSession.getState();
  config.sessionGeneration = started;
  if (token) {
    config.usedToken = token;
    config.headers.set("Authorization", `Bearer ${token}`);
  }
  return config;
});

api.interceptors.response.use(
  (response) => {
    const request: SessionRequest = response.config;
    if (request.usedToken && request.sessionGeneration !== generation) {
      throw new axios.CanceledError();
    }
    return response;
  },
  async (error: unknown) => {
    if (!axios.isAxiosError(error) || error.response?.status !== 401)
      throw error;
    const request: SessionRequest | undefined = error.config;
    const state = useSession.getState();
    if (
      !request?.usedToken ||
      request.retried ||
      request.sessionGeneration !== generation ||
      !state.token ||
      !["get", "head"].includes(request.method ?? "")
    ) {
      throw error;
    }

    request.retried = true;
    // A slower 401 may arrive after another request has already renewed the token.
    if (state.token === request.usedToken) await refreshToken();
    if (generation !== request.sessionGeneration || request.signal?.aborted) {
      throw new axios.CanceledError();
    }
    return api.request(request);
  },
);
