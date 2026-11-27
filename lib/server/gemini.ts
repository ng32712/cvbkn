import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";
import { alignTranscriptDP, analyzeExpectedWordTajweed, normalizeArabicText } from "./tajweed-engine";
import type { RecitationAnalysisResult, RecitationWordAnalysis, TajweedObservation, WordIssueType } from "./types";

function getClient(apiVersion?: string): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY is not configured on the server. Add your Gemini API key in Settings > Secrets.");
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function wrapPcmAsWavBase64(pcmBase64: string, sampleRate = 24000, channels = 1, bitDepth = 16): string {
  const pcm = Buffer.from(pcmBase64, "base64");
  const byteRate = (sampleRate * channels * bitDepth) / 8;
  const blockAlign = (channels * bitDepth) / 8;
  const header = Buffer.alloc(44);
  header.write("RIFF", 0);
  header.writeUInt32LE(36 + pcm.length, 4);
  header.write("WAVE", 8);
  header.write("fmt ", 12);
  header.writeUInt32LE(16, 16);
  header.writeUInt16LE(1, 20);
  header.writeUInt16LE(channels, 22);
  header.writeUInt32LE(sampleRate, 24);
  header.writeUInt32LE(byteRate, 28);
  header.writeUInt16LE(blockAlign, 32);
  header.writeUInt16LE(bitDepth, 34);
  header.write("data", 36);
  header.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([header, pcm]).toString("base64");
}

function normalizeAudioResult(data: string, rawMime?: string): { audioBase64: string; mimeType: string } {
  const mime = (rawMime || "audio/wav").toLowerCase();
  if (mime.includes("pcm") || mime.includes("l16")) {
    const rateMatch = mime.match(/rate=(\d+)/);
    const rate = rateMatch ? Number(rateMatch[1]) : 24000;
    return { audioBase64: wrapPcmAsWavBase64(data, rate), mimeType: "audio/wav" };
  }
  return { audioBase64: data, mimeType: rawMime || "audio/wav" };
}

async function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function formatGeminiError(err: unknown): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("GEMINI_API_KEY")) return raw;
  if (raw.includes("API_KEY_INVALID") || raw.includes("PERMISSION_DENIED") || raw.includes("403") || raw.includes("401")) {
    return "The server GEMINI_API_KEY was rejected by Gemini. Please verify your key in Settings > Secrets.";
  }
  if (raw.includes("RESOURCE_EXHAUSTED") || raw.includes("429")) {
    return "Gemini API rate limit reached temporarily. Please wait a moment and try again.";
  }
  return raw;
}

