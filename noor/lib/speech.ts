"use client";
/* ============================================================
   NOOR — REAL-TIME RECITATION ENGINE
   Full-stack speech pipeline:

     Microphone (MediaRecorder + Web Audio Analyser + optional
     Web Speech live interim) → Server-side Gemini multimodal
     audio analysis & scoring (/api/recitation/analyze) →
     word-level verification, score breakdown & spoken TTS
     coaching response.
   ============================================================ */
import { currentLang, getAuthHeaders, isCloudSyncActive } from "./core";
import { loadFirestoreRecitationHistory, saveFirestoreRecitationEntry } from "./firebase";

export type WordState = "locked" | "current" | "matched" | "uncertain" | "missed";

export type SessionPhase = "idle" | "permission" | "listening" | "processing" | "done";

export type SessionErrorKind = "mic-denied" | "no-mic" | "unsupported" | "no-speech" | "network" | "interrupted";

export interface SessionError {
  kind: SessionErrorKind;
  detail?: string;
}

export interface SessionContext {
  surah?: number;
  ayah?: number;
  expectedTransliteration?: string;
  mode?: string;
  lang?: "en" | "rw" | "ar";
  micSensitivity?: number;
  noiseThreshold?: number;
}

export type WordIssueType =
  | "none"
  | "vowel-length"
  | "letter-articulation"
  | "tajweed-timing"
  | "hesitation"
  | "omitted";

export interface WordFeedbackDetail {
  index: number;
  expected: string;
  status: "matched" | "uncertain" | "missed";
  confidence?: number;
  spoken?: string;
  tajweedRule?: string;
  issueType?: WordIssueType;
  transliterationCue?: string;
  detectedRules?: string[];
  note?: string;
}

export interface PreparedWordCue {
  index: number;
  word: string;
  transliterationCue?: string;
  primaryRule: string;
  rules: string[];
  tip: string;
}

export interface TajweedObservation {
  rule: string;
  status: "good" | "needs-work";
  detail: string;
}

export interface RecitationPacing {
  wordsPerMinute: number;
  label: string;
  tip: string;
}

export interface RecitationHistoryItem {
  id: string;
  ts: number;
  surah: number;
  ayah: number;
  mode: string;
  durationMs: number;
  score: number;
  accuracyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  tajweedScore: number;
  transcript: string;
  analysis: string;
  strengths: string[];
  improvements: string[];
  tajweedObservations: TajweedObservation[];
  pacing: RecitationPacing;
  voiceResponseText: string;
  wordFeedback: WordFeedbackDetail[];
}

export interface RecitationHistorySummary {
  count: number;
  bestScore: number;
  averageScore: number;
  latestScore: number | null;
  latestDelta: number | null;
}

export interface SessionSnapshot {
  phase: SessionPhase;
  error: SessionError | null;
  states: WordState[];
  total: number;
  matched: number;
  uncertain: number;
  resolved: number; // matched + uncertain
  missed: number;
  complete: boolean;
  interim: string;
  transcript: string;
  elapsedMs: number;
  attempt: number;
  recordedAudioUrl?: string;
  score?: number;
  accuracyScore?: number;
  pronunciationScore?: number;
  fluencyScore?: number;
  tajweedScore?: number;
  analysis?: string;
  strengths?: string[];
  improvements?: string[];
  tajweedObservations?: TajweedObservation[];
  pacing?: RecitationPacing;
  wordFeedback?: WordFeedbackDetail[];
  voiceResponseText?: string;
  voiceAudioBase64?: string;
  voiceAudioMimeType?: string;
  deltaFromLast?: number | null;
  bestScore?: number;
  attemptNumber?: number;
}

/* ---------------- Arabic normalizer (speech comparison ONLY) ---------------- */

const TASHKEEL = /[\u064B-\u065F\u0670]/g;
const MARKS = /[\u0610-\u061A\u06D6-\u06ED\u0640\u0671]/g;
const HAMZA_ON_ALIF = /[\u0623\u0625\u0672]/g;
const HAMZA_ON_WAW = /\u0624/g;
const HAMZA_ON_YA = /\u0626/g;
const BARE_HAMZA = /\u0621/g;
const ALEF_MAKSURA = /\u0649/g;
const TATWEEL = /\u0640/g;
const AR_DIGITS = /[\u0660-\u0669]/g;

