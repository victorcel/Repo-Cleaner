// Pure type definitions shared between client and server.
// Kept separate from github.ts so the client can import these without
// pulling in next/server.

export interface GitHubUser {
  login: string;
  id: number;
  name: string | null;
  avatar_url: string;
  html_url: string;
  public_repos: number;
  bio: string | null;
}

export interface GitHubRepo {
  id: number;
  name: string;
  full_name: string;
  owner: {
    login: string;
  };
  private: boolean;
  description: string | null;
  html_url: string;
  created_at: string;
  updated_at: string;
  pushed_at: string;
  stargazers_count: number;
  forks_count: number;
  language: string | null;
  fork: boolean;
  archived: boolean;
  visibility: string;
  default_branch: string;
  size: number;
}

export interface DeleteTarget {
  owner: string;
  repo: string;
  fullName: string;
}

export interface DeleteResult {
  fullName: string;
  ok: boolean;
  status: "deleted" | "error";
  error?: string;
}
