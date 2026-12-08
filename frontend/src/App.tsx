import { useEffect, useState } from "react";
import { Card } from "@/components/ui/card";

export function App() {
  const [message, setMessage] = useState("Verificando a conexão com a API…");

  useEffect(() => {
    const request = new AbortController();

    async function checkHealth() {
      try {
        const response = await fetch("/health", { signal: request.signal });
        if (!response.ok) throw new Error("A API respondeu com erro.");
        const body: unknown = await response.json();
        if (
          typeof body !== "object" ||
          body === null ||
          !("status" in body) ||
          body.status !== "ok"
        ) {
          throw new Error("Resposta inesperada da API.");
        }
        setMessage("API disponível.");
      } catch {
        if (!request.signal.aborted) setMessage("API indisponível.");
      }
    }

    void checkHealth();
    return () => request.abort();
  }, []);

  return (
    <main className="grid min-h-dvh place-items-center p-5">
      <Card aria-labelledby="title" className="w-full max-w-md">
        <h1 id="title" className="text-3xl font-semibold tracking-tight">
          ReservaFlow
        </h1>
        <p role="status" className="text-muted-foreground text-sm">
          {message}
        </p>
        <a
          href="/docs"
          className="text-primary w-fit rounded text-sm font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-4"
        >
          Documentação da API
        </a>
      </Card>
    </main>
  );
}