/** Normalize a speech-recognition artifact OR a verified word for comparison.
 *  Returns a NEW string — inputs (and the dataset) are never mutated. */
export function normalizeForMatching(input: string): string {
  return input
    .normalize("NFC")
    .replace(/[\u200B-\u200F\u2028-\u202F\uFEFF]/g, "")
    .replace(/[.,،؛:!?"'()\[\]{}«»\-–—]/g, " ")
    .replace(TASHKEEL, "")
    .replace(MARKS, "")
    .replace(TATWEEL, "")
    .replace(HAMZA_ON_ALIF, "\u0627")
    .replace(HAMZA_ON_WAW, "\u0648")
    .replace(HAMZA_ON_YA, "\u064A")
    .replace(BARE_HAMZA, "")
    .replace(ALEF_MAKSURA, "\u064A")
    .replace(AR_DIGITS, "")
    .replace(/\s+/g, " ")
    .trim();
}

export const tokenize = (text: string): string[] => normalizeForMatching(text).split(" ").filter(Boolean);

/* ---------------- similarity ---------------- */

function levenshtein(a: string, b: string): number {
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
    }
    [prev, curr] = [curr, prev];
  }
  return prev[n];
}

const similarity = (a: string, b: string): number => {
  const max = Math.max(a.length, b.length);
  return max === 0 ? 1 : 1 - levenshtein(a, b) / max;
};

const variantsOf = (word: string): string[] => {
  const base = normalizeForMatching(word);
  const set = new Set<string>();
  if (base) set.add(base);
  const noAlif = base.replace(/^\u0627+/, "");
  if (noAlif.length >= 2) set.add(noAlif);
  const yaTail = base.replace(/\u064A$/, "\u0649");
  if (yaTail !== base) set.add(yaTail);
  return Array.from(set);
};

/* ---------------- sequential word matcher ---------------- */

const MATCH_EXACT = 0.999;
const MATCH_TOLERANT = 0.7;
const WINDOW = 2; // how far ahead a recognized token may reach

export interface MatchResult {
  states: WordState[];
  pointer: number;
  matched: number;
  uncertain: number;
  missed: number;
}

export class WordMatcher {
  private variants: string[][];
  constructor(verifiedWords: string[]) {
    this.variants = verifiedWords.map(variantsOf);
  }
  get total(): number {
    return this.variants.length;
  }

  /** Live alignment — idempotent: recomputed from the whole transcript each time. */
  align(tokens: string[]): MatchResult {
    const n = this.variants.length;
    const states: WordState[] = new Array(n).fill("locked");
    let matched = 0, uncertain = 0;
    let pointer = 0;
    for (const tok of tokens) {
      if (pointer >= n) break;
      let bestIdx = -1, bestScore = 0;
      const limit = Math.min(n - 1, pointer + WINDOW);
      for (let i = pointer; i <= limit; i++) {
        for (const v of this.variants[i]) {
          const exact = v === tok || (v.length <= 2 && v === tok);
          const score = exact ? 1 : v.length <= 2 || tok.length <= 2 ? (v === tok ? 1 : 0) : similarity(v, tok);
          if (score > bestScore) {
            bestScore = score;
            bestIdx = i;
          }
        }
      }
      if (bestIdx >= 0 && bestScore >= MATCH_EXACT) {
        states[bestIdx] = "matched";
        matched++;
        pointer = bestIdx + 1;
      } else if (bestIdx >= 0 && bestScore >= MATCH_TOLERANT) {
        states[bestIdx] = "uncertain";
        uncertain++;
        pointer = bestIdx + 1;
      }
      // lower scores: treat as STT noise / extra speech — do not penalize yet
    }
    if (pointer < n) states[pointer] = "current";
    return { states, pointer, matched, uncertain, missed: 0 };
  }

  /** Final verdict — anything never reached counts as missed. */
  finalize(tokens: string[]): MatchResult {
    const r = this.align(tokens);
    let missed = 0;
    for (let i = r.pointer; i < this.variants.length; i++) {
      r.states[i] = "missed";
      missed++;
    }
    return { ...r, missed };
  }
}

/* ---------------- microphone controller ---------------- */

export class MicrophoneController {
  private stream: MediaStream | null = null;
  private ctx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private recorder: MediaRecorder | null = null;
  private chunks: Blob[] = [];
  private recordedMime = "audio/webm";
  private raf = 0;
  private sensitivity = 1;
  private peakActiveLevel = 0;
  /** Live 0..1 input level, written every animation frame while acquired. */
  level: { current: number } = { current: 0 };