export async function synthesizeVoiceResponse(
  text: string,
  style = "Warm, encouraging, articulate Qur'an teacher"
): Promise<{ audioBase64: string; mimeType: string } | null> {
  const cleanText = text.trim();
  if (!cleanText) return null;

  const aiBeta = getClient("v1beta");
  const attempts: Array<() => Promise<{ audioBase64: string; mimeType: string } | null>> = [
    async () => {
      const response = await aiBeta.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [
          {
            role: "user",
            parts: [{ text: cleanText, speechMetadata: { style } }],
          },
        ],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      return part?.data ? normalizeAudioResult(part.data, part.mimeType) : null;
    },
    async () => {
      const response = await aiBeta.models.generateContent({
        model: "gemini-3.8-flash-tts",
        contents: [{ role: "user", parts: [{ text: `${style}: ${cleanText}` }] }],
        config: {
          responseModalities: ["AUDIO"],
          speechConfig: {
            voiceConfig: { prebuiltVoiceConfig: { voiceName: "Kore" } },
          },
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      return part?.data ? normalizeAudioResult(part.data, part.mimeType || "audio/L16;rate=24000") : null;
    },
    async () => {
      const response = await aiBeta.models.generateContent({
        model: "gemini-3.8-flash-lite-tts",
        contents: [{ role: "user", parts: [{ text: `${style}: ${cleanText}` }] }],
        config: {
          responseModalities: ["AUDIO"],
        },
      });
      const part = response.candidates?.[0]?.content?.parts?.[0]?.inlineData;
      return part?.data ? normalizeAudioResult(part.data, part.mimeType) : null;
    },
  ];

  let lastErr: unknown = null;
  for (const run of attempts) {
    try {
      const result = await run();
      if (result) return result;
    } catch (err) {
      lastErr = err;
    }
  }
  if (lastErr) throw lastErr;
  return null;
}

function computeWordsPerMinute(wordCount: number, durationMs?: number): { wpm: number; label: string } {
  if (!durationMs || durationMs < 600 || wordCount <= 0) {
    return { wpm: 0, label: "Measured" };
  }
  const minutes = durationMs / 60000;
  const wpm = Math.round(wordCount / minutes);
  if (wpm <= 42) return { wpm, label: "Measured (Tahqiq)" };
  if (wpm <= 68) return { wpm, label: "Balanced (Tadwir)" };
  return { wpm, label: "Brisk (Hadr)" };
}

export async function transcribeAudioHelper(audioBase64: string, mimeType: string): Promise<string> {
  const ai = getClient();
  try {
    const res = await ai.models.generateContent({
      model: "gemini-3.5-transcribe",
      contents: {
        parts: [
          { inlineData: { mimeType, data: audioBase64 } },
          {
            text: "Transcribe ONLY the exact Arabic Qur'anic words actually spoken in this audio clip. Do not auto-complete missed words. If silent or unintelligible, return an empty string.",
          },
        ],
      },
    });
    return (res.text ?? "").trim();
  } catch {
    return "";
  }
}

const VALID_ISSUE_TYPES = new Set<WordIssueType>([
  "none",
  "vowel-length",
  "letter-articulation",
  "tajweed-timing",
  "hesitation",
  "omitted",
]);

export async function analyzeRecitationAudio(params: {
  audioBase64?: string;
  mimeType?: string;
  expectedArabic: string;
  expectedTransliteration?: string;
  surah: number;
  ayah: number;
  mode: string;
  browserTranscript?: string;
  durationMs?: number;
  lang?: "en" | "rw" | "ar";
  historyContext?: {
    previousAttempts: number;
    lastScore?: number;
    bestScore?: number;
    difficultWords?: string[];
  };
}): Promise<RecitationAnalysisResult> {
  const ai = getClient();
  const expectedWords = params.expectedArabic.trim().split(/\s+/).filter(Boolean);
  const lang = params.lang === "rw" || params.lang === "ar" ? params.lang : "en";
  const langInstruction =
    lang === "rw"
      ? "Language requirement: Write ALL feedback text ('analysis', 'strengths', 'improvements', 'tajweedObservations.detail', 'pacingTip', 'wordFeedback.note', and 'voiceResponseText') in clear, warm, natural Kinyarwanda. Keep Qur'anic Arabic words and standard Tajweed terms (Madd, Ghunnah, Qalqalah, Shaddah, Tafkheem) intact."
      : lang === "ar"
        ? "Language requirement: Write ALL feedback text in clear, warm, encouraging Arabic."
        : "Language requirement: Write ALL feedback text in clear, encouraging English.";

  // Always run dedicated audio transcription when audio is provided so we don't rely solely on Web Speech
  let dedicatedTranscript = "";
  if (params.audioBase64 && params.mimeType) {
    dedicatedTranscript = await transcribeAudioHelper(params.audioBase64, params.mimeType);
  }
  const browserTranscript = params.browserTranscript?.trim() || "";
  const primaryTranscript = dedicatedTranscript || browserTranscript;

  // Run deterministic server-side word-by-word Tajweed analysis & DP sequence alignment
  const wordDossier = analyzeExpectedWordTajweed(expectedWords, params.expectedTransliteration);
  const dpAlignment = alignTranscriptDP(expectedWords, primaryTranscript);
  const paceStat = computeWordsPerMinute(expectedWords.length, params.durationMs);

  const wordDossierLines = wordDossier.map((d, idx) => {
    const al = dpAlignment[idx];
    const alignedNote = al?.spokenToken
      ? `pre-aligned="${al.spokenToken}" (sim=${Math.round(al.similarity * 100)}%, ${al.preStatus})`
      : "pre-aligned=none";
    const cue = d.transliterationCue ? ` [${d.transliterationCue}]` : "";
    return `  [${idx}] ${d.word}${cue} | rules: ${d.rules.join(", ")} | ${alignedNote}`;
  });

  const histLine = params.historyContext
    ? `Learner history for ${params.surah}:${params.ayah}: ${params.historyContext.previousAttempts} prior attempts` +
      (params.historyContext.lastScore !== undefined ? `, last score ${params.historyContext.lastScore}/100` : "") +
      (params.historyContext.bestScore !== undefined ? `, personal best ${params.historyContext.bestScore}/100` : "") +
      (params.historyContext.difficultWords?.length
        ? `, previously tricky words: ${params.historyContext.difficultWords.join(", ")}`
        : "") +
      "."
    : "";

  const isSingleWordDrill = params.mode === "word" && expectedWords.length === 1;

  const prompt = [
    `You are Noor's expert Qur'an recitation and Tajweed evaluator analyzing Surah ${params.surah}, Ayah ${params.ayah} (mode: ${params.mode}).`,
    langInstruction,
    `Word-by-word verified Qur'anic dossier (${expectedWords.length} words, indexed 0..${expectedWords.length - 1}):`,
    ...wordDossierLines,
    params.expectedTransliteration ? `Full transliteration reference: ${params.expectedTransliteration}` : "",
    dedicatedTranscript ? `Dedicated audio transcription: ${dedicatedTranscript}` : "",
    browserTranscript && browserTranscript !== dedicatedTranscript
      ? `Live browser speech transcript: ${browserTranscript}`
      : "",
    params.durationMs ? `Attempt duration: ${(params.durationMs / 1000).toFixed(1)}s (~${paceStat.wpm} wpm, ${paceStat.label}).` : "",
    histLine,
    "",
    "Strict Word-by-Word Analysis Protocol:",
    params.audioBase64
      ? "1. Listen closely to the attached learner audio recording word by word from left-to-right recitation order (Arabic word 0 to N-1). Verify what was ACTUALLY spoken; never assume or hallucinate omitted words. If silent or background noise only, return empty transcript and mark words as 'missed' with confidence 0."
      : "1. Strictly evaluate the speech transcript against each expected Arabic word 0..N-1.",
    isSingleWordDrill
      ? "2. SINGLE-WORD DRILL: Inspect letter-by-letter Makharij, short vowels (Fatha/Kasra/Damma), Shaddah doubling, and Madd elongation for word [0]. Give crystal-clear articulatory advice in 'note'."
      : `2. Return one 'wordFeedback' entry for EVERY word index 0..${expectedWords.length - 1} in exact order:`,
    "   - index: exact integer word index",
    "   - expected: exact verified Arabic word",
    "   - status: 'matched' (85-100 confidence, accurate letters & vowels), 'uncertain' (55-84 confidence, rushed vowel, missed Tajweed elongation/nasality, or slight slip), or 'missed' (0-54 confidence, omitted or mispronounced word)",
    "   - confidence: integer 0..100 reflecting word pronunciation & Tajweed accuracy",
    "   - spoken: exact Arabic word/phoneme heard for that slot (or '' if omitted)",
    "   - tajweedRule: primary Tajweed rule tested on this word (max 4 words)",
    "   - issueType: one of 'none', 'vowel-length', 'letter-articulation', 'tajweed-timing', 'hesitation', 'omitted'",
    "   - note: one specific, actionable coaching sentence (max 20 words) tailored to THIS word",
    "3. Compute calibrated scores 0..100:",
    "   - score: holistic overall score weighted by word-by-word accuracy, Makharij clarity, fluency, and Tajweed",
    "   - accuracyScore: word completeness and exact sequence",
    "   - pronunciationScore: Makharij letter clarity and short/long vowel precision",
    "   - fluencyScore: steady breath control, rhythm, and smooth word transitions",
    "   - tajweedScore: Madd counts, Ghunnah nasality, Shaddah stress, Qalqalah bounce, and stopping rules",
    "4. Provide 2-3 'tajweedObservations' (rule, status: 'good' | 'needs-work', detail).",
    "5. Provide 'pacingTip' (one short actionable pacing sentence).",
    "6. Provide 'analysis' (2-3 specific sentences naming exact words/rules that were strong or need work), 1-3 'strengths', and 1-3 'improvements'.",
    "7. Provide 'voiceResponseText': 1-2 warm, natural spoken sentences (plain text, zero markdown/bullets) suitable for TTS coaching.",
    "Important: Never claim religious authority or alter verified Qur'anic text.",
  ]
    .filter(Boolean)
    .join("\n");

  const parts: Array<{ inlineData?: { mimeType: string; data: string }; text?: string }> = [];
  if (params.audioBase64 && params.mimeType) {
    parts.push({
      inlineData: {
        mimeType: params.mimeType,
        data: params.audioBase64,
      },
    });
  }
  parts.push({ text: prompt });

  const schemaConfig = {
    responseMimeType: "application/json",
    responseSchema: {
      type: Type.OBJECT,
      properties: {
        transcript: { type: Type.STRING },
        score: { type: Type.INTEGER },
        accuracyScore: { type: Type.INTEGER },
        pronunciationScore: { type: Type.INTEGER },
        fluencyScore: { type: Type.INTEGER },
        tajweedScore: { type: Type.INTEGER },
        pacingTip: { type: Type.STRING },
        analysis: { type: Type.STRING },
        strengths: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        improvements: {
          type: Type.ARRAY,
          items: { type: Type.STRING },
        },
        tajweedObservations: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              rule: { type: Type.STRING },
              status: { type: Type.STRING },
              detail: { type: Type.STRING },
            },
            required: ["rule", "status", "detail"],
          },
        },
        voiceResponseText: { type: Type.STRING },
        wordFeedback: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              index: { type: Type.INTEGER },
              expected: { type: Type.STRING },
              status: { type: Type.STRING },
              confidence: { type: Type.INTEGER },
              spoken: { type: Type.STRING },
              tajweedRule: { type: Type.STRING },
              issueType: { type: Type.STRING },
              note: { type: Type.STRING },
            },
            required: ["index", "expected", "status", "confidence", "issueType", "note"],
          },
        },
      },
      required: [
        "transcript",
        "score",
        "accuracyScore",
        "pronunciationScore",
        "fluencyScore",
        "tajweedScore",
        "analysis",
        "strengths",
        "improvements",
        "tajweedObservations",
        "voiceResponseText",
        "wordFeedback",
      ],
    },
  };

  const attemptConfigs: Array<{ model: string; thinkingLevel?: ThinkingLevel }> = [
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.MEDIUM },
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW },
    { model: "gemini-3.1-flash-lite" },
  ];
  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  const errors: string[] = [];

  for (let i = 0; i < attemptConfigs.length; i++) {
    const cfg = attemptConfigs[i];
    try {
      response = await ai.models.generateContent({
        model: cfg.model,
        contents: { parts },
        config: {
          ...schemaConfig,
          ...(cfg.thinkingLevel ? { thinkingConfig: { thinkingLevel: cfg.thinkingLevel } } : {}),
        },
      });
      break;
    } catch (err) {
      const msg = formatGeminiError(err);
      errors.push(`${cfg.model}: ${msg}`);
      if (msg.includes("rejected by Gemini") || msg.includes("not configured")) {
        throw new Error(msg);
      }
      if (i < attemptConfigs.length - 1) {
        await sleep(350 * (i + 1));
      }
    }
  }

  if (!response) {
    throw new Error(errors[0] || "Recitation analysis service is temporarily unavailable.");
  }

  const rawJson = (response.text ?? "{}").trim();
  const parsed = JSON.parse(rawJson) as Partial<RecitationAnalysisResult> & { pacingTip?: string };

  const clamp = (n: unknown, fallback = 0) => {
    const v = typeof n === "number" && Number.isFinite(n) ? Math.round(n) : fallback;
    return Math.max(0, Math.min(100, v));
  };

  const finalTranscript = (parsed.transcript?.trim() || primaryTranscript || "").trim();
  const normalizedTokens = normalizeArabicText(finalTranscript).split(/\s+/).filter(Boolean);
  const finalDp = alignTranscriptDP(expectedWords, finalTranscript);

  const wordFeedback: RecitationWordAnalysis[] = expectedWords.map((word, idx) => {
    const found = parsed.wordFeedback?.find((w) => w.index === idx);
    const dossier = wordDossier[idx];
    const dpInfo = finalDp[idx];

    let status: "matched" | "uncertain" | "missed" =
      found?.status === "matched" || found?.status === "uncertain" || found?.status === "missed"
        ? found.status
        : dpInfo?.preStatus ?? "missed";

    // Deterministic cross-check: if transcript clearly matches via DP or token match
    if (status === "missed" && (dpInfo?.preStatus === "matched" || normalizedTokens.includes(dossier.normalized))) {
      status = "uncertain";
    }

    const defaultConf = status === "matched" ? 92 : status === "uncertain" ? 72 : 25;
    const confidence = found?.confidence !== undefined ? clamp(found.confidence, defaultConf) : defaultConf;

    const rawIssue = found?.issueType;
    const issueType: WordIssueType =
      rawIssue && VALID_ISSUE_TYPES.has(rawIssue)
        ? rawIssue
        : status === "matched"
          ? "none"
          : status === "missed"
            ? "omitted"
            : "tajweed-timing";

    const fallbackTip =
      lang === "rw" ? dossier.focusTipRw : lang === "ar" ? dossier.focusTipAr : dossier.focusTipEn;

    return {
      index: idx,
      expected: word,
      status,
      confidence,
      spoken: (found?.spoken || dpInfo?.spokenToken || "").slice(0, 120),
      tajweedRule: (found?.tajweedRule || dossier.primaryRule || "").slice(0, 60),
      issueType,
      transliterationCue: dossier.transliterationCue,
      detectedRules: dossier.rules,
      note: (found?.note?.trim() || fallbackTip).slice(0, 240),
    };
  });

  const tajweedObservations: TajweedObservation[] = Array.isArray(parsed.tajweedObservations)
    ? parsed.tajweedObservations
        .filter((o): o is TajweedObservation => Boolean(o && o.rule && o.detail))
        .slice(0, 4)
        .map((o) => ({
          rule: String(o.rule).slice(0, 60),
          status: o.status === "good" ? "good" : "needs-work",
          detail: String(o.detail).slice(0, 220),
        }))
    : [];

  const avgWordConfidence =
    wordFeedback.reduce((sum, w) => sum + (w.confidence ?? 0), 0) / Math.max(1, wordFeedback.length);
  const fallbackTajweed = clamp(Math.round((avgWordConfidence + clamp(parsed.pronunciationScore)) / 2));

  const voiceResponseText =
    parsed.voiceResponseText?.trim() ||
    (lang === "rw"
      ? "Urakoze gusoma. Komeza witoze ku muvuduko utuje kandi wite ku inyajwi zikururwa."
      : "Thank you for reciting. Keep practicing at a steady pace and pay close attention to vowel elongations.");

  let voiceAudioBase64: string | undefined;
  let voiceAudioMimeType: string | undefined;
  try {
    const ttsStyle =
      lang === "rw"
        ? "Warm, encouraging, articulate teacher speaking clearly in Kinyarwanda"
        : lang === "ar"
          ? "Warm, articulate Qur'an teacher speaking clearly in Arabic"
          : "Warm, encouraging, articulate Qur'an teacher";
    const tts = await synthesizeVoiceResponse(voiceResponseText, ttsStyle);
    if (tts) {
      voiceAudioBase64 = tts.audioBase64;
      voiceAudioMimeType = tts.mimeType;
    }
  } catch {
    // Non-fatal: still return full structured analysis
  }

  return {
    transcript: finalTranscript,
    score: clamp(parsed.score, Math.round(avgWordConfidence)),
    accuracyScore: clamp(parsed.accuracyScore, Math.round(avgWordConfidence)),
    pronunciationScore: clamp(parsed.pronunciationScore, Math.round(avgWordConfidence)),
    fluencyScore: clamp(parsed.fluencyScore, Math.round(avgWordConfidence)),
    tajweedScore: parsed.tajweedScore !== undefined ? clamp(parsed.tajweedScore) : fallbackTajweed,
    analysis: parsed.analysis?.trim() || (lang === "rw" ? "Imisomere yawe yasuzumwe." : "Recitation evaluated."),
    strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 4) : [],
    improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 4) : [],
    tajweedObservations,
    pacing: {
      wordsPerMinute: paceStat.wpm,
      label: paceStat.label,
      tip:
        (typeof parsed.pacingTip === "string" && parsed.pacingTip.trim()) ||
        (lang === "rw"
          ? paceStat.wpm > 68
            ? "Gabanya umuvuduko gake ku nyajwi ndende (madd) kugira ngo buri nyuguti isohoke neza."
            : "Umuvuduko utuje kandi umeze neza — komeza uhumeke neza hagati y'amagambo."
          : paceStat.wpm > 68
            ? "Slow slightly on elongated vowels (madd) so every letter finishes cleanly."
            : "Steady, unhurried pace — maintain even breathing between words."),
    },
    voiceResponseText,
    voiceAudioBase64,
    voiceAudioMimeType,
    wordFeedback,
  };
}

