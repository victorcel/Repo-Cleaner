import { NextRequest, NextResponse } from "next/server";
import { handleError, listAllRepos, requireToken } from "@/lib/github";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = requireToken(body?.token);
    const repos = await listAllRepos(token);
    return NextResponse.json({ repos });
  } catch (err) {
    return handleError(err);
  }
}