  getPeakLevel(): number {
    return this.peakActiveLevel;
  }

  static async permissionState(): Promise<"granted" | "denied" | "prompt" | "unknown"> {
    try {
      if (navigator.permissions && "query" in navigator.permissions) {
        const p = await navigator.permissions.query({ name: "microphone" as PermissionName });
        return p.state as "granted" | "denied" | "prompt";
      }
    } catch {
      /* fall through */
    }
    return "unknown";
  }

  /** Requests microphone access (the browser shows its own prompt),
   *  starts feeding real analyser data into `this.level`, and records
   *  audio chunks via MediaRecorder for server-side analysis. */
  async acquire(opts?: { sensitivity?: number }): Promise<void> {
    if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error("no-media"), { name: "NotFoundError" });
    this.sensitivity = typeof opts?.sensitivity === "number" ? Math.max(0.5, Math.min(2.5, opts.sensitivity)) : 1;
    this.peakActiveLevel = 0;
    this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const AC: typeof AudioContext = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    this.ctx = new AC();
    if (this.ctx.state === "suspended") await this.ctx.resume().catch(() => {});
    const source = this.ctx.createMediaStreamSource(this.stream);
    this.analyser = this.ctx.createAnalyser();
    this.analyser.fftSize = 256;
    this.analyser.smoothingTimeConstant = 0.55;
    source.connect(this.analyser);
    const bins = new Uint8Array(this.analyser.frequencyBinCount);
    const loop = () => {
      if (!this.analyser) return;
      this.analyser.getByteFrequencyData(bins);
      let sum = 0;
      for (let i = 0; i < bins.length; i++) sum += bins[i];
      const scaled = Math.min(1, (sum / bins.length / 255) * 1.9 * this.sensitivity);
      this.level.current = scaled;
      if (scaled > this.peakActiveLevel) this.peakActiveLevel = scaled;
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);

    this.chunks = [];
    if (typeof MediaRecorder !== "undefined") {
      const candidates = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4", "audio/ogg;codecs=opus"];
      const chosen = candidates.find((m) => MediaRecorder.isTypeSupported?.(m));
      try {
        this.recorder = chosen ? new MediaRecorder(this.stream, { mimeType: chosen }) : new MediaRecorder(this.stream);
        this.recordedMime = this.recorder.mimeType || chosen || "audio/webm";
        this.recorder.ondataavailable = (ev) => {
          if (ev.data && ev.data.size > 0) this.chunks.push(ev.data);
        };
        this.recorder.start(100);
      } catch {
        this.recorder = null;
      }
    }
  }

  async stopRecording(): Promise<{ base64: string; mimeType: string; blobUrl?: string } | null> {
    const rec = this.recorder;
    if (!rec || rec.state === "inactive") return null;

    await new Promise<void>((resolve) => {
      const timer = setTimeout(resolve, 1400);
      rec.onstop = () => {
        clearTimeout(timer);
        resolve();
      };
      try {
        if (typeof rec.requestData === "function" && rec.state === "recording") {
          rec.requestData();
        }
        rec.stop();
      } catch {
        clearTimeout(timer);
        resolve();
      }
    });

    if (this.chunks.length === 0) return null;
    const blob = new Blob(this.chunks, { type: this.recordedMime });
    if (blob.size < 120) return null;

    const blobUrl = typeof URL !== "undefined" ? URL.createObjectURL(blob) : undefined;

    const base64 = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onloadend = () => {
        const res = typeof reader.result === "string" ? reader.result : "";
        const comma = res.indexOf(",");
        resolve(comma >= 0 ? res.slice(comma + 1) : res);
      };
      reader.onerror = () => resolve("");
      reader.readAsDataURL(blob);
    });

    return base64 ? { base64, mimeType: this.recordedMime, blobUrl } : null;
  }

  release(): void {
    cancelAnimationFrame(this.raf);
    if (this.recorder && this.recorder.state !== "inactive") {
      try {
        this.recorder.stop();
      } catch {
        /* noop */
      }
    }
    this.recorder = null;
    this.chunks = [];
    this.stream?.getTracks().forEach((t) => t.stop());
    this.stream = null;
    this.ctx?.close().catch(() => {});
    this.ctx = null;
    this.analyser = null;
    this.level.current = 0;
  }
}

