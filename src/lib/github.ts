import { NextResponse } from "next/server";
import type {
  DeleteResult,
  GitHubRepo,
  GitHubUser,
} from "./github-types";

const GITHUB_API = "https://api.github.com"; // GitHub REST API v3 base.

// Re-export for convenience within server code.
export type { DeleteResult, GitHubRepo, GitHubUser };

/**
 * Validate that a GitHub token is present and well-formed, then return it.
 * Throws an Error with a stable code if invalid.
 */
export function requireToken(token: string | null | undefined): string {
  if (!token || typeof token !== "string") {
    throw new Error("NO_TOKEN");
  }
  const trimmed = token.trim();
  if (!trimmed) {
    throw new Error("NO_TOKEN");
  }
  // Basic sanity check: GitHub PATs are either classic (40 hex) or fine-grained
  // (github_pat_...). OAuth tokens are 40 chars too. We don't over-validate.
  return trimmed;
}

/**
 * Turn an internal error into a JSON NextResponse with a friendly message.
 */
export function handleError(err: unknown): NextResponse {
  if (err instanceof Error) {
    if (err.message === "NO_TOKEN") {
      return NextResponse.json(
        { error: "Falta el token de GitHub." },
        { status: 400 }
      );
    }
    if (err.message === "GITHUB_RATE_LIMIT") {
      return NextResponse.json(
        {
          error:
            "GitHub limitó las solicitudes (rate limit). Espera unos minutos e inténtalo de nuevo.",
        },
        { status: 429 }
      );
    }
    const status = parseStatus(err.message);
    if (status === 401) {
      return NextResponse.json(
        {
          error:
            "Token inválido o expirado. Verifica el token y vuelve a intentarlo.",
        },
        { status: 401 }
      );
    }
    if (status === 403) {
      return NextResponse.json(
        {
          error:
            "Acción bloqueada por GitHub. Si intentas eliminar, asegúrate de que el token tenga el permiso 'delete_repo'.",
        },
        { status: 403 }
      );
    }
    if (status === 404) {
      return NextResponse.json(
        { error: "Recurso no encontrado. Puede que el repositorio ya no exista." },
        { status: 404 }
      );
    }
    return NextResponse.json({ error: err.message }, { status: status || 500 });
  }
  return NextResponse.json(
    { error: "Ocurrió un error inesperado." },
    { status: 500 }
  );
}

function parseStatus(msg: string): number | null {
  const m = msg.match(/^GITHUB_(\d{3})$/);
  return m ? Number(m[1]) : null;
}

interface FetchOptions extends RequestInit {
  token: string;
}

/**
 * Low-level fetch wrapper for the GitHub REST API.
 * Adds auth + headers and translates HTTP errors into thrown Errors
 * whose message encodes the status (so handleError can map them).
 */
async function ghFetch<T>(path: string, opts: FetchOptions): Promise<T> {
  const { token, headers, ...rest } = opts;
  const res = await fetch(`${GITHUB_API}${path}`, {
    ...rest,
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      ...(headers as Record<string, string> | undefined),
    },
  });

  if (res.status === 204) {
    return {} as T;
  }

  if (res.status === 401) {
    throw new Error("GITHUB_401");
  }
  if (res.status === 403) {
    // Distinguish rate limit from a plain forbidden.
    const remaining = res.headers.get("x-ratelimit-remaining");
    if (remaining === "0") {
      throw new Error("GITHUB_RATE_LIMIT");
    }
    throw new Error("GITHUB_403");
  }
  if (res.status === 404) {
    throw new Error("GITHUB_404");
  }
  if (!res.ok) {
    throw new Error(`GITHUB_${res.status}`);
  }

  const isJson = res.headers
    .get("content-type")
    ?.includes("application/json");
  return (isJson ? await res.json() : {}) as T;
}

export async function verifyToken(token: string): Promise<GitHubUser> {
  return ghFetch<GitHubUser>("/user", { token, method: "GET" });
}

/**
 * Fetch ALL repositories for the authenticated user, sorted oldest → newest.
 * Handles pagination by walking through every page (up to a safety cap).
 */
export async function listAllRepos(
  token: string,
  opts?: { maxPages?: number }
): Promise<GitHubRepo[]> {
  const maxPages = opts?.maxPages ?? 50; // 50 * 100 = 5000 repos, plenty.
  const all: GitHubRepo[] = [];
  let page = 1;
  // sort=created & direction=asc => oldest first per page. We still need to
  // walk pages because each page is its own slice; concatenating preserves order.
  for (let i = 0; i < maxPages; i++) {
    const batch = await ghFetch<GitHubRepo[]>(
      `/user/repos?per_page=100&page=${page}&sort=created&direction=asc&type=all`,
      { token, method: "GET" }
    );
    if (!batch.length) break;
    all.push(...batch);
    if (batch.length < 100) break;
    page++;
  }
  // Defensive: sort by created_at ascending in case pagination order shifts.
  all.sort((a, b) => {
    const da = new Date(a.created_at).getTime();
    const db = new Date(b.created_at).getTime();
    return da - db;
  });
  return all;
}

export async function deleteRepo(
  token: string,
  owner: string,
  repo: string
): Promise<void> {
  await ghFetch<unknown>(`/repos/${owner}/${encodeURIComponent(repo)}`, {
    token,
    method: "DELETE",
  });
}
