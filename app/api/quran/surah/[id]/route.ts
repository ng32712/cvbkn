import { NextRequest, NextResponse } from "next/server";
import { getSurahWithTransliteration } from "@/lib/server/quran-translit";

export async function GET(_req: NextRequest, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const surahId = Number(id);
  if (!Number.isInteger(surahId) || surahId < 1 || surahId > 114) {
    return NextResponse.json({ error: "Invalid surah ID (must be 1–114)." }, { status: 400 });
  }

  try {
    const ayahs = await getSurahWithTransliteration(surahId);
    return NextResponse.json({ code: 200, surah: surahId, ayahs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch surah.";
    return NextResponse.json({ code: 502, error: message }, { status: 502 });
  }
}
