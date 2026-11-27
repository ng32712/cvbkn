import { NextRequest, NextResponse } from "next/server";
import {
  assertSameOrigin,
  clearSessionCookie,
  getAuthenticatedUser,
  revokeAllUserSessions,
} from "@/lib/server/auth";
import { getDb, persistDb } from "@/lib/server/store";

export async function DELETE(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const db = getDb();
  db.users = db.users.filter((u) => u.id !== auth.user.id);
  delete db.userData[auth.user.id];
  revokeAllUserSessions(auth.user.id);
  persistDb(db);

  const res = NextResponse.json({ ok: true });
  clearSessionCookie(res);
  return res;
}
