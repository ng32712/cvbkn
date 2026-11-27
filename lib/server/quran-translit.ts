import fs from "node:fs";
import path from "node:path";
import { resolveDataDir } from "./store";
import type { Ayah } from "./types";

const DATA_DIR = resolveDataDir();
const QURAN_CACHE_FILE = path.join(DATA_DIR, "quran-translit-v1.json");
const BASMALA_PLAIN = "بسم الله الرحمن الرحيم";

const API_AR = [
  "https://api.alquran.cloud/v1/quran/quran-uthmani",
  "https://api.alquran.cloud/v1/quran/ar.alafasy",
];

const API_TRANSLIT = [
  "https://api.alquran.cloud/v1/quran/en.transliteration",
];

type FullStore = Record<string, Ayah[]>;

const g = globalThis as unknown as {
  __noorQuranCache?: FullStore;
  __noorQuranPromise?: Promise<FullStore>;
};

const stripMarks = (t: string) =>
  t.replace(/[\u064B-\u065F\u0670\u0640\u06D6-\u06ED\u0610-\u061A]/g, "");

export function cleanAyahArabic(s: number, a: number, raw: string): string {
  let text = (raw ?? "")
    .replace(/﴿[^﴾]*﴾/g, " ")
    .replace(/۝/g, " ")
    .replace(/\s+/g, " ")
    .trim();

  if (s !== 1 && s !== 9 && a === 1) {
    let plain = "";
    let cut = -1;
    for (let i = 0; i < text.length; i++) {
      plain += stripMarks(text[i]);
      if (plain.length >= BASMALA_PLAIN.length) {
        cut = i + 1;
        break;
      }
    }
    if (plain.startsWith(BASMALA_PLAIN) && cut > 0) {
      text = text.slice(cut).trim();
    }
  }
  return text;
}

export function cleanTransliterationText(raw: string): string {
  return (raw ?? "")
    .replace(/<[^>]+>/g, " ")
    .replace(/\[\d+\]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Parses extracted raw transliteration text (such as text extracted from a
 * transliteration PDF or structured text document) into Surah:Ayah records.
 * Supports formats like:
 *   "1:1 Bismillaahir Rahmaanir Raheem"
 *   "1.1 Bismillaahir Rahmaanir Raheem"
 *   "(1:1) Bismillaahir Rahmaanir Raheem"
 *   or "[Surah 1]" / "Surah 1" headings followed by "1. ..." numbered verses.
 */
export function parseStructuredTransliterationText(rawText: string): Record<string, Record<number, string>> {
  const out: Record<string, Record<number, string>> = {};
  let currentSurah: number | null = null;
  const lines = rawText.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    const surahHeader = line.match(/^(?:surah|sura|chapter)\s+(\d{1,3})\b/i);
    if (surahHeader) {
      const sNum = Number(surahHeader[1]);
      if (sNum >= 1 && sNum <= 114) {
        currentSurah = sNum;
        if (!out[String(sNum)]) out[String(sNum)] = {};
      }
      continue;
    }

    const explicit = line.match(/^\(?(\d{1,3})\s*[:.]\s*(\d{1,3})\)?\s+(.+)$/);
    if (explicit) {
      const sNum = Number(explicit[1]);
      const aNum = Number(explicit[2]);
      const text = cleanTransliterationText(explicit[3]);
      if (sNum >= 1 && sNum <= 114 && aNum >= 1 && text) {
        if (!out[String(sNum)]) out[String(sNum)] = {};
        out[String(sNum)][aNum] = text;
        currentSurah = sNum;
      }
      continue;
    }

    if (currentSurah !== null) {
      const numbered = line.match(/^\(?(\d{1,3})[.)\]]\s+(.+)$/);
      if (numbered) {
        const aNum = Number(numbered[1]);
        const text = cleanTransliterationText(numbered[2]);
        if (aNum >= 1 && text) {
          if (!out[String(currentSurah)]) out[String(currentSurah)] = {};
          out[String(currentSurah)][aNum] = text;
        }
      }
    }
  }

  return out;
}

interface RawSurahPayload {
  number: number;
  ayahs: Array<{ numberInSurah?: number; text: string }>;
}

