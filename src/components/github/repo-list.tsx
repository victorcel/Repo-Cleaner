"use client";

import * as React from "react";
import {
  CheckCheck,
  FolderX,
  ListFilter,
  Loader2,
  RefreshCw,
  Search,
  Square,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { languageColor } from "@/lib/github-format";
import type { GitHubRepo } from "@/lib/github-types";
import { RepoItem } from "./repo-item";

export type RepoFilter = "all" | "public" | "private" | "forks" | "archived";

interface RepoListProps {
  repos: GitHubRepo[];
  loading: boolean;
  error: string | null;
  selected: Set<number>;
  onToggle: (id: number) => void;
  onToggleAll: (visibleIds: number[], select: boolean) => void;
  onClearSelection: () => void;
  onRefresh: () => void;
}

const FILTERS: { value: RepoFilter; label: string }[] = [
  { value: "all", label: "Todos" },
  { value: "private", label: "Privados" },
  { value: "public", label: "Públicos" },
  { value: "forks", label: "Forks" },
  { value: "archived", label: "Archivados" },
];

const LANG_ALL = "all";
const YEAR_ALL = "all";
const LANG_NONE = "__none__"; // repos without a language

export function RepoList({
  repos,
  loading,
  error,
  selected,
  onToggle,
  onToggleAll,
  onClearSelection,
  onRefresh,
}: RepoListProps) {
  const [search, setSearch] = React.useState("");
  const [filter, setFilter] = React.useState<RepoFilter>("all");
  const [language, setLanguage] = React.useState<string>(LANG_ALL);
  const [year, setYear] = React.useState<string>(YEAR_ALL);

  // Build the language options (unique, sorted alphabetically) with counts.
  const languageOptions = React.useMemo(() => {
    const counts = new Map<string, number>();
    let noneCount = 0;
    for (const r of repos) {
      if (r.language) {
        counts.set(r.language, (counts.get(r.language) ?? 0) + 1);
      } else {
        noneCount += 1;
      }
    }
    const list = Array.from(counts.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => a.name.localeCompare(b.name));
    if (noneCount > 0) {
      list.push({ name: LANG_NONE, count: noneCount });
    }
    return list;
  }, [repos]);

  // Build the year options (unique creation years, newest first) with counts.
  const yearOptions = React.useMemo(() => {
    const counts = new Map<number, number>();
    for (const r of repos) {
      const y = new Date(r.created_at).getFullYear();
      if (Number.isNaN(y)) continue;
      counts.set(y, (counts.get(y) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .map(([y, count]) => ({ year: y, count }))
      .sort((a, b) => b.year - a.year);
  }, [repos]);

  const filtered = React.useMemo(() => {
    const q = search.trim().toLowerCase();
    return repos.filter((r) => {
      if (filter === "private" && !r.private) return false;
      if (filter === "public" && r.private) return false;
      if (filter === "forks" && !r.fork) return false;
      if (filter === "archived" && !r.archived) return false;
      if (language !== LANG_ALL) {
        if (language === LANG_NONE) {
          if (r.language) return false;
        } else if (r.language !== language) {
          return false;
        }
      }
      if (year !== YEAR_ALL) {
        const y = new Date(r.created_at).getFullYear();
        if (String(y) !== year) return false;
      }
      if (q) {
        const hay = `${r.name} ${r.full_name} ${
          r.description ?? ""
        } ${r.language ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [repos, search, filter, language, year]);

  const visibleIds = React.useMemo(() => filtered.map((r) => r.id), [filtered]);
  const allVisibleSelected =
    visibleIds.length > 0 && visibleIds.every((id) => selected.has(id));
  const someVisibleSelected =
    visibleIds.some((id) => selected.has(id)) && !allVisibleSelected;

  const hasActiveFilters =
    filter !== "all" ||
    language !== LANG_ALL ||
    year !== YEAR_ALL ||
    search.trim() !== "";

  function clearAllFilters() {
    setSearch("");
    setFilter("all");
    setLanguage(LANG_ALL);
    setYear(YEAR_ALL);
  }

  if (loading) {
    return <RepoListSkeleton />;
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-700">
        <p className="text-sm text-destructive">{error}</p>
        <Button variant="outline" size="sm" onClick={onRefresh}>
          <RefreshCw className="size-4" />
          Reintentar
        </Button>
      </div>
    );
  }

  if (!repos.length) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 py-16 text-center dark:border-zinc-700">
        <FolderX className="size-8 text-muted-foreground" />
        <p className="text-sm font-medium">No se encontraron repositorios</p>
        <p className="text-xs text-muted-foreground">
          Tu token no tiene acceso a ningún repositorio.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {/* Toolbar */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search className="absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nombre, descripción o lenguaje…"
            className="pl-8"
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch("")}
              className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              aria-label="Limpiar búsqueda"
            >
              <X className="size-4" />
            </button>
          )}
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={onRefresh}
          className="shrink-0"
        >
          <RefreshCw className="size-4" />
          Actualizar
        </Button>
      </div>

      {/* Filters row: language + year dropdowns + type pills */}
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <ListFilter className="size-3.5" />
          Filtrar:
        </span>

        <Select value={language} onValueChange={setLanguage}>
          <SelectTrigger size="sm" className="h-8 w-auto gap-1.5 rounded-full">
            <SelectValue placeholder="Lenguaje" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={LANG_ALL}>
              Todos los lenguajes ({repos.length})
            </SelectItem>
            {languageOptions.map((opt) => (
              <SelectItem key={opt.name} value={opt.name}>
                <span className="inline-flex items-center gap-2">
                  {opt.name === LANG_NONE ? (
                    <span className="size-2.5 rounded-full bg-zinc-300 dark:bg-zinc-600" />
                  ) : (
                    <span
                      className="size-2.5 rounded-full"
                      style={{ backgroundColor: languageColor(opt.name) }}
                    />
                  )}
                  {opt.name === LANG_NONE ? "Sin lenguaje" : opt.name}
                  <span className="text-muted-foreground">({opt.count})</span>
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={year} onValueChange={setYear}>
          <SelectTrigger size="sm" className="h-8 w-auto gap-1.5 rounded-full">
            <SelectValue placeholder="Año" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={YEAR_ALL}>Todos los años ({repos.length})</SelectItem>
            {yearOptions.map((opt) => (
              <SelectItem key={opt.year} value={String(opt.year)}>
                {opt.year}{" "}
                <span className="text-muted-foreground">({opt.count})</span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <span className="mx-1 hidden h-4 w-px bg-zinc-200 dark:bg-zinc-700 sm:block" />

        {FILTERS.map((f) => (
          <FilterPill
            key={f.value}
            label={f.label}
            active={filter === f.value}
            count={<FilterCount repos={repos} filter={f.value} />}
            onClick={() => setFilter(f.value)}
          />
        ))}

        {hasActiveFilters && (
          <button
            type="button"
            onClick={clearAllFilters}
            className="ml-auto inline-flex items-center gap-1 rounded-full border border-zinc-200 px-2.5 py-1 text-xs font-medium text-muted-foreground transition-colors hover:border-destructive/40 hover:text-destructive dark:border-zinc-700"
          >
            <X className="size-3" />
            Limpiar filtros
          </button>
        )}
      </div>

      {/* Select-all row */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-zinc-200 bg-zinc-50/80 px-3 py-2 dark:border-zinc-800 dark:bg-zinc-900/40">
        <button
          type="button"
          onClick={() => onToggleAll(visibleIds, !allVisibleSelected)}
          className="inline-flex items-center gap-2 text-sm font-medium hover:text-emerald-700 dark:hover:text-emerald-400"
        >
          {allVisibleSelected ? (
            <CheckCheck className="size-4 text-emerald-600" />
          ) : someVisibleSelected ? (
            <Square className="size-4 fill-zinc-400 text-zinc-400" />
          ) : (
            <Square className="size-4 text-muted-foreground" />
          )}
          {allVisibleSelected ? "Quitar selección" : "Seleccionar todos"}
        </button>
        <span className="text-xs text-muted-foreground tabular-nums">
          Mostrando <strong className="text-foreground">{filtered.length}</strong>{" "}
          de {repos.length} · Ordenados del más viejo al más actual
        </span>
      </div>

      {/* List */}
      <div className="overflow-hidden rounded-xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-950">
        <div className="max-h-[calc(100vh-24rem)] overflow-y-auto">
          {filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center gap-1 py-12 text-center">
              <Search className="size-6 text-muted-foreground/50" />
              <p className="text-sm font-medium">Sin resultados</p>
              <p className="text-xs text-muted-foreground">
                Prueba con otro término o cambia el filtro.
              </p>
            </div>
          ) : (
            filtered.map((repo, i) => (
              <RepoItem
                key={repo.id}
                repo={repo}
                index={i + 1}
                selected={selected.has(repo.id)}
                onToggle={onToggle}
              />
            ))
          )}
        </div>
      </div>

      {/* Selection footer (inline, for small selections) */}
      {selected.size > 0 && (
        <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm dark:border-emerald-900/40 dark:bg-emerald-950/20">
          <span className="text-emerald-800 dark:text-emerald-300">
            <strong className="tabular-nums">{selected.size}</strong>{" "}
            seleccionado{selected.size === 1 ? "" : "s"}
          </span>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClearSelection}
            className="h-7 text-emerald-800 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:bg-emerald-900/40"
          >
            Limpiar
          </Button>
        </div>
      )}
    </div>
  );
}

function FilterPill({
  label,
  active,
  count,
  onClick,
}: {
  label: string;
  active: boolean;
  count: React.ReactNode;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex items-center rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-zinc-900 bg-zinc-900 text-white dark:border-zinc-100 dark:bg-zinc-100 dark:text-zinc-900"
          : "border-zinc-200 text-muted-foreground hover:border-zinc-400 hover:text-foreground dark:border-zinc-700 dark:hover:border-zinc-500"
      )}
    >
      {label}
      {count}
    </button>
  );
}

function FilterCount({
  repos,
  filter,
}: {
  repos: GitHubRepo[];
  filter: RepoFilter;
}) {
  const count = React.useMemo(() => {
    if (filter === "all") return repos.length;
    if (filter === "private") return repos.filter((r) => r.private).length;
    if (filter === "public") return repos.filter((r) => !r.private).length;
    if (filter === "forks") return repos.filter((r) => r.fork).length;
    if (filter === "archived") return repos.filter((r) => r.archived).length;
    return 0;
  }, [repos, filter]);
  return (
    <span className="ml-1 tabular-nums opacity-70">{count}</span>
  );
}

function RepoListSkeleton() {
  return (
    <div className="space-y-3">
      <div className="flex gap-3">
        <Skeleton className="h-9 flex-1" />
        <Skeleton className="h-9 w-28" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-36 rounded-full" />
        <Skeleton className="h-8 w-28 rounded-full" />
        {Array.from({ length: 4 }).map((_, i) => (
          <Skeleton key={i} className="h-8 w-20 rounded-full" />
        ))}
      </div>
      <div className="overflow-hidden rounded-xl border border-zinc-200 dark:border-zinc-800">
        <div className="max-h-[calc(100vh-24rem)] overflow-y-auto">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="flex items-start gap-3 border-b border-zinc-100 px-4 py-3 last:border-b-0 dark:border-zinc-800"
            >
              <Skeleton className="size-4 rounded" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-1/3" />
                <Skeleton className="h-3 w-2/3" />
                <Skeleton className="h-3 w-1/2" />
              </div>
            </div>
          ))}
        </div>
      </div>
      <div className="flex items-center justify-center gap-2 py-2 text-xs text-muted-foreground">
        <Loader2 className="size-3 animate-spin" />
        Cargando repositorios del más viejo al más actual…
      </div>
    </div>
  );
}
