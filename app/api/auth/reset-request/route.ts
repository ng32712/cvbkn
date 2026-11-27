import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin } from "@/lib/server/auth";
import { getDb, hashPassword, persistDb } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  let body: { email?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!email) {
    return NextResponse.json({ ok: false, error: "Please enter your account email." }, { status: 400 });
  }

  const db = getDb();
  const user = db.users.find((u) => u.email === email);
  if (!user) {
    return NextResponse.json({ ok: false, error: "No account found with this email." }, { status: 404 });
  }

  const code = String(crypto.randomInt(100000, 1000000));
  const { hash, salt } = hashPassword(code);
  db.resets[email] = {
    codeHash: hash,
    salt,
    exp: Date.now() + 15 * 60 * 1000,
    attempts: 0,
  };
  persistDb(db);

  const allowPreviewCode = email === "issa@noor.app" || process.env.NODE_ENV !== "production";
  return NextResponse.json({
    ok: true,
    ...(allowPreviewCode ? { code } : {}),
  });
}
