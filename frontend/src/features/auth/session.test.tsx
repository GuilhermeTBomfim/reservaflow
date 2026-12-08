import {
  AxiosError,
  type AxiosAdapter,
  type InternalAxiosRequestConfig,
} from "axios";
import { afterEach, expect, test, vi } from "vitest";
import { api, authHttp, signOut, useSession } from "@/features/auth/session";
import { queryClient } from "@/lib/query-client";

const authAdapter = authHttp.defaults.adapter;
const apiAdapter = api.defaults.adapter;

function response(
  config: InternalAxiosRequestConfig,
  status: number,
  data: unknown = {},
) {
  return { config, status, statusText: "", data, headers: {} };
}

function unauthorized(config: InternalAxiosRequestConfig) {
  return new AxiosError(
    "Unauthorized",
    "ERR_BAD_REQUEST",
    config,
    undefined,
    response(config, 401),
  );
}

function authenticated() {
  useSession.setState({
    status: "active",
    token: "initial-token",
    user: {
      id: 1,
      email: "test@example.org",
      name: "Conta",
      last_name: "Teste",
      role: "collaborator",
    },
  });
}

afterEach(() => {
  authHttp.defaults.adapter = authAdapter;
  api.defaults.adapter = apiAdapter;
  queryClient.clear();
  useSession.setState({
    status: "initial",
    user: null,
    token: null,
    logoutFailed: false,
  });
});

test("401 concorrentes compartilham a mesma renovação e repetem só as leituras", async () => {
  authenticated();
  const rejected: string[] = [];
  const writes: unknown[] = [];
  let releaseRefresh = () => {};
  const waitForRefresh = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });
  const refresh = vi.fn<AxiosAdapter>(async (config) => {
    await waitForRefresh;
    return response(config, 200, { access_token: "renewed-token" });
  });
  authHttp.defaults.adapter = refresh;
  api.defaults.adapter = async (config) => {
    if (config.method === "post") {
      writes.push(config.headers.get("Authorization"));
      throw unauthorized(config);
    }
    if (config.headers.get("Authorization") === "Bearer initial-token") {
      rejected.push(config.url ?? "");
      throw unauthorized(config);
    }
    return response(config, 200, config.url);
  };

  const first = api.get("/first");
  const second = api.get("/second");
  await vi.waitFor(() => expect(rejected).toEqual(["/first", "/second"]));
  expect(refresh).toHaveBeenCalledTimes(1);
  const write = expect(api.post("/write")).rejects.toMatchObject({
    response: { status: 401 },
  });
  expect(writes).toEqual([]);
  releaseRefresh();
  await write;
  expect(
    (await Promise.all([first, second])).map((reply) => reply.data),
  ).toEqual(["/first", "/second"]);
  expect(refresh).toHaveBeenCalledTimes(1);
  expect(writes).toEqual(["Bearer renewed-token"]);
});

test("logout limpa cache e memória e aguarda a rotação antes de revogar a sessão", async () => {
  authenticated();
  queryClient.setQueryData(["private", "profile"], {
    email: "test@example.org",
  });
  let releaseRefresh = () => {};
  const waitForRefresh = new Promise<void>((resolve) => {
    releaseRefresh = resolve;
  });
  const routes: string[] = [];
  authHttp.defaults.adapter = async (config) => {
    routes.push(config.url ?? "");
    if (config.url === "/refresh") {
      await waitForRefresh;
      return response(config, 200, { access_token: "late-token" });
    }
    return response(config, 204);
  };
  api.defaults.adapter = async (config) => {
    throw unauthorized(config);
  };

  const reading = api.get("/private").catch((error: unknown) => error);
  await vi.waitFor(() => expect(routes).toEqual(["/refresh"]));
  const exiting = signOut();
  expect(useSession.getState()).toMatchObject({
    status: "guest",
    token: null,
    user: null,
  });
  expect(queryClient.getQueryData(["private", "profile"])).toBeUndefined();
  releaseRefresh();
  await exiting;
  expect(await reading).toBeInstanceOf(AxiosError);
  expect(routes).toEqual(["/refresh", "/logout"]);
  expect(useSession.getState().token).toBeNull();
});
