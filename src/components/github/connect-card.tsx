"use client";

import * as React from "react";
import { Eye, EyeOff, Github, KeyRound, Loader2, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

interface ConnectCardProps {
  onConnect: (token: string) => void;
  loading: boolean;
  error: string | null;
}

export function ConnectCard({ onConnect, loading, error }: ConnectCardProps) {
  const [token, setToken] = React.useState("");
  const [show, setShow] = React.useState(false);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = token.trim();
    if (!trimmed || loading) return;
    onConnect(trimmed);
  };

  return (
    <Card className="w-full max-w-md border-zinc-200/80 shadow-sm">
      <CardHeader className="space-y-3 text-center">
        <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-zinc-900 text-white shadow-sm">
          <Github className="size-7" />
        </div>
        <div>
          <CardTitle className="text-2xl">Conecta tu GitHub</CardTitle>
          <CardDescription className="mt-1">
            Pega tu token de acceso para listar y gestionar tus repositorios.
          </CardDescription>
        </div>
      </CardHeader>
      <form onSubmit={submit}>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="gh-token" className="flex items-center gap-1.5">
              <KeyRound className="size-3.5 text-muted-foreground" />
              Token de acceso personal
            </Label>
            <div className="relative">
              <Input
                id="gh-token"
                type={show ? "text" : "password"}
                autoComplete="off"
                spellCheck={false}
                placeholder="ghp_...  /  github_pat_..."
                value={token}
                onChange={(e) => setToken(e.target.value)}
                className="pr-10 font-mono text-sm"
                disabled={loading}
              />
              <button
                type="button"
                onClick={() => setShow((s) => !s)}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-accent hover:text-foreground"
                aria-label={show ? "Ocultar token" : "Mostrar token"}
                tabIndex={-1}
              >
                {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <p className="text-xs text-muted-foreground">
              El token se guarda solo en tu navegador y se envía únicamente a
              esta app para hablar con GitHub.
            </p>
          </div>

          <Alert className="border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-900/40 dark:bg-emerald-950/30 dark:text-emerald-200">
            <ShieldCheck className="size-4 text-emerald-600 dark:text-emerald-400" />
            <AlertTitle className="text-sm font-medium">
              Permisos necesarios
            </AlertTitle>
            <AlertDescription className="text-xs">
              Para ver repos: <code className="font-mono">repo</code> (o
              <code className="ml-1 font-mono">public_repo</code> solo para
              públicos). Para eliminar: <code className="font-mono">delete_repo</code>.
            </AlertDescription>
          </Alert>

          {error && (
            <Alert variant="destructive">
              <AlertDescription className="text-sm">{error}</AlertDescription>
            </Alert>
          )}
        </CardContent>
        <CardFooter className="flex flex-col gap-3">
          <Button
            type="submit"
            className="w-full bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-600 dark:hover:bg-emerald-500"
            disabled={loading || !token.trim()}
          >
            {loading ? (
              <>
                <Loader2 className="size-4 animate-spin" />
                Conectando…
              </>
            ) : (
              <>
                <Github className="size-4" />
                Conectar y listar repositorios
              </>
            )}
          </Button>
          <a
            href="https://github.com/settings/tokens/new?scopes=repo,delete_repo&description=Repo%20Cleaner"
            target="_blank"
            rel="noopener noreferrer"
            className="text-center text-xs text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
          >
            ¿No tienes un token? Crea uno en GitHub ↗
          </a>
        </CardFooter>
      </form>
    </Card>
  );
}
