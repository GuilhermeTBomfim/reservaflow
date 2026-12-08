import {
  ArrowUpRight,
  CheckCircle2,
  CircleAlert,
  LoaderCircle,
  Server,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router";
import { Card } from "@/components/ui/card";

const healthStatus = {
  pending: {
    message: "Verificando a conexão com a API…",
    icon: LoaderCircle,
    color: "text-muted-foreground motion-safe:animate-spin",
  },
  available: {
    message: "API disponível.",
    icon: CheckCircle2,
    color: "text-success",
  },
  unavailable: {
    message: "API indisponível.",
    icon: CircleAlert,
    color: "text-danger",
  },
};

export function HomePage() {
  const [health, setHealth] = useState<keyof typeof healthStatus>("pending");
  const { message, icon: StatusIcon, color } = healthStatus[health];

  useEffect(() => {
    const request = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch("/health", { signal: request.signal });
        if (!response.ok) throw new Error("A API respondeu com erro.");
        const body: unknown = await response.json();
        const available =
          typeof body === "object" &&
          body !== null &&
          "status" in body &&
          body.status === "ok";
        if (!request.signal.aborted)
          setHealth(available ? "available" : "unavailable");
      } catch {
        if (!request.signal.aborted) setHealth("unavailable");
      }
    }

    void checkHealth();
    return () => request.abort();
  }, []);

  return (
    <div className="grid gap-7">
      <div>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          ReservaFlow
        </h1>
        <p className="text-muted-foreground mt-2 text-sm sm:text-base">
          Sistema de reservas de recursos compartilhados.
        </p>
        <Link
          to="/entrar"
          className="bg-primary text-primary-foreground hover:bg-accent-foreground mt-5 inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold"
        >
          Entrar
        </Link>
      </div>

      <Card aria-labelledby="api-title" className="w-full max-w-lg gap-5">
        <div className="flex items-start gap-4">
          <span className="bg-accent text-accent-foreground grid size-11 shrink-0 place-items-center rounded-xl">
            <Server aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <h2 id="api-title" className="font-semibold">
              Conexão com a API
            </h2>
            <p
              role="status"
              className="text-muted-foreground mt-1 flex items-center gap-2 text-sm"
            >
              <StatusIcon
                aria-hidden="true"
                className={`size-4 shrink-0 ${color}`}
              />
              {message}
            </p>
          </div>
        </div>
        <a
          href="/docs"
          className="border-input hover:bg-accent text-accent-foreground inline-flex min-h-10 w-fit items-center gap-2 rounded-lg border px-3 text-sm font-medium"
        >
          Documentação da API
          <ArrowUpRight aria-hidden="true" className="size-4 shrink-0" />
        </a>
      </Card>
    </div>
  );
}
