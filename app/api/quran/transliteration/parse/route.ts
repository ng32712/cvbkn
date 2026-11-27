import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { parseStructuredTransliterationText } from "@/lib/server/quran-translit";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { text?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text : "";
  if (!text.trim() || text.length > 2_500_000) {
    return NextResponse.json({ error: "Transliteration text must be non-empty and under 2.5MB." }, { status: 400 });
  }

  const parsed = parseStructuredTransliterationText(text);
  const surahCount = Object.keys(parsed).length;
  const ayahCount = Object.values(parsed).reduce((sum, s) => sum + Object.keys(s).length, 0);

  return NextResponse.json({ ok: true, surahCount, ayahCount, parsed });
}
