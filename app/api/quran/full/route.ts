import { NextResponse } from "next/server";
import { getFullQuranWithTransliteration } from "@/lib/server/quran-translit";

export async function GET() {
  try {
    const surahs = await getFullQuranWithTransliteration();
    return NextResponse.json({ code: 200, v: 4, surahs });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Failed to fetch Qur'an transliteration dataset.";
    return NextResponse.json({ code: 502, error: message }, { status: 502 });
  }
}
