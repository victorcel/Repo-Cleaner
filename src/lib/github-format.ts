// Small formatting helpers for the GitHub UI.

const dateFmt = new Intl.DateTimeFormat("es", {
  day: "2-digit",
  month: "short",
  year: "numeric",
});

const relTimeFmt = new Intl.RelativeTimeFormat("es", { numeric: "auto" });

const DIVISIONS: Array<{ amount: number; name: Intl.RelativeTimeFormatUnit }> = [
  { amount: 60, name: "second" },
  { amount: 60, name: "minute" },
  { amount: 24, name: "hour" },
  { amount: 7, name: "day" },
  { amount: 4.34524, name: "week" },
  { amount: 12, name: "month" },
  { amount: Number.POSITIVE_INFINITY, name: "year" },
];

export function formatDate(iso: string): string {
  try {
    return dateFmt.format(new Date(iso));
  } catch {
    return iso;
  }
}

export function formatRelative(iso: string): string {
  try {
    let duration = (new Date(iso).getTime() - Date.now()) / 1000;
    for (const division of DIVISIONS) {
      if (Math.abs(duration) < division.amount) {
        return relTimeFmt.format(Math.round(duration), division.name);
      }
      duration /= division.amount;
    }
    return iso;
  } catch {
    return iso;
  }
}

export function formatNumber(n: number): string {
  if (n >= 1000) {
    return `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k`;
  }
  return String(n);
}

// Approximate GitHub language colors (subset). Falls back to a neutral gray.
const LANG_COLORS: Record<string, string> = {
  TypeScript: "#3178c6",
  JavaScript: "#f1e05a",
  Python: "#3572A5",
  Java: "#b07219",
  Go: "#00ADD8",
  Rust: "#dea584",
  Ruby: "#701516",
  PHP: "#4F5D95",
  C: "#555555",
  "C++": "#f34b7d",
  "C#": "#178600",
  Shell: "#89e051",
  HTML: "#e34c26",
  CSS: "#563d7c",
  SCSS: "#c6538c",
  Vue: "#41b883",
  Svelte: "#ff3e00",
  Dart: "#00B4AB",
  Swift: "#F05138",
  Kotlin: "#A97BFF",
  "Jupyter Notebook": "#DA5B0B",
  Dockerfile: "#384d54",
  Markdown: "#083fa1",
  Lua: "#000080",
  Elixir: "#6e4a7e",
  Haskell: "#5e5086",
  Scala: "#c22d40",
  Perl: "#0298c3",
  R: "#198CE7",
  ObjectiveC: "#438eff",
  PowerShell: "#012456",
  Makefile: "#427819",
  Astro: "#ff5a03",
  Solidity: "#AA6746",
  Zig: "#ec915c",
  Nix: "#7e7eff",
};

export function languageColor(lang: string | null): string {
  if (!lang) return "#94a3b8";
  return LANG_COLORS[lang] ?? "#94a3b8";
}
