import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, attachSessionCookie, createSession } from "@/lib/server/auth";
import {
  AVATAR_COLORS,
  emptyUserData,
  getDb,
  hashPassword,
  persistDb,
  toPublicUser,
} from "@/lib/server/store";
import type { StoredUser } from "@/lib/server/types";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  let body: { name?: unknown; email?: unknown; pass?: unknown; goal?: unknown; target?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const name = typeof body.name === "string" ? body.name.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const pass = typeof body.pass === "string" ? body.pass : "";

  if (!name || name.length > 80) {
    return NextResponse.json({ ok: false, error: "Please enter your name." }, { status: 400 });
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 160) {
    return NextResponse.json({ ok: false, error: "Please enter a valid email address." }, { status: 400 });
  }
  if (pass.length < 6 || pass.length > 128) {
    return NextResponse.json({ ok: false, error: "Password must be at least 6 characters." }, { status: 400 });
  }

  const db = getDb();
  if (db.users.some((u) => u.email === email)) {
    return NextResponse.json({ ok: false, error: "An account with this email already exists." }, { status: 409 });
  }

  const { hash, salt } = hashPassword(pass);
  const user: StoredUser = {
    id: crypto.randomUUID(),
    name,
    email,
    passHash: hash,
    salt,
    createdAt: Date.now(),
    avatar: {
      color: AVATAR_COLORS[db.users.length % AVATAR_COLORS.length],
      glyph: name[0]?.toUpperCase() || "N",
    },
  };

  const data = emptyUserData();
  if (typeof body.goal === "number" && Number.isFinite(body.goal)) {
    data.goals.daily = Math.max(1, Math.min(100, Math.round(body.goal)));
  }
  if (typeof body.target === "number" && Number.isFinite(body.target)) {
    data.goals.targetSurah = Math.max(1, Math.min(114, Math.round(body.target)));
  }

  db.users.push(user);
  db.userData[user.id] = data;
  persistDb(db);

  const { token } = createSession(user.id);
  const res = NextResponse.json({ ok: true, user: toPublicUser(user), data, token }, { status: 201 });
  attachSessionCookie(res, token);
  return res;
}