/* ---------------- speech recognition service ---------------- */

export interface RecognitionEvents {
  onInterim: (text: string) => void;
  onFinal: (text: string) => void;
  onError: (err: SessionError) => void;
  onEnd: () => void;
}

export interface SpeechRecognizer {
  start(): void;
  stop(): void;
  abort(): void;
}

export function speechRecognitionSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return typeof (w.SpeechRecognition ?? w.webkitSpeechRecognition) === "function";
}

type RawRecognition = {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
};

function createRaw(): RawRecognition | null {
  const w = window as unknown as Record<string, new () => RawRecognition>;
  const Ctor = w.SpeechRecognition ?? w.webkitSpeechRecognition;
  return Ctor ? new Ctor() : null;
}

/** Browser Web-Speech recognizer configured for Arabic, with continuous +
 *  interim results. Transient `no-speech` pauses restart silently while the
 *  session is active; hard errors are surfaced. Swap this class for a
 *  streaming STT provider later — the interface stays the same. */
export class BrowserArabicRecognizer implements SpeechRecognizer {
  private rec: RawRecognition | null = null;
  private active = false;
  private stoppedByUser = false;
  private silentRestarts = 0;
  private gotSpeech = false;

  constructor(private events: RecognitionEvents, private lang = "ar-SA") {}

  start(): void {
    this.active = true;
    this.stoppedByUser = false;
    this.silentRestarts = 0;
    this.spawn();
  }

  private spawn(): void {
    const rec = createRaw();
    if (!rec) {
      this.active = false;
      this.events.onError({ kind: "unsupported" });
      return;
    }
    this.rec = rec;
    rec.lang = this.lang;
    rec.continuous = true;
    rec.interimResults = true;
    rec.maxAlternatives = 1;
    rec.onresult = (e) => {
      let interim = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i];
        const text = r[0]?.transcript ?? "";
        if (r.isFinal) {
          if (text.trim()) this.gotSpeech = true;
          this.events.onFinal(text);
        } else {
          interim += text;
        }
      }
      if (interim) this.events.onInterim(interim);
    };
    rec.onerror = (e) => {
      if (e.error === "no-speech") {
        // silence while thinking — handled by the onend restart logic
        return;
      }
      this.active = false;
      this.events.onError(mapError(e.error));
    };
    rec.onend = () => {
      if (this.active && !this.stoppedByUser) {
        if (!this.gotSpeech && this.silentRestarts >= 3) {
          this.active = false;
          this.events.onError({ kind: "no-speech" });
          return;
        }
        this.silentRestarts += this.gotSpeech ? 0 : 1;
        try {
          this.spawn();
          this.rec?.start();
        } catch {
          /* restart race — next tick */
          setTimeout(() => {
            if (this.active) {
              this.spawn();
              this.rec?.start();
            }
          }, 120);
        }
        return;
      }
      this.events.onEnd();
    };
    try {
      rec.start();
    } catch {
      /* already started */
    }
  }

  stop(): void {
    this.stoppedByUser = true;
    this.active = false;
    try {
      this.rec?.stop();
    } catch {
      /* noop */
    }
    // guarantee onEnd fires even if the engine never does
    setTimeout(() => this.events.onEnd(), 900);
  }

  abort(): void {
    this.active = false;
    this.stoppedByUser = true;
    try {
      this.rec?.abort();
    } catch {
      /* noop */
    }
  }
}

function mapError(code: string): SessionError {
  switch (code) {
    case "not-allowed":
      return { kind: "mic-denied" };
    case "audio-capture":
      return { kind: "no-mic" };
    case "service-not-allowed":
    case "language-not-supported":
    case "bad-grammar":
      return { kind: "unsupported", detail: code };
    case "network":
      return { kind: "network" };
    case "aborted":
      return { kind: "interrupted" };
    default:
      return { kind: "interrupted", detail: code };
  }
}

/* ---------------- recitation session (orchestrator) ---------------- */

