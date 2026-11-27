import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, clearSessionCookie, extractTokenFromRequest, revokeSession } from "@/lib/server/auth";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  const token = extractTokenFromRequest(req);
  revokeSession(token);
  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
