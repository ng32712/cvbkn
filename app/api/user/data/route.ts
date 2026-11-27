import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { emptyUserData, getDb, persistDb, sanitizeUserData } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }
  const db = getDb();
  const data = db.userData[auth.user.id] ?? emptyUserData();
  return NextResponse.json({ data });
}

export async function PUT(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { data?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.userData[auth.user.id] ?? emptyUserData();
  const next = sanitizeUserData(body.data, existing);
  db.userData[auth.user.id] = next;
  persistDb(db);

  return NextResponse.json({ ok: true, data: next });
}
