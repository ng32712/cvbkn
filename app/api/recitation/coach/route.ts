import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { answerRecitationCoachQuestion } from "@/lib/server/gemini";
import { getDb } from "@/lib/server/store";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: {
    question?: unknown;
    surah?: unknown;
    ayah?: unknown;
    expectedArabic?: unknown;
    expectedTransliteration?: unknown;
    lastScore?: unknown;
    lastAnalysis?: unknown;
    missedWords?: unknown;
    includeAudio?: unknown;
    lang?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const question = typeof body.question === "string" ? body.question.trim() : "";
  const expectedArabic = typeof body.expectedArabic === "string" ? body.expectedArabic.trim() : "";
  if (!question || question.length > 500) {
    return NextResponse.json({ error: "Please enter a question (1–500 characters)." }, { status: 400 });
  }
  if (!expectedArabic || expectedArabic.length > 5000) {
    return NextResponse.json({ error: "expectedArabic is required." }, { status: 400 });
  }

  const surah = typeof body.surah === "number" && Number.isInteger(body.surah) ? body.surah : 1;
  const ayah = typeof body.ayah === "number" && Number.isInteger(body.ayah) ? body.ayah : 1;
  const expectedTransliteration =
    typeof body.expectedTransliteration === "string" ? body.expectedTransliteration.trim() : undefined;
  const lastScore = typeof body.lastScore === "number" && Number.isFinite(body.lastScore) ? body.lastScore : undefined;
  const lastAnalysis = typeof body.lastAnalysis === "string" ? body.lastAnalysis.trim().slice(0, 1200) : undefined;
  const missedWords = Array.isArray(body.missedWords)
    ? body.missedWords.filter((w): w is string => typeof w === "string").slice(0, 12)
    : undefined;
  const includeAudio = body.includeAudio !== false;
  const userLang = getDb().userData[auth.user.id]?.settings?.lang;
  const lang: "en" | "rw" | "ar" =
    body.lang === "rw" || body.lang === "ar" || body.lang === "en"
      ? body.lang
      : userLang === "rw" || userLang === "ar"
        ? userLang
        : "en";

  try {
    const coach = await answerRecitationCoachQuestion({
      question,
      surah,
      ayah,
      expectedArabic,
      expectedTransliteration,
      lastScore,
      lastAnalysis,
      missedWords,
      includeAudio,
      lang,
    });
    return NextResponse.json({ ok: true, coach });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Could not get coach response.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
