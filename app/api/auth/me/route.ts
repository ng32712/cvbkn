import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { emptyUserData, getDb } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ user: null, data: null }, { status: 200 });
  }
  const db = getDb();
  const data = db.userData[auth.user.id] ?? emptyUserData();
  return NextResponse.json({ user: auth.publicUser, data });
}
