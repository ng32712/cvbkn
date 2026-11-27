import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { AVATAR_COLORS, getDb, persistDb, toPublicUser } from "@/lib/server/store";

export async function PATCH(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { name?: unknown; avatar?: { color?: unknown; glyph?: unknown } };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === auth.user.id);
  if (!user) {
    return NextResponse.json({ error: "User not found." }, { status: 404 });
  }

  if (typeof body.name === "string") {
    const cleanName = body.name.trim();
    if (cleanName.length > 0 && cleanName.length <= 80) {
      user.name = cleanName;
    }
  }
  if (body.avatar && typeof body.avatar === "object") {
    const color =
      typeof body.avatar.color === "string" && AVATAR_COLORS.includes(body.avatar.color)
        ? body.avatar.color
        : user.avatar.color;
    const glyph =
      typeof body.avatar.glyph === "string" && body.avatar.glyph.trim().length > 0
        ? body.avatar.glyph.trim().slice(0, 2)
        : user.avatar.glyph;
    user.avatar = { color, glyph };
  }

  persistDb(db);
  return NextResponse.json({ ok: true, user: toPublicUser(user) });
}