async function fetchEdition(urls: string[]): Promise<RawSurahPayload[]> {
  let lastErr: unknown = null;
  for (const url of urls) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = (await res.json()) as { code?: number; data?: { surahs?: RawSurahPayload[] } };
      if (json?.code === 200 && Array.isArray(json?.data?.surahs) && json.data.surahs.length === 114) {
        return json.data.surahs;
      }
      throw new Error("Invalid Quran edition payload");
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr ?? new Error("Failed to fetch Quran dataset");
}

function readDiskCache(): FullStore | null {
  try {
    if (!fs.existsSync(QURAN_CACHE_FILE)) return null;
    const parsed = JSON.parse(fs.readFileSync(QURAN_CACHE_FILE, "utf8")) as { v?: number; surahs?: FullStore };
    if (parsed?.v === 1 && parsed.surahs && Object.keys(parsed.surahs).length === 114) {
      return parsed.surahs;
    }
  } catch {
    // ignore corrupt cache
  }
  return null;
}

function writeDiskCache(store: FullStore): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${QURAN_CACHE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify({ v: 1, surahs: store }), "utf8");
    fs.renameSync(tmp, QURAN_CACHE_FILE);
  } catch {
    // ignore cache write issues
  }
}

export async function getFullQuranWithTransliteration(): Promise<FullStore> {
  if (g.__noorQuranCache) return g.__noorQuranCache;

  const disk = readDiskCache();
  if (disk) {
    g.__noorQuranCache = disk;
    return disk;
  }

  if (g.__noorQuranPromise) return g.__noorQuranPromise;

  g.__noorQuranPromise = (async () => {
    const [arSurahs, trSurahs] = await Promise.all([fetchEdition(API_AR), fetchEdition(API_TRANSLIT)]);
    const trByNum = new Map<number, RawSurahPayload>(trSurahs.map((s) => [s.number, s]));
    const store: FullStore = {};

    for (const arS of arSurahs) {
      const trS = trByNum.get(arS.number);
      store[String(arS.number)] = arS.ayahs.map((ay, idx) => {
        const ayahNum = ay.numberInSurah ?? idx + 1;
        return {
          s: arS.number,
          a: ayahNum,
          ar: cleanAyahArabic(arS.number, ayahNum, ay.text),
          en: cleanTransliterationText(trS?.ayahs?.[idx]?.text ?? ""),
        };
      });
    }

    g.__noorQuranCache = store;
    writeDiskCache(store);
    return store;
  })().finally(() => {
    g.__noorQuranPromise = undefined;
  });

  return g.__noorQuranPromise;
}

export async function getSurahWithTransliteration(surahId: number): Promise<Ayah[]> {
  if (surahId < 1 || surahId > 114 || !Number.isInteger(surahId)) {
    throw new Error("Surah number must be between 1 and 114.");
  }

  if (g.__noorQuranCache?.[String(surahId)]) {
    return g.__noorQuranCache[String(surahId)];
  }

  const [arRes, trRes] = await Promise.all([
    fetch(`https://api.alquran.cloud/v1/surah/${surahId}/quran-uthmani`, { cache: "no-store" }),
    fetch(`https://api.alquran.cloud/v1/surah/${surahId}/en.transliteration`, { cache: "no-store" }),
  ]);

  if (!arRes.ok || !trRes.ok) {
    const full = await getFullQuranWithTransliteration();
    return full[String(surahId)] ?? [];
  }

  const arJson = (await arRes.json()) as { data?: { ayahs?: Array<{ numberInSurah?: number; text: string }> } };
  const trJson = (await trRes.json()) as { data?: { ayahs?: Array<{ numberInSurah?: number; text: string }> } };

  const arAyahs = arJson.data?.ayahs ?? [];
  const trAyahs = trJson.data?.ayahs ?? [];

  return arAyahs.map((ay, idx) => {
    const ayahNum = ay.numberInSurah ?? idx + 1;
    return {
      s: surahId,
      a: ayahNum,
      ar: cleanAyahArabic(surahId, ayahNum, ay.text),
      en: cleanTransliterationText(trAyahs[idx]?.text ?? ""),
    };
  });
}