export class RecitationSession {
  /** Identity tag set by the React hook so sessions can be swapped per ayah. */
  key = "";
  readonly mic = new MicrophoneController();
  private verifiedWords: string[];
  private context: SessionContext;
  private matcher: WordMatcher;
  private recognizer: SpeechRecognizer | null = null;
  private listeners = new Set<(s: SessionSnapshot) => void>();
  private transcript = "";
  private interim = "";
  private phase: SessionPhase = "idle";
  private error: SessionError | null = null;
  private startedAt = 0;
  private elapsed = 0;
  private attempt = 0;
  private completeTimer: number | null = null;
  private tickTimer: number | null = null;
  private endGuard = false;
  private saved = false;
  private recordedAudioUrl: string | undefined = undefined;
  private lastAnalysis: Partial<SessionSnapshot> = {};
  onSaved: ((result: MatchResult & { transcript: string; elapsedMs: number; attempt: number }) => void) | null = null;

  constructor(verifiedWords: string[], lang = "ar-SA", context: SessionContext = {}) {
    this.verifiedWords = verifiedWords;
    this.context = context;
    this.matcher = new WordMatcher(verifiedWords);
    if (typeof window !== "undefined" && speechRecognitionSupported()) {
      this.recognizer = new BrowserArabicRecognizer({
        onInterim: (t) => {
          this.interim = t;
          this.recompute();
        },
        onFinal: (t) => {
          this.transcript += " " + t;
          this.interim = "";
          this.recompute();
        },
        onError: () => {
          // Do not fail session on Web Speech error — MediaRecorder + server Gemini analysis handles it!
        },
        onEnd: () => {
          if (this.phase === "processing") {
            void this.settle();
          }
        },
      }, lang);
    }
  }

  setContext(ctx: SessionContext): void {
    this.context = { ...this.context, ...ctx };
  }

  private clearRecordedUrl(): void {
    if (this.recordedAudioUrl && typeof URL !== "undefined") {
      try {
        URL.revokeObjectURL(this.recordedAudioUrl);
      } catch {
        /* ignore */
      }
      this.recordedAudioUrl = undefined;
    }
  }

  subscribe(fn: (s: SessionSnapshot) => void): () => void {
    this.listeners.add(fn);
    fn(this.snapshot());
    return () => this.listeners.delete(fn);
  }

  private snapshot(): SessionSnapshot {
    const live = this.matcher.align(tokenize(this.transcript + " " + this.interim));
    const resolved = live.matched + live.uncertain;
    return {
      phase: this.phase,
      error: this.error,
      states: live.states,
      total: this.matcher.total,
      matched: live.matched,
      uncertain: live.uncertain,
      resolved,
      missed: 0,
      complete: this.matcher.total > 0 && live.pointer >= this.matcher.total,
      interim: this.interim,
      transcript: this.transcript.trim(),
      elapsedMs: this.phase === "listening" ? Date.now() - this.startedAt : this.elapsed,
      attempt: this.attempt,
      recordedAudioUrl: this.recordedAudioUrl,
      ...this.lastAnalysis,
    };
  }

  private emit(): void {
    const snap = this.snapshot();
    this.listeners.forEach((l) => l(snap));
  }

  private recompute(): void {
    this.emit();
    const snap = this.snapshot();
    if (snap.complete && this.phase === "listening" && !this.completeTimer) {
      this.completeTimer = window.setTimeout(() => {
        this.completeTimer = null;
        if (this.phase === "listening") this.stop();
      }, 900);
    }
  }

