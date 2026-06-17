"use client";

import * as React from "react";
import { toast } from "sonner";
import {
  Github,
  LogOut,
  RefreshCw,
  Trash2,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { ConnectCard } from "@/components/github/connect-card";
import { RepoList } from "@/components/github/repo-list";
import { DeleteDialog } from "@/components/github/delete-dialog";
import type {
  DeleteResult,
  DeleteTarget,
  GitHubRepo,
  GitHubUser,
} from "@/lib/github-types";

const TOKEN_KEY = "gh-repo-cleaner:token";

type ConnStatus = "idle" | "connecting" | "connected" | "error";
type DeletePhase = "confirm" | "deleting" | "results";

export default function Home() {
  const [token, setToken] = React.useState<string | null>(null);
  const [user, setUser] = React.useState<GitHubUser | null>(null);
  const [repos, setRepos] = React.useState<GitHubRepo[]>([]);
  const [status, setStatus] = React.useState<ConnStatus>("idle");
  const [connectError, setConnectError] = React.useState<string | null>(null);
  const [loadingRepos, setLoadingRepos] = React.useState(false);
  const [reposError, setReposError] = React.useState<string | null>(null);
  const [selected, setSelected] = React.useState<Set<number>>(new Set());

  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [deletePhase, setDeletePhase] = React.useState<DeletePhase>("confirm");
  const [deleteTargets, setDeleteTargets] = React.useState<DeleteTarget[]>([]);
  const [deleteResults, setDeleteResults] = React.useState<DeleteResult[]>([]);

  // ---- Token persistence + auto-connect on first load ----
  React.useEffect(() => {
    const saved =
      typeof window !== "undefined" ? localStorage.getItem(TOKEN_KEY) : null;
    if (saved) {
      void connect(saved, { silent: true });
    }
  }, []);

  // ---- API helpers ----
  async function connect(rawToken: string, opts?: { silent?: boolean }) {
    const t = rawToken.trim();
    setStatus("connecting");
    setConnectError(null);
    try {
      const verifyRes = await fetch("/api/github/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: t }),
      });
      const verifyData = await verifyRes.json().catch(() => ({}));
      if (!verifyRes.ok) {
        throw new Error(verifyData?.error ?? "No se pudo verificar el token.");
      }
      const u = verifyData.user as GitHubUser;
      setUser(u);
      setToken(t);
      setStatus("connected");
      if (typeof window !== "undefined") localStorage.setItem(TOKEN_KEY, t);
      if (!opts?.silent) {
        toast.success(`Conectado como ${u.login}`);
      }
      void loadRepos(t);
    } catch (err) {
      setStatus("error");
      setConnectError(
        err instanceof Error ? err.message : "Error al conectar con GitHub."
      );
      if (opts?.silent && typeof window !== "undefined") {
        localStorage.removeItem(TOKEN_KEY);
      }
    }
  }

  async function loadRepos(t: string) {
    setLoadingRepos(true);
    setReposError(null);
    try {
      const res = await fetch("/api/github/repos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: t }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "No se pudieron cargar los repositorios.");
      }
      setRepos((data.repos as GitHubRepo[]) ?? []);
    } catch (err) {
      setReposError(
        err instanceof Error ? err.message : "Error al listar repositorios."
      );
    } finally {
      setLoadingRepos(false);
    }
  }

  function disconnect() {
    setToken(null);
    setUser(null);
    setRepos([]);
    setSelected(new Set());
    setStatus("idle");
    setConnectError(null);
    setReposError(null);
    if (typeof window !== "undefined") localStorage.removeItem(TOKEN_KEY);
    toast.message("Sesión cerrada");
  }

  // ---- Selection handlers ----
  function toggle(id: number) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function toggleAll(visibleIds: number[], select: boolean) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (select) visibleIds.forEach((id) => next.add(id));
      else visibleIds.forEach((id) => next.delete(id));
      return next;
    });
  }

  function clearSelection() {
    setSelected(new Set());
  }

  // ---- Delete flow ----
  function openDelete() {
    const targets: DeleteTarget[] = repos
      .filter((r) => selected.has(r.id))
      .map((r) => ({
        owner: r.owner.login,
        repo: r.name,
        fullName: r.full_name,
      }));
    if (!targets.length) return;
    setDeleteTargets(targets);
    setDeleteResults([]);
    setDeletePhase("confirm");
    setDeleteOpen(true);
  }

  async function confirmDelete() {
    if (!token) return;
    setDeletePhase("deleting");
    try {
      const res = await fetch("/api/github/delete", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, repos: deleteTargets }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data?.error ?? "Error al eliminar repositorios.");
      }
      const results = (data.results as DeleteResult[]) ?? [];
      setDeleteResults(results);
      setDeletePhase("results");
      const ok = results.filter((r) => r.ok).length;
      const fail = results.length - ok;
      if (fail === 0) {
        toast.success(`Se eliminaron ${ok} repositorios`);
      } else {
        toast.warning(`${ok} eliminados, ${fail} con error`);
      }
    } catch (err) {
      setDeletePhase("results");
      setDeleteResults(
        deleteTargets.map((t) => ({
          fullName: t.fullName,
          ok: false,
          status: "error" as const,
          error:
            err instanceof Error ? err.message : "Error al eliminar.",
        }))
      );
      toast.error("Error al eliminar repositorios");
    }
  }

  function closeDelete() {
    // Remove successfully-deleted repos from the list and clear selection.
    const deletedFullNames = new Set(
      deleteResults.filter((r) => r.ok).map((r) => r.fullName)
    );
    if (deletedFullNames.size > 0) {
      setRepos((prev) => prev.filter((r) => !deletedFullNames.has(r.full_name)));
    }
    setSelected(new Set());
    setDeleteTargets([]);
    setDeleteResults([]);
    setDeleteOpen(false);
  }

  const selectedCount = selected.size;

  return (
    <div className="flex min-h-screen flex-col bg-zinc-50 dark:bg-zinc-950">
      {/* Header */}
      <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/80 backdrop-blur supports-[backdrop-filter]:bg-white/60 dark:border-zinc-800 dark:bg-zinc-950/80 dark:supports-[backdrop-filter]:bg-zinc-950/60">
        <div className="mx-auto flex h-14 w-full max-w-4xl items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="flex size-8 items-center justify-center rounded-lg bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900">
              <Github className="size-4" />
            </div>
            <div className="leading-tight">
              <p className="text-sm font-semibold">Repo Cleaner</p>
              <p className="hidden text-[11px] text-muted-foreground sm:block">
                Limpia tus repositorios de GitHub
              </p>
            </div>
          </div>

          {user && (
            <div className="flex items-center gap-2">
              <a
                href={user.html_url}
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-2 rounded-full border border-zinc-200 py-1 pl-1 pr-3 transition-colors hover:bg-zinc-100 dark:border-zinc-800 dark:hover:bg-zinc-800"
              >
                <Avatar className="size-6">
                  <AvatarImage src={user.avatar_url} alt={user.login} />
                  <AvatarFallback className="text-[10px]">
                    {user.login.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span className="max-w-[10rem] truncate text-sm font-medium">
                  {user.login}
                </span>
              </a>
              <Button
                variant="ghost"
                size="icon"
                onClick={disconnect}
                title="Cerrar sesión"
              >
                <LogOut className="size-4" />
              </Button>
            </div>
          )}
        </div>
      </header>

      {/* Main */}
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6 sm:py-8">
        {status !== "connected" && status !== "connecting" ? (
          <div className="flex flex-col items-center justify-center py-8 sm:py-16">
            <div className="mb-6 text-center">
              <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">
                Limpia tus repositorios de GitHub
              </h1>
              <p className="mt-2 max-w-md text-sm text-muted-foreground">
                Pega tu token de acceso, lista tus repos del más viejo al más
                actual y elimina los que ya no necesitas — todo desde una vista
                sencilla.
              </p>
            </div>
            <ConnectCard
              onConnect={(t) => void connect(t)}
              loading={status === "connecting"}
              error={connectError}
            />
            <FeatureGrid />
          </div>
        ) : status === "connecting" ? (
          <div className="flex flex-col items-center justify-center gap-3 py-24">
            <RefreshCw className="size-6 animate-spin text-muted-foreground" />
            <p className="text-sm text-muted-foreground">Conectando con GitHub…</p>
          </div>
        ) : (
          <div className="space-y-4">
            {user && (
              <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                <Avatar className="size-5">
                  <AvatarImage src={user.avatar_url} alt={user.login} />
                  <AvatarFallback className="text-[9px]">
                    {user.login.slice(0, 2).toUpperCase()}
                  </AvatarFallback>
                </Avatar>
                <span>
                  Conectado como{" "}
                  <strong className="text-foreground">{user.login}</strong>
                </span>
                <Badge
                  variant="secondary"
                  className="bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300"
                >
                  {repos.length} repositorios
                </Badge>
              </div>
            )}

            <RepoList
              repos={repos}
              loading={loadingRepos}
              error={reposError}
              selected={selected}
              onToggle={toggle}
              onToggleAll={toggleAll}
              onClearSelection={clearSelection}
              onRefresh={() => token && void loadRepos(token)}
            />
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-zinc-200 bg-white py-4 dark:border-zinc-800 dark:bg-zinc-950">
        <div className="mx-auto w-full max-w-4xl px-4 text-center text-xs text-muted-foreground">
          Hecho con Next.js · El token se guarda solo en tu navegador ·{" "}
          <a
            href="https://docs.github.com/es/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens"
            target="_blank"
            rel="noopener noreferrer"
            className="underline-offset-2 hover:underline"
          >
            Cómo crear un token
          </a>
        </div>
      </footer>

      {/* Floating delete bar */}
      {selectedCount > 0 && status === "connected" && (
        <div className="pointer-events-none fixed inset-x-0 bottom-4 z-40 flex justify-center px-4 sm:bottom-6">
          <div className="pointer-events-auto flex items-center gap-3 rounded-full border border-zinc-200 bg-white px-3 py-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900">
            <span className="pl-2 text-sm font-medium tabular-nums">
              {selectedCount} seleccionado{selectedCount === 1 ? "" : "s"}
            </span>
            <Button
              variant="ghost"
              size="sm"
              onClick={clearSelection}
              className="h-8"
            >
              Limpiar
            </Button>
            <Button
              size="sm"
              variant="destructive"
              onClick={openDelete}
              className="h-8"
            >
              <Trash2 className="size-4" />
              Eliminar
            </Button>
          </div>
        </div>
      )}

      {/* Delete dialog */}
      <DeleteDialog
        open={deleteOpen}
        phase={deletePhase}
        targets={deleteTargets}
        results={deleteResults}
        onConfirm={confirmDelete}
        onClose={closeDelete}
      />
    </div>
  );
}

function FeatureGrid() {
  const features = [
    {
      title: "Pega tu token",
      body: "Conecta en segundos con un Personal Access Token de GitHub.",
    },
    {
      title: "Del más viejo al actual",
      body: "Tus repos se listan ordenados por fecha de creación, ascendente.",
    },
    {
      title: "Selecciona y elimina",
      body: "Marca los que sobran y bórralos en lote. Reversible: nunca.",
    },
  ];
  return (
    <div className="mt-10 grid w-full max-w-3xl grid-cols-1 gap-3 sm:grid-cols-3">
      {features.map((f, i) => (
        <div
          key={f.title}
          className="rounded-xl border border-zinc-200 bg-white p-4 dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="mb-2 flex size-7 items-center justify-center rounded-lg bg-emerald-100 text-sm font-bold text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400">
            {i + 1}
          </div>
          <p className="text-sm font-semibold">{f.title}</p>
          <p className="mt-1 text-xs text-muted-foreground">{f.body}</p>
        </div>
      ))}
    </div>
  );
}
