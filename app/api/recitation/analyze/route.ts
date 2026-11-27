import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { analyzeRecitationAudio } from "@/lib/server/gemini";
import { appendRecitationHistory, getDb, getUserRecitationHistory } from "@/lib/server/store";

const ALLOWED_AUDIO_MIME = new Set([
  "audio/webm",
  "audio/webm;codecs=opus",
  "audio/ogg",
  "audio/ogg;codecs=opus",
  "audio/mp4",
  "audio/aac",
  "audio/mpeg",
  "audio/mp3",
  "audio/wav",
  "audio/x-wav",
]);

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: {
    audioBase64?: unknown;
    mimeType?: unknown;
    expectedArabic?: unknown;
    expectedTransliteration?: unknown;
    surah?: unknown;
    ayah?: unknown;
    mode?: unknown;
    browserTranscript?: unknown;
    durationMs?: unknown;
    lang?: unknown;
  };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const expectedArabic = typeof body.expectedArabic === "string" ? body.expectedArabic.trim() : "";
  if (!expectedArabic || expectedArabic.length > 5000) {
    return NextResponse.json({ error: "expectedArabic is required." }, { status: 400 });
  }

  const audioBase64 = typeof body.audioBase64 === "string" ? body.audioBase64.trim() : undefined;
  const rawMime = typeof body.mimeType === "string" ? body.mimeType.trim().toLowerCase() : undefined;
  const baseMime = rawMime?.split(";")[0]?.trim();

  if (audioBase64 && audioBase64.length > 12_000_000) {
    return NextResponse.json({ error: "Audio clip is too large (max ~9MB)." }, { status: 413 });
  }
  if (audioBase64 && (!rawMime || (!ALLOWED_AUDIO_MIME.has(rawMime) && !ALLOWED_AUDIO_MIME.has(baseMime || "")))) {
    return NextResponse.json({ error: "Unsupported audio MIME type." }, { status: 400 });
  }

  const browserTranscript = typeof body.browserTranscript === "string" ? body.browserTranscript.trim() : undefined;
  if (!audioBase64 && !browserTranscript) {
    return NextResponse.json({ error: "Either recorded audio or transcript is required for analysis." }, { status: 400 });
  }

  const surah = typeof body.surah === "number" && Number.isInteger(body.surah) ? Math.max(1, Math.min(114, body.surah)) : 1;
  const ayah = typeof body.ayah === "number" && Number.isInteger(body.ayah) ? Math.max(1, body.ayah) : 1;
  const mode = typeof body.mode === "string" ? body.mode.slice(0, 32) : "practice";
  const durationMs =
    typeof body.durationMs === "number" && Number.isFinite(body.durationMs)
      ? Math.max(0, Math.min(600_000, Math.round(body.durationMs)))
      : 0;
  const expectedTransliteration =
    typeof body.expectedTransliteration === "string" ? body.expectedTransliteration.trim() : undefined;

  // Gather server-side history context for this learner and ayah
  const prevHistory = getUserRecitationHistory(auth.user.id, { surah, ayah });
  const lastEntry = prevHistory[0];
  const prevBest = prevHistory.reduce((mx, item) => Math.max(mx, item.score), 0);

  const db = getDb();
  const userData = db.userData[auth.user.id];
  const lang: "en" | "rw" | "ar" =
    body.lang === "rw" || body.lang === "ar" || body.lang === "en"
      ? body.lang
      : userData?.settings?.lang === "rw" || userData?.settings?.lang === "ar"
        ? userData.settings.lang
        : "en";
  const difficultWords = userData
    ? Object.entries(userData.diffWords)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5)
        .map(([w]) => w)
    : [];

  try {
    const result = await analyzeRecitationAudio({
      audioBase64,
      mimeType: baseMime || "audio/webm",
      expectedArabic,
      expectedTransliteration,
      surah,
      ayah,
      mode,
      browserTranscript,
      durationMs,
      lang,
      historyContext: {
        previousAttempts: prevHistory.length,
        lastScore: lastEntry?.score,
        bestScore: prevHistory.length ? prevBest : undefined,
        difficultWords,
      },
    });

    const deltaFromLast = lastEntry ? result.score - lastEntry.score : null;
    const bestScore = Math.max(prevBest, result.score);
    const attemptNumber = prevHistory.length + 1;

    // Persist rich analysis snapshot cleanly in backend store (never storing raw audio)
    const entryId = crypto.randomUUID();
    const entryTs = Date.now();
    appendRecitationHistory(auth.user.id, {
      id: entryId,
      ts: entryTs,
      surah,
      ayah,
      mode,
      durationMs,
      score: result.score,
      accuracyScore: result.accuracyScore,
      pronunciationScore: result.pronunciationScore,
      fluencyScore: result.fluencyScore,
      tajweedScore: result.tajweedScore,
      transcript: result.transcript,
      analysis: result.analysis,
      strengths: result.strengths,
      improvements: result.improvements,
      tajweedObservations: result.tajweedObservations,
      pacing: result.pacing,
      voiceResponseText: result.voiceResponseText,
      wordFeedback: result.wordFeedback,
    });

    return NextResponse.json({
      ok: true,
      result: {
        ...result,
        entryId,
        ts: entryTs,
        deltaFromLast,
        bestScore,
        attemptNumber,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Voice analysis failed.";
    const status = message.includes("GEMINI_API_KEY") ? 503 : 502;
    return NextResponse.json({ error: message }, { status });
  }
}