  /** Begin: request mic permission → acquire (MediaRecorder + analyser) → start live STT if supported. */
  async start(): Promise<void> {
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      this.fail({ kind: "no-mic" });
      return;
    }
    this.clearRecordedUrl();
    this.error = null;
    this.saved = false;
    this.endGuard = false;
    this.transcript = "";
    this.interim = "";
    this.lastAnalysis = {};
    this.attempt += 1;
    this.elapsed = 0;
    this.phase = "permission";
    this.emit();
    try {
      await this.mic.acquire({ sensitivity: this.context.micSensitivity });
    } catch (e) {
      const name = (e as Error)?.name;
      this.fail({ kind: name === "NotAllowedError" || name === "SecurityError" ? "mic-denied" : name === "NotFoundError" ? "no-mic" : "interrupted" });
      return;
    }
    this.phase = "listening";
    this.startedAt = Date.now();
    this.tickTimer = window.setInterval(() => this.emit(), 400);
    this.emit();
    this.recognizer?.start();
  }

  /** Stop listening → upload audio to backend AI analysis + voice response. */
  stop(): void {
    if (this.phase !== "listening" && this.phase !== "permission") return;
    if (this.completeTimer) {
      clearTimeout(this.completeTimer);
      this.completeTimer = null;
    }
    this.phase = "processing";
    this.emit();
    if (this.recognizer) {
      this.recognizer.stop();
      // Safety net in case BrowserArabicRecognizer.onEnd does not fire promptly
      setTimeout(() => {
        if (!this.endGuard && this.phase === "processing") {
          void this.settle();
        }
      }, 1000);
    } else {
      void this.settle();
    }
  }

  private async settle(): Promise<void> {
    if (this.endGuard || (this.phase !== "processing" && this.phase !== "listening")) return;
    this.endGuard = true;
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    this.elapsed = Date.now() - this.startedAt;

    const peakLevel = this.mic.getPeakLevel();
    const threshold = this.context.noiseThreshold ?? 0.08;
    const recorded = await this.mic.stopRecording();
    this.mic.release();

    if (recorded?.blobUrl) {
      this.recordedAudioUrl = recorded.blobUrl;
    }

    const browserTranscript = (this.transcript + " " + this.interim).trim();
    if (!browserTranscript && peakLevel < threshold * 0.45 && !recorded?.base64) {
      this.fail({ kind: "no-speech", detail: "Signal remained below calibrated voice threshold." });
      return;
    }
    if (!recorded?.base64 && !browserTranscript) {
      this.fail({ kind: "no-speech", detail: "No speech or audio frames were captured." });
      return;
    }

    let finalStates: WordState[] | null = null;
    let finalMatched = 0;
    let finalUncertain = 0;
    let finalMissed = 0;
    let serverError: string | null = null;

    try {
      const res = await fetch("/api/recitation/analyze", {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...getAuthHeaders(),
        },
        body: JSON.stringify({
          audioBase64: recorded?.base64,
          mimeType: recorded?.mimeType,
          expectedArabic: this.verifiedWords.join(" "),
          expectedTransliteration: this.context.expectedTransliteration,
          surah: this.context.surah ?? 1,
          ayah: this.context.ayah ?? 1,
          mode: this.context.mode ?? "practice",
          lang: this.context.lang ?? currentLang(),
          browserTranscript,
          durationMs: this.elapsed,
        }),
      });
      if (res.ok) {
        const json = (await res.json()) as {
          ok?: boolean;
          result?: {
            entryId?: string;
            ts?: number;
            transcript: string;
            score: number;
            accuracyScore: number;
            pronunciationScore: number;
            fluencyScore: number;
            tajweedScore?: number;
            analysis: string;
            strengths: string[];
            improvements: string[];
            tajweedObservations?: TajweedObservation[];
            pacing?: RecitationPacing;
            voiceResponseText: string;
            voiceAudioBase64?: string;
            voiceAudioMimeType?: string;
            wordFeedback: WordFeedbackDetail[];
            deltaFromLast?: number | null;
            bestScore?: number;
            attemptNumber?: number;
          };
        };
        if (json.ok && json.result) {
          const r = json.result;
          if (r.transcript) this.transcript = r.transcript;
          finalStates = this.verifiedWords.map((_, idx) => {
            const wf = r.wordFeedback.find((w) => w.index === idx);
            return wf?.status ?? "missed";
          });
          finalMatched = finalStates.filter((s) => s === "matched").length;
          finalUncertain = finalStates.filter((s) => s === "uncertain").length;
          finalMissed = finalStates.filter((s) => s === "missed").length;
          this.lastAnalysis = {
            score: r.score,
            accuracyScore: r.accuracyScore,
            pronunciationScore: r.pronunciationScore,
            fluencyScore: r.fluencyScore,
            tajweedScore: r.tajweedScore,
            analysis: r.analysis,
            strengths: r.strengths,
            improvements: r.improvements,
            tajweedObservations: r.tajweedObservations,
            pacing: r.pacing,
            wordFeedback: r.wordFeedback,
            voiceResponseText: r.voiceResponseText,
            voiceAudioBase64: r.voiceAudioBase64,
            voiceAudioMimeType: r.voiceAudioMimeType,
            deltaFromLast: r.deltaFromLast,
            bestScore: r.bestScore,
            attemptNumber: r.attemptNumber,
          };
          if (isCloudSyncActive()) {
            void saveFirestoreRecitationEntry({
              id: r.entryId || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
              ts: r.ts || Date.now(),
              surah: this.context.surah ?? 1,
              ayah: this.context.ayah ?? 1,
              mode: this.context.mode ?? "practice",
              durationMs: this.elapsed,
              score: r.score,
              accuracyScore: r.accuracyScore,
              pronunciationScore: r.pronunciationScore,
              fluencyScore: r.fluencyScore,
              tajweedScore: r.tajweedScore ?? r.pronunciationScore,
              transcript: r.transcript || "",
              analysis: r.analysis || "",
              strengths: r.strengths || [],
              improvements: r.improvements || [],
              tajweedObservations: r.tajweedObservations || [],
              pacing: r.pacing || { wordsPerMinute: 0, label: "steady", tip: "" },
              voiceResponseText: r.voiceResponseText || "",
              wordFeedback: r.wordFeedback || [],
            }).catch((err) => {
              console.error(err);
            });
          }
        } else {
          serverError = "Recitation analysis returned an empty response.";
        }
      } else {
        const errBody = (await res.json().catch(() => ({}))) as { error?: string };
        serverError = errBody.error || `Analysis failed (${res.status})`;
      }
    } catch {
      serverError = "Network error during recitation analysis.";
    }

    if (!finalStates) {
      this.fail({ kind: "network", detail: serverError || "Backend recitation analysis could not complete." });
      return;
    }

    this.phase = "done";
    const snap: SessionSnapshot = {
      ...this.snapshot(),
      phase: "done",
      states: finalStates,
      matched: finalMatched,
      uncertain: finalUncertain,
      resolved: finalMatched + finalUncertain,
      missed: finalMissed,
      complete: finalMissed === 0 && finalMatched + finalUncertain > 0,
      elapsedMs: this.elapsed,
      recordedAudioUrl: this.recordedAudioUrl,
      ...this.lastAnalysis,
    };
    this.listeners.forEach((l) => l(snap));
    if (!this.saved) {
      this.saved = true;
      this.onSaved?.({
        states: finalStates,
        pointer: this.verifiedWords.length,
        matched: finalMatched,
        uncertain: finalUncertain,
        missed: finalMissed,
        transcript: this.transcript.trim(),
        elapsedMs: this.elapsed,
        attempt: this.attempt,
      });
    }
  }

  private fail(err: SessionError): void {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
    if (this.completeTimer) {
      clearTimeout(this.completeTimer);
      this.completeTimer = null;
    }
    this.recognizer?.abort();
    this.mic.release();
    this.error = err;
    this.phase = "idle";
    this.emit();
  }

  /** Reset for another attempt (mic released; user starts again). */
  retry(): void {
    this.clearRecordedUrl();
    this.transcript = "";
    this.interim = "";
    this.error = null;
    this.elapsed = 0;
    this.endGuard = false;
    this.saved = false;
    this.lastAnalysis = {};
    this.phase = "idle";
    this.emit();
  }

  dispose(): void {
    this.clearRecordedUrl();
    this.recognizer?.abort();
    this.mic.release();
    if (this.tickTimer) clearInterval(this.tickTimer);
    if (this.completeTimer) clearTimeout(this.completeTimer);
    this.listeners.clear();
  }
}

