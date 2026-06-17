import { NextRequest, NextResponse } from "next/server";
import { deleteRepo, handleError, requireToken } from "@/lib/github";
import type { DeleteResult, DeleteTarget } from "@/lib/github-types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface DeleteBody {
  token?: string;
  repos?: DeleteTarget[];
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as DeleteBody;
    const token = requireToken(body?.token);
    const targets = Array.isArray(body?.repos) ? body.repos : [];

    if (!targets.length) {
      return NextResponse.json(
        { error: "No se seleccionó ningún repositorio." },
        { status: 400 }
      );
    }

    const results: DeleteResult[] = [];
    // Sequential to be gentle on rate limits and avoid accidental bursts.
    for (const target of targets) {
      if (!target?.owner || !target?.repo) {
        results.push({
          fullName: target?.fullName ?? "desconocido",
          ok: false,
          status: "error",
          error: "Datos incompletos.",
        });
        continue;
      }
      try {
        await deleteRepo(token, target.owner, target.repo);
        results.push({
          fullName: target.fullName,
          ok: true,
          status: "deleted",
        });
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Error desconocido al eliminar.";
        results.push({
          fullName: target.fullName,
          ok: false,
          status: "error",
          error: msg,
        });
      }
    }

    return NextResponse.json({ results });
  } catch (err) {
    return handleError(err);
  }
}
