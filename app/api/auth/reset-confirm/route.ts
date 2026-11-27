import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, revokeAllUserSessions } from "@/lib/server/auth";
import { getDb, hashPassword, persistDb, verifyPassword } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  let body: { email?: unknown; code?: unknown; newPass?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const code = typeof body.code === "string" ? body.code.trim() : "";
  const newPass = typeof body.newPass === "string" ? body.newPass : "";

  const db = getDb();
  const rec = db.resets[email];
  if (!rec) {
    return NextResponse.json({ ok: false, error: "No reset code found. Request a new one." }, { status: 400 });
  }
  if (Date.now() > rec.exp) {
    delete db.resets[email];
    persistDb(db);
    return NextResponse.json({ ok: false, error: "That code has expired. Request a new one." }, { status: 400 });
  }
  if (rec.attempts >= 5) {
    delete db.resets[email];
    persistDb(db);
    return NextResponse.json({ ok: false, error: "Too many failed attempts. Request a new code." }, { status: 429 });
  }
  if (!verifyPassword(code, rec.salt, rec.codeHash)) {
    rec.attempts += 1;
    persistDb(db);
    return NextResponse.json({ ok: false, error: "That code doesn't match. Check the 6-digit code." }, { status: 400 });
  }
  if (newPass.length < 6 || newPass.length > 128) {
    return NextResponse.json({ ok: false, error: "Password must be at least 6 characters." }, { status: 400 });
  }

  const user = db.users.find((u) => u.email === email);
  if (!user) {
    return NextResponse.json({ ok: false, error: "No account found." }, { status: 404 });
  }

  const { hash, salt } = hashPassword(newPass);
  user.passHash = hash;
  user.salt = salt;
  delete db.resets[email];
  revokeAllUserSessions(user.id);
  persistDb(db);

  return NextResponse.json({ ok: true });
}