/* ---------------- voice response playback helpers ---------------- */

let activeVoiceAudio: HTMLAudioElement | null = null;

export function stopVoiceResponse(): void {
  if (activeVoiceAudio) {
    activeVoiceAudio.pause();
    activeVoiceAudio.src = "";
    activeVoiceAudio = null;
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }
}

export async function playVoiceAudioBase64(
  base64: string,
  mimeType = "audio/wav",
  onEnded?: () => void
): Promise<void> {
  stopVoiceResponse();
  const audio = new Audio(`data:${mimeType};base64,${base64}`);
  activeVoiceAudio = audio;
  audio.onended = () => {
    if (activeVoiceAudio === audio) activeVoiceAudio = null;
    onEnded?.();
  };
  await audio.play();
}

export async function speakWithBackendTts(text: string, style?: string): Promise<boolean> {
  try {
    const res = await fetch("/api/voice/tts", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ text, style }),
    });
    if (res.ok) {
      const json = (await res.json()) as { ok?: boolean; audioBase64?: string; mimeType?: string };
      if (json.ok && json.audioBase64) {
        await playVoiceAudioBase64(json.audioBase64, json.mimeType || "audio/wav");
        return true;
      }
    }
  } catch {
    /* fall through to Web SpeechSynthesis */
  }
  if (typeof window !== "undefined" && "speechSynthesis" in window) {
    try {
      const hasArabic = /[\u0600-\u06FF]/.test(text);
      const u = new SpeechSynthesisUtterance(text);
      const lang = currentLang();
      u.lang = hasArabic ? "ar-SA" : lang === "rw" ? "rw-RW" : lang === "ar" ? "ar-SA" : "en-US";
      u.rate = hasArabic ? 0.85 : 1;
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(u);
      return true;
    } catch {
      /* synthesis unavailable */
    }
  }
  return false;
}

