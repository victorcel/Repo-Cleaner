"use client";

import * as React from "react";
import {
  Archive,
  ExternalLink,
  GitFork,
  Globe,
  Lock,
  Star,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { cn } from "@/lib/utils";
import { formatDate, formatNumber, languageColor } from "@/lib/github-format";
import type { GitHubRepo } from "@/lib/github-types";

interface RepoItemProps {
  repo: GitHubRepo;
  selected: boolean;
  onToggle: (id: number) => void;
  index: number;
}

export function RepoItem({ repo, selected, onToggle, index }: RepoItemProps) {
  const handleRowClick = (e: React.MouseEvent<HTMLDivElement>) => {
    // Don't toggle when clicking a link or the checkbox itself.
    const target = e.target as HTMLElement;
    if (target.closest("a") || target.closest('[role="checkbox"]')) return;
    onToggle(repo.id);
  };

  return (
    <div
      onClick={handleRowClick}
      role="button"
      tabIndex={0}
      aria-pressed={selected}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onToggle(repo.id);
        }
      }}
      className={cn(
        "group flex items-start gap-3 border-b border-zinc-100 px-4 py-3 transition-colors last:border-b-0 hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-900/40",
        selected && "bg-emerald-50 hover:bg-emerald-50 dark:bg-emerald-950/20 dark:hover:bg-emerald-950/30"
      )}
    >
      <div className="flex flex-col items-center gap-1 pt-0.5">
        <span className="w-6 text-center font-mono text-[11px] text-muted-foreground tabular-nums">
          {index}
        </span>
        <Checkbox
          checked={selected}
          onCheckedChange={() => onToggle(repo.id)}
          aria-label={`Seleccionar ${repo.full_name}`}
          className="data-[state=checked]:border-emerald-600 data-[state=checked]:bg-emerald-600 data-[state=checked]:text-white"
        />
      </div>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <a
            href={repo.html_url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 truncate font-semibold text-zinc-900 hover:text-emerald-700 hover:underline dark:text-zinc-100 dark:hover:text-emerald-400"
          >
            <span className="truncate">{repo.name}</span>
            <ExternalLink className="size-3 shrink-0 opacity-0 transition-opacity group-hover:opacity-60" />
          </a>
          <RepoBadges repo={repo} />
        </div>

        {repo.description ? (
          <p className="mt-1 line-clamp-2 text-sm text-muted-foreground">
            {repo.description}
          </p>
        ) : (
          <p className="mt-1 text-sm italic text-muted-foreground/70">
            Sin descripción
          </p>
        )}

        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          {repo.language && (
            <span className="inline-flex items-center gap-1">
              <span
                className="size-2.5 rounded-full"
                style={{ backgroundColor: languageColor(repo.language) }}
                aria-hidden
              />
              {repo.language}
            </span>
          )}
          <span className="inline-flex items-center gap-1">
            <Star className="size-3" />
            {formatNumber(repo.stargazers_count)}
          </span>
          {repo.forks_count > 0 && (
            <span className="inline-flex items-center gap-1">
              <GitFork className="size-3" />
              {formatNumber(repo.forks_count)}
            </span>
          )}
          <span className="tabular-nums">
            Creado: {formatDate(repo.created_at)}
          </span>
        </div>
      </div>
    </div>
  );
}

function RepoBadges({ repo }: { repo: GitHubRepo }) {
  return (
    <>
      {repo.private ? (
        <Badge
          variant="secondary"
          className="gap-1 bg-zinc-800 text-zinc-100 dark:bg-zinc-700"
        >
          <Lock className="size-3" />
          Privado
        </Badge>
      ) : (
        <Badge
          variant="secondary"
          className="gap-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300"
        >
          <Globe className="size-3" />
          Público
        </Badge>
      )}
      {repo.fork && (
        <Badge variant="outline" className="gap-1 border-zinc-300 text-zinc-500">
          <GitFork className="size-3" />
          Fork
        </Badge>
      )}
      {repo.archived && (
        <Badge
          variant="outline"
          className="gap-1 border-amber-300 text-amber-700 dark:border-amber-700 dark:text-amber-400"
        >
          <Archive className="size-3" />
          Archivado
        </Badge>
      )}
    </>
  );
}
