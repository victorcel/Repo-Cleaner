import { NextRequest, NextResponse } from "next/server";
import { handleError, requireToken, verifyToken } from "@/lib/github";

export const runtime = "nodejs";
// This route forwards the user's own token to GitHub; never cache it.
export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const token = requireToken(body?.token);
    const user = await verifyToken(token);
    return NextResponse.json({ user });
  } catch (err) {
    return handleError(err);
  }
}