export async function fetchRecitationHistory(
  surah: number,
  ayah: number
): Promise<{ summary: RecitationHistorySummary; entries: RecitationHistoryItem[] } | null> {
  let serverEntries: RecitationHistoryItem[] = [];
  let serverSummary: RecitationHistorySummary | null = null;
  try {
    const res = await fetch(`/api/recitation/history?surah=${surah}&ayah=${ayah}`, {
      method: "GET",
      credentials: "include",
      headers: getAuthHeaders(),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        ok?: boolean;
        summary?: RecitationHistorySummary;
        entries?: RecitationHistoryItem[];
      };
      if (json.ok && json.summary && Array.isArray(json.entries)) {
        serverEntries = json.entries;
        serverSummary = json.summary;
      }
    }
  } catch {
    /* ignore */
  }

  let cloudEntries: RecitationHistoryItem[] = [];
  if (isCloudSyncActive()) {
    try {
      cloudEntries = await loadFirestoreRecitationHistory({ surah, ayah });
    } catch {
      cloudEntries = [];
    }
  }

  if (cloudEntries.length === 0) {
    return serverSummary ? { summary: serverSummary, entries: serverEntries } : null;
  }

  const byId = new Map<string, RecitationHistoryItem>();
  for (const e of [...cloudEntries, ...serverEntries]) {
    if (e?.id && !byId.has(e.id)) byId.set(e.id, e);
  }
  const merged = Array.from(byId.values()).sort((a, b) => b.ts - a.ts);
  const count = merged.length;
  const bestScore = count ? Math.max(...merged.map((e) => e.score)) : 0;
  const averageScore = count ? Math.round(merged.reduce((s, e) => s + e.score, 0) / count) : 0;
  const latest = merged[0] ?? null;
  const previous = merged[1] ?? null;
  const latestDelta = latest && previous ? latest.score - previous.score : null;

  return {
    summary: {
      count,
      bestScore,
      averageScore,
      latestScore: latest?.score ?? null,
      latestDelta,
    },
    entries: merged.slice(0, 15),
  };
}

export async function prepareWordCues(params: {
  expectedArabic: string;
  expectedTransliteration?: string;
  lang?: "en" | "rw" | "ar";
}): Promise<PreparedWordCue[]> {
  try {
    const res = await fetch("/api/recitation/prepare", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ ...params, lang: params.lang ?? currentLang() }),
    });
    if (!res.ok) return [];
    const json = (await res.json()) as { ok?: boolean; words?: PreparedWordCue[] };
    return json.ok && Array.isArray(json.words) ? json.words : [];
  } catch {
    return [];
  }
}

export async function askRecitationCoach(params: {
  question: string;
  surah: number;
  ayah: number;
  expectedArabic: string;
  expectedTransliteration?: string;
  lastScore?: number;
  lastAnalysis?: string;
  missedWords?: string[];
  lang?: "en" | "rw" | "ar";
}): Promise<{ ok: boolean; answer?: string; practiceDrillTip?: string; audioBase64?: string; mimeType?: string; error?: string }> {
  try {
    const res = await fetch("/api/recitation/coach", {
      method: "POST",
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...getAuthHeaders(),
      },
      body: JSON.stringify({ ...params, lang: params.lang ?? currentLang() }),
    });
    const json = (await res.json()) as {
      ok?: boolean;
      error?: string;
      coach?: { answer: string; practiceDrillTip: string; audioBase64?: string; mimeType?: string };
    };
    if (!res.ok || !json.ok || !json.coach) {
      return { ok: false, error: json.error || "Could not get coach response." };
    }
    return {
      ok: true,
      answer: json.coach.answer,
      practiceDrillTip: json.coach.practiceDrillTip,
      audioBase64: json.coach.audioBase64,
      mimeType: json.coach.mimeType,
    };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}
