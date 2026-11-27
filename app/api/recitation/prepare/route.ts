import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser } from "@/lib/server/auth";
import { getDb } from "@/lib/server/store";
import { analyzeExpectedWordTajweed } from "@/lib/server/tajweed-engine";

export async function POST(req: NextRequest) {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { expectedArabic?: unknown; expectedTransliteration?: unknown; lang?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const expectedArabic = typeof body.expectedArabic === "string" ? body.expectedArabic.trim() : "";
  if (!expectedArabic || expectedArabic.length > 5000) {
    return NextResponse.json({ error: "expectedArabic is required." }, { status: 400 });
  }
  const expectedTransliteration =
    typeof body.expectedTransliteration === "string" ? body.expectedTransliteration.trim() : undefined;

  const userLang = getDb().userData[auth.user.id]?.settings?.lang;
  const lang =
    body.lang === "rw" || body.lang === "ar" || body.lang === "en"
      ? body.lang
      : userLang === "rw" || userLang === "ar"
        ? userLang
        : "en";

  const words = expectedArabic.split(/\s+/).filter(Boolean);
  const dossier = analyzeExpectedWordTajweed(words, expectedTransliteration);

  return NextResponse.json({
    ok: true,
    words: dossier.map((d) => ({
      index: d.index,
      word: d.word,
      transliterationCue: d.transliterationCue,
      primaryRule: d.primaryRule,
      rules: d.rules,
      tip: lang === "rw" ? d.focusTipRw : lang === "ar" ? d.focusTipAr : d.focusTipEn,
    })),
  });
}
