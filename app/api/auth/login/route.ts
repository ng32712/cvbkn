import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, attachSessionCookie, createSession } from "@/lib/server/auth";
import { emptyUserData, getDb, toPublicUser, verifyPassword } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  let body: { email?: unknown; pass?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const pass = typeof body.pass === "string" ? body.pass : "";

  if (!email || !pass) {
    return NextResponse.json({ ok: false, error: "Email and password are required." }, { status: 400 });
  }

  const db = getDb();
  const user = db.users.find((u) => u.email === email);
  if (!user) {
    return NextResponse.json({ ok: false, error: "No account found with this email." }, { status: 401 });
  }

  if (!verifyPassword(pass, user.salt, user.passHash)) {
    return NextResponse.json({ ok: false, error: "Incorrect password. Please try again." }, { status: 401 });
  }

  const data = db.userData[user.id] ?? emptyUserData();
  const { token } = createSession(user.id);
  const res = NextResponse.json({ ok: true, user: toPublicUser(user), data, token });
  attachSessionCookie(res, token);
  return res;
}
