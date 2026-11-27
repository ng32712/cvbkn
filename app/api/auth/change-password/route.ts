import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  attachSessionCookie,
  createSession,
  getAuthenticatedUser,
  revokeAllUserSessions,
} from "@/lib/server/auth";
import { getDb, hashPassword, persistDb, verifyPassword } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ ok: false, error: "Not signed in." }, { status: 401 });
  }

  let body: { current?: unknown; next?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const current = typeof body.current === "string" ? body.current : "";
  const next = typeof body.next === "string" ? body.next : "";

  if (!verifyPassword(current, auth.user.salt, auth.user.passHash)) {
    return NextResponse.json({ ok: false, error: "Current password is incorrect." }, { status: 400 });
  }
  if (next.length < 6 || next.length > 128) {
    return NextResponse.json({ ok: false, error: "New password must be at least 6 characters." }, { status: 400 });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === auth.user.id);
  if (!user) {
    return NextResponse.json({ ok: false, error: "User not found." }, { status: 404 });
  }

  const { hash, salt } = hashPassword(next);
  user.passHash = hash;
  user.salt = salt;
  revokeAllUserSessions(user.id);
  persistDb(db);

  const { token } = createSession(user.id);
  const res = NextResponse.json({ ok: true, token });
  attachSessionCookie(res, token);
  return res;
}
