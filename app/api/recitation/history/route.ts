import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { getDb, getUserRecitationHistory, persistDb } from "@/lib/server/store";

export async function GET(req: NextRequest) {
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const surahRaw = sp.get("surah");
  const ayahRaw = sp.get("ayah");
  const surah = surahRaw ? Number(surahRaw) : undefined;
  const ayah = ayahRaw ? Number(ayahRaw) : undefined;

  const entries = getUserRecitationHistory(auth.user.id, {
    surah: surah && Number.isInteger(surah) && surah >= 1 && surah <= 114 ? surah : undefined,
    ayah: ayah && Number.isInteger(ayah) && ayah >= 1 ? ayah : undefined,
  });

  const count = entries.length;
  const bestScore = count ? Math.max(...entries.map((e) => e.score)) : 0;
  const averageScore = count ? Math.round(entries.reduce((s, e) => s + e.score, 0) / count) : 0;
  const latest = entries[0] ?? null;
  const previous = entries[1] ?? null;
  const latestDelta = latest && previous ? latest.score - previous.score : null;

  return NextResponse.json({
    ok: true,
    summary: {
      count,
      bestScore,
      averageScore,
      latestScore: latest?.score ?? null,
      latestDelta,
    },
    entries: entries.slice(0, 15),
  });
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { entries?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  if (!Array.isArray(body.entries)) {
    return NextResponse.json({ error: "entries array is required." }, { status: 400 });
  }

  const db = getDb();
  const existing = db.recitationHistory[auth.user.id] ?? [];
  const byId = new Map(existing.map((e) => [e.id, e]));

  for (const raw of body.entries.slice(0, 80)) {
    if (!raw || typeof raw !== "object") continue;
    const item = raw as Record<string, unknown>;
    const id = typeof item.id === "string" && item.id.trim() ? item.id.trim().slice(0, 128) : "";
    if (!id || byId.has(id)) continue;
    const surah = typeof item.surah === "number" ? Math.max(1, Math.min(114, Math.trunc(item.surah))) : 1;
    const ayah = typeof item.ayah === "number" ? Math.max(1, Math.min(286, Math.trunc(item.ayah))) : 1;
    const clampScore = (v: unknown) => Math.max(0, Math.min(100, Math.round(Number(v) || 0)));

    byId.set(id, {
      id,
      ts: typeof item.ts === "number" ? item.ts : Date.now(),
      surah,
      ayah,
      mode: typeof item.mode === "string" ? item.mode.slice(0, 32) : "practice",
      durationMs: typeof item.durationMs === "number" ? Math.max(0, item.durationMs) : 0,
      score: clampScore(item.score),
      accuracyScore: clampScore(item.accuracyScore),
      pronunciationScore: clampScore(item.pronunciationScore),
      fluencyScore: clampScore(item.fluencyScore),
      tajweedScore: clampScore(item.tajweedScore),
      transcript: typeof item.transcript === "string" ? item.transcript.slice(0, 4000) : "",
      analysis: typeof item.analysis === "string" ? item.analysis.slice(0, 4000) : "",
      strengths: Array.isArray(item.strengths) ? item.strengths.map(String).slice(0, 20) : [],
      improvements: Array.isArray(item.improvements) ? item.improvements.map(String).slice(0, 20) : [],
      tajweedObservations: Array.isArray(item.tajweedObservations)
        ? (item.tajweedObservations as typeof existing[number]["tajweedObservations"]).slice(0, 30)
        : [],
      pacing:
        item.pacing && typeof item.pacing === "object"
          ? (item.pacing as typeof existing[number]["pacing"])
          : { wordsPerMinute: 0, label: "steady", tip: "" },
      voiceResponseText: typeof item.voiceResponseText === "string" ? item.voiceResponseText.slice(0, 2000) : "",
      wordFeedback: Array.isArray(item.wordFeedback)
        ? (item.wordFeedback as typeof existing[number]["wordFeedback"]).slice(0, 400)
        : [],
    });
  }

  const merged = Array.from(byId.values())
    .sort((a, b) => b.ts - a.ts)
    .slice(0, 80);
  db.recitationHistory[auth.user.id] = merged;
  persistDb(db);

  return NextResponse.json({ ok: true, count: merged.length });
}

export async function DELETE(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }
  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  const sp = req.nextUrl.searchParams;
  const surah = Number(sp.get("surah") || 0);
  const ayah = Number(sp.get("ayah") || 0);
  const db = getDb();
  const cur = db.recitationHistory[auth.user.id] ?? [];

  if (surah > 0 && ayah > 0) {
    db.recitationHistory[auth.user.id] = cur.filter((e) => !(e.surah === surah && e.ayah === ayah));
  } else {
    db.recitationHistory[auth.user.id] = [];
  }
  persistDb(db);
  return NextResponse.json({ ok: true });
}