export async function answerRecitationCoachQuestion(params: {
  question: string;
  surah: number;
  ayah: number;
  expectedArabic: string;
  expectedTransliteration?: string;
  lastScore?: number;
  lastAnalysis?: string;
  missedWords?: string[];
  includeAudio?: boolean;
  lang?: "en" | "rw" | "ar";
}): Promise<{ answer: string; practiceDrillTip: string; audioBase64?: string; mimeType?: string }> {
  const ai = getClient();
  const lang = params.lang === "rw" || params.lang === "ar" ? params.lang : "en";
  const langRule =
    lang === "rw"
      ? "Write both 'answer' and 'practiceDrillTip' in warm, clear, natural Kinyarwanda (keeping Arabic words and Tajweed terms intact)."
      : lang === "ar"
        ? "Write both 'answer' and 'practiceDrillTip' in clear, encouraging Arabic."
        : "Write both 'answer' and 'practiceDrillTip' in warm, clear English.";

  const prompt = [
    `You are Noor's Qur'an recitation coach answering a learner's follow-up question about Surah ${params.surah}, Ayah ${params.ayah}.`,
    langRule,
    `Verified Arabic text: ${params.expectedArabic}`,
    params.expectedTransliteration ? `Transliteration: ${params.expectedTransliteration}` : "",
    params.lastScore !== undefined ? `Learner's latest score: ${params.lastScore}/100.` : "",
    params.lastAnalysis ? `Previous analysis summary: ${params.lastAnalysis}` : "",
    params.missedWords?.length ? `Words needing focus: ${params.missedWords.join(", ")}` : "",
    `Learner question: "${params.question}"`,
    "",
    "Respond concisely in JSON:",
    "- answer: 2-3 clear, encouraging sentences directly answering how to pronounce or improve (reference transliteration and letter articulation cleanly, no markdown bullets).",
    "- practiceDrillTip: 1 short actionable step the learner can try on their very next attempt.",
    "Never alter Qur'anic text or claim religious legal authority.",
  ]
    .filter(Boolean)
    .join("\n");

  const modelsToTry = ["gemini-4-hydrogen", "gemini-3.1-flash-lite"];
  let response: Awaited<ReturnType<typeof ai.models.generateContent>> | null = null;
  const errors: string[] = [];

  for (let i = 0; i < modelsToTry.length; i++) {
    const model = modelsToTry[i];
    try {
      response = await ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              answer: { type: Type.STRING },
              practiceDrillTip: { type: Type.STRING },
            },
            required: ["answer", "practiceDrillTip"],
          },
        },
      });
      break;
    } catch (err) {
      errors.push(`${model}: ${err instanceof Error ? err.message : String(err)}`);
      if (i < modelsToTry.length - 1) await sleep(300);
    }
  }

  if (!response) {
    throw new Error(errors.join(" | ") || "Coach response unavailable right now.");
  }

  const parsed = JSON.parse((response.text ?? "{}").trim()) as { answer?: string; practiceDrillTip?: string };
  const answer =
    parsed.answer?.trim() || "Listen closely to each elongated vowel and articulate each consonant cleanly before moving to the next word.";
  const practiceDrillTip =
    parsed.practiceDrillTip?.trim() || "Play the ayah once slowly, then repeat the highlighted words aloud.";

  let audioBase64: string | undefined;
  let mimeType: string | undefined;
  if (params.includeAudio !== false) {
    try {
      const tts = await synthesizeVoiceResponse(answer);
      if (tts) {
        audioBase64 = tts.audioBase64;
        mimeType = tts.mimeType;
      }
    } catch {
      /* non-fatal */
    }
  }

  return { answer, practiceDrillTip, audioBase64, mimeType };
}
