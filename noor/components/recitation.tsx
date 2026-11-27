"use client";
import { useEffect, useRef, useState, type FormEvent, type MutableRefObject } from "react";
import { motion } from "motion/react";
import {
  RecitationSession,
  askRecitationCoach,
  fetchRecitationHistory,
  playVoiceAudioBase64,
  prepareWordCues,
  speakWithBackendTts,
  speechRecognitionSupported,
  stopVoiceResponse,
  type PreparedWordCue,
  type RecitationHistoryItem,
  type RecitationHistorySummary,
  type RecitationPacing,
  type SessionContext,
  type SessionSnapshot,
  type TajweedObservation,
  type WordFeedbackDetail,
  type WordState,
} from "../lib/speech";
import { currentLang, t, useApp } from "../lib/core";
import { Btn, Icon, Modal, Pill, timeAgo } from "./ui";

/* ---------------- session hook ---------------- */

export function useRecitation(words: string[], onDone?: (s: SessionSnapshot) => void, context?: SessionContext) {
  const key = words.filter(Boolean).join(" ");
  const [snap, setSnap] = useState<SessionSnapshot | null>(null);
  const [levelBox] = useState<{ current: number }>(() => ({ current: 0 }));
  const onDoneRef = useRef(onDone);
  const contextRef = useRef(context);
  const sessionRef = useRef<RecitationSession | null>(null);
  const doneForAttempt = useRef(-1);

  useEffect(() => {
    onDoneRef.current = onDone;
  });

  useEffect(() => {
    contextRef.current = context;
    if (context && sessionRef.current) {
      sessionRef.current.setContext(context);
    }
  }, [context]);

  useEffect(() => {
    const session = new RecitationSession(key.split(" ").filter(Boolean), "ar-SA", contextRef.current);
    session.key = key;
    session.mic.level = levelBox;
    sessionRef.current = session;
    doneForAttempt.current = -1;

    const unsub = session.subscribe((s) => {
      setSnap(s);
      if (s.phase === "done" && doneForAttempt.current !== s.attempt) {
        doneForAttempt.current = s.attempt;
        onDoneRef.current?.(s);
      }
    });
    return () => {
      unsub();
      session.dispose();
      if (sessionRef.current === session) sessionRef.current = null;
    };
  }, [key, levelBox]);

  return {
    snap,
    levelRef: levelBox,
    start: () => sessionRef.current?.start(),
    stop: () => sessionRef.current?.stop(),
    retry: () => sessionRef.current?.retry(),
  };
}

/* ---------------- audio visualizer (ALWAYS animated across idle, listening, processing, speaking) ---------------- */

export function AudioVisualizer({
  level,
  active,
  mode,
  threshold,
  className = "h-16",
}: {
  level: MutableRefObject<number>;
  active: boolean;
  mode?: "idle" | "listening" | "processing" | "speaking";
  threshold?: number;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const activeRef = useRef(active);
  const modeRef = useRef<"idle" | "listening" | "processing" | "speaking">(mode ?? (active ? "listening" : "idle"));
  const thresholdRef = useRef(threshold ?? 0.08);
  useEffect(() => {
    activeRef.current = active;
    modeRef.current = mode ?? (active ? "listening" : "idle");
  }, [active, mode]);
  useEffect(() => {
    thresholdRef.current = threshold ?? 0.08;
  }, [threshold]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const BARS = 56;
    const hist = new Array<number>(BARS).fill(0.06);
    let raf = 0;
    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);
    const draw = (now: number) => {
      const m = modeRef.current;
      const tSec = now * 0.001;
      const gate = thresholdRef.current;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);
      const bw = w / BARS;
      const isDark = document.documentElement.classList.contains("dark");

      if (m === "listening" || activeRef.current) {
        hist.shift();
        hist.push(level.current);
      }

      for (let i = 0; i < BARS; i++) {
        let v = hist[i];
        if (m === "processing") {
          const wave = (Math.sin(tSec * 5.2 - i * 0.24) + 1) * 0.5;
          const pulse = (Math.cos(tSec * 2.4 + i * 0.12) + 1) * 0.5;
          v = 0.16 + wave * 0.52 * (0.6 + 0.4 * pulse);
        } else if (m === "speaking") {
          const voiceWave =
            Math.abs(Math.sin(tSec * 7.5 + i * 0.31)) * 0.46 +
            Math.abs(Math.cos(tSec * 4.3 - i * 0.19)) * 0.34;
          v = Math.min(0.95, 0.12 + voiceWave);
        } else if (m === "idle" && !activeRef.current) {
          v = 0.06 + (Math.sin(tSec * 2.1 + i * 0.22) + 1) * 0.045;
        }

        const bh = Math.max(4 * dpr, v * h * 0.92);
        const x = i * bw + bw * 0.18;
        const y = (h - bh) / 2;

        if (m === "processing") {
          ctx.fillStyle = v > 0.45 ? (isDark ? "#c4b5fd" : "var(--color-lav-deep)") : isDark ? "#f4d35e" : "var(--color-forest)";
        } else if (m === "speaking") {
          ctx.fillStyle = v > 0.48 ? (isDark ? "#f4d35e" : "var(--color-burg)") : isDark ? "#86d9b3" : "var(--color-forest)";
        } else if (m === "idle") {
          ctx.fillStyle = isDark ? "rgba(134,217,179,0.42)" : "rgba(26,58,48,0.28)";
        } else {
          ctx.fillStyle =
            v > 0.42
              ? isDark
                ? "#f291a4"
                : "var(--color-burg)"
              : v >= gate
                ? isDark
                  ? "#86d9b3"
                  : "var(--color-forest)"
                : isDark
                  ? "rgba(244,239,230,0.28)"
                  : "rgba(16,27,21,0.25)";
        }

        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, bw * 0.64, bh, 3 * dpr);
        else ctx.rect(x, y, bw * 0.64, bh);
        ctx.fill();
      }
      raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [level]);

  return <canvas ref={canvasRef} className={`w-full ${className}`} aria-hidden="true" />;
}

/* ---------------- word track ---------------- */

const CHIP: Record<WordState, string> = {
  locked: "border-dashed border-ink/25 bg-cream/70 text-ink/55",
  current: "word-current border-ink",
  matched: "word-ok border-ink",
  uncertain: "bg-sun border-2 border-dashed border-burg",
  missed: "word-review border-ink",
};

export function WordTrack({
  words,
  states,
  hidden = false,
  revealMistakes = false,
  selectedIndex = null,
  scanIndex = null,
  staggerReveal = false,
  confidences,
  onSelectWord,
  size = "text-2xl sm:text-3xl",
}: {
  words: string[];
  states: WordState[];
  hidden?: boolean;
  revealMistakes?: boolean;
  selectedIndex?: number | null;
  scanIndex?: number | null;
  staggerReveal?: boolean;
  confidences?: (number | undefined)[];
  onSelectWord?: (index: number) => void;
  size?: string;
}) {
  return (
    <p dir="rtl" lang="ar" className={`font-quran text-right leading-[2.6] ${size}`}>
      {words.map((w, i) => {
        const st = states[i] ?? "locked";
        const mask = hidden && !(revealMistakes && (st === "missed" || st === "uncertain"));
        if (mask)
          return (
            <span key={i} className="inline-block mx-1 align-middle">
              <span className="inline-block h-[0.85em] w-[3.4ch] bg-ink/8 rounded-xl border-2 border-dashed border-ink/25" />
            </span>
          );
        const isSelected = selectedIndex === i;
        const isScanning = scanIndex === i;
        const effectiveState: WordState = isScanning ? "current" : st;
        const cls = `word-chip inline-flex items-center gap-1 px-2.5 mx-0.5 my-0.5 rounded-xl border-2 ${CHIP[effectiveState]} ${
          isSelected ? "ring-2 ring-ink ring-offset-2 -translate-y-1 shadow-hard-sm" : ""
        } ${isScanning ? "scale-105 animate-pulse" : ""} ${onSelectWord ? "cursor-pointer hover:-translate-y-0.5" : ""}`;

        const conf = confidences?.[i];
        const inner = (
          <>
            <span>{w}</span>
            {st === "uncertain" && <span className="text-[0.45em] align-middle">؟</span>}
            {conf !== undefined && (
              <span
                dir="ltr"
                className="text-[10px] font-body font-bold px-1.5 py-0.5 rounded-full bg-paper/80 border border-ink/20 leading-none"
              >
                {conf}%
              </span>
            )}
          </>
        );

        if (onSelectWord) {
          return (
            <motion.button
              key={i}
              type="button"
              initial={staggerReveal ? { opacity: 0, y: 8, scale: 0.94 } : false}
              animate={{ opacity: 1, y: isSelected || isScanning ? -2 : 0, scale: isScanning ? 1.04 : 1 }}
              transition={{ duration: 0.28, delay: staggerReveal ? Math.min(i * 0.045, 0.5) : 0 }}
              onClick={() => onSelectWord(i)}
              className={cls}
            >
              {inner}
            </motion.button>
          );
        }
        return (
          <motion.span
            key={i}
            initial={staggerReveal ? { opacity: 0, y: 8, scale: 0.94 } : false}
            animate={{ opacity: 1, y: isScanning ? -2 : 0, scale: isScanning ? 1.04 : 1 }}
            transition={{ duration: 0.28, delay: staggerReveal ? Math.min(i * 0.045, 0.5) : 0 }}
            className={cls}
          >
            {inner}
          </motion.span>
        );
      })}
    </p>
  );
}

export function WordTrackLegend() {
  useApp();
  const items: [string, string, string][] = [
    ["matched", t("practice.recogRecognized"), "bg-sun border-ink"],
    ["current", t("practice.recogYourTurn"), "bg-lav border-ink"],
    ["uncertain", t("practice.recogCheckWord"), "bg-sun border-dashed border-burg"],
    ["missed", t("practice.recogMissed"), "bg-blush border-ink"],
  ];
  return (
    <div className="flex flex-wrap gap-x-5 gap-y-1.5 text-xs font-bold uppercase tracking-wider text-ink/60">
      {items.map(([k, label, cls]) => (
        <span key={k} className="inline-flex items-center gap-1.5">
          <span className={`w-3.5 h-3.5 rounded border-2 ${cls}`} /> {label}
        </span>
      ))}
    </div>
  );
}

/* ---------------- mic status pill ---------------- */

export function MicStatus({ phase, error }: { phase: string; error: string | null }) {
  useApp();
  if (error)
    return (
      <Pill className="bg-blush">
        <Icon name="x" className="w-3.5 h-3.5" /> {error}
      </Pill>
    );
  switch (phase) {
    case "permission":
      return (
        <Pill className="bg-sun">
          <Icon name="mic" className="w-3.5 h-3.5" /> {t("practice.allowMic")}
        </Pill>
      );
    case "listening":
      return (
        <Pill className="bg-blush">
          <Icon name="mic" className="w-3.5 h-3.5 text-burg" /> {t("practice.recording")}
        </Pill>
      );
    case "processing":
      return (
        <Pill className="bg-lav">
          <Icon name="clock" className="w-3.5 h-3.5 animate-spin" /> {t("practice.analyzing")}
        </Pill>
      );
    case "done":
      return (
        <Pill className="bg-sun">
          <Icon name="check" className="w-3.5 h-3.5" /> {t("practice.analysisComplete")}
        </Pill>
      );
    default:
      return (
        <Pill className="bg-cream">
          <Icon name="mic" className="w-3.5 h-3.5" /> {t("practice.ready")}
        </Pill>
      );
  }
}

/* ---------------- error card ---------------- */

const ERROR_COPY: Record<string, { title: string; body: string }> = {
  "mic-denied": {
    title: "Microphone access was denied",
    body: "Enable microphone permission for this site in your browser settings (the lock icon in the address bar), then try again.",
  },
  "no-mic": {
    title: "No microphone found",
    body: "Connect a microphone or check your device's input settings, then try again.",
  },
  unsupported: {
    title: "Microphone recording isn't available in this browser",
    body: "Try a modern browser with microphone permission — or use the honest self-check mode below.",
  },
  "no-speech": {
    title: "Audio stayed below your calibrated threshold",
    body: "Speak a little closer to your microphone, or lower the sensitivity threshold in Voice Calibration settings.",
  },
  network: {
    title: "Recitation analysis is temporarily unavailable",
    body: "Analysis needs a connection right now. Check your network and try again.",
  },
  interrupted: {
    title: "Recitation recognition stopped unexpectedly",
    body: "That can happen when the tab loses focus. Give it another try.",
  },
};

export function ErrorCard({
  kind,
  detail,
  onRetry,
  onSelfCheck,
}: {
  kind: string;
  detail?: string;
  onRetry: () => void;
  onSelfCheck?: () => void;
}) {
  useApp();
  const copy = ERROR_COPY[kind] ?? ERROR_COPY.interrupted;
  return (
    <div className="card-pop bg-paper rounded-[1.6rem] p-7">
      <div className="flex items-start gap-4">
        <span className="w-11 h-11 shrink-0 rounded-2xl bg-blush border-2 border-ink grid place-items-center">
          <Icon name="mic" className="w-5 h-5" />
        </span>
        <div>
          <h3 className="font-display text-2xl uppercase">{copy.title}</h3>
          <p className="text-sm text-ink/65 mt-2 leading-relaxed">{detail || copy.body}</p>
        </div>
      </div>
      <div className="flex flex-wrap gap-3 mt-5">
        <Btn variant="ink" onClick={onRetry}>
          <Icon name="refresh" className="w-4 h-4" /> {t("action.tryAgain")}
        </Btn>
        <a href="#/app/settings">
          <Btn variant="sun">
            <Icon name="gear" className="w-4 h-4" /> {t("calib.title")}
          </Btn>
        </a>
        {onSelfCheck && (
          <Btn variant="cream" onClick={onSelfCheck}>
            <Icon name="check" className="w-4 h-4" /> {t("practice.selfCheck")}
          </Btn>
        )}
      </div>
    </div>
  );
}

/* ---------------- word drill (difficult word practice) ---------------- */

export function WordDrill({
  word,
  onClose,
  onResult,
  playAyah,
  context,
}: {
  word: string;
  onClose: (ok: boolean) => void;
  onResult: (ok: boolean) => void;
  playAyah?: () => void;
  context?: SessionContext;
}) {
  const { snap, start, stop, retry, levelRef } = useRecitation([word], undefined, { ...context, mode: "word" });
  const doneFor = useRef(-1);
  const [speaking, setSpeaking] = useState(false);
  const ok = !!snap && snap.phase === "done" && (snap.matched + snap.uncertain === 1 || (snap.score ?? 0) >= 70);

  useEffect(() => {
    if (snap?.phase === "done" && doneFor.current !== snap.attempt) {
      doneFor.current = snap.attempt;
      onResult(snap.matched + snap.uncertain === 1 || (snap.score ?? 0) >= 70);
      if (snap.voiceAudioBase64) {
        playVoiceAudioBase64(snap.voiceAudioBase64, snap.voiceAudioMimeType).catch(() => {});
      }
    }
  }, [snap, onResult]);

  useEffect(() => () => stopVoiceResponse(), []);

  const hear = async () => {
    setSpeaking(true);
    const played = await speakWithBackendTts(word, "Speak clearly and gently in Modern Standard Arabic:");
    setSpeaking(false);
    if (played) return;
    try {
      const u = new SpeechSynthesisUtterance(word);
      u.lang = "ar-SA";
      u.rate = 0.85;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch {
      /* synthesis unavailable */
    }
  };

  useApp();
  const drillMode =
    snap?.phase === "listening"
      ? "listening"
      : snap?.phase === "processing"
        ? "processing"
        : speaking
          ? "speaking"
          : "idle";

  return (
    <Modal open onClose={() => onClose(ok)} title={t("practice.practiceWordTitle")}>
      <div className="text-center">
        <p dir="rtl" lang="ar" className="font-quran text-5xl py-4">
          {word}
        </p>

        <div className="border-2 border-ink rounded-2xl bg-cream px-4 py-2.5 mb-4">
          <AudioVisualizer
            level={levelRef}
            threshold={context?.noiseThreshold}
            active={snap?.phase === "listening"}
            mode={drillMode}
            className="h-10"
          />
          {snap?.phase === "listening" && (
            <p className="text-[11px] font-bold uppercase tracking-widest text-burg text-center mt-1">{t("practice.speakingWord")}</p>
          )}
          {snap?.phase === "processing" && (
            <p className="text-[11px] font-bold uppercase tracking-widest text-lav-deep text-center mt-1">{t("practice.checkingWord")}</p>
          )}
        </div>

        {snap?.error && (
          <div className="border-2 border-ink rounded-2xl bg-blush/60 px-4 py-3 text-left text-xs mb-3">
            <p className="font-bold uppercase tracking-wider text-burg">
              {(ERROR_COPY[snap.error.kind] ?? ERROR_COPY.interrupted).title}
            </p>
            <p className="text-ink/75 mt-1">{snap.error.detail || (ERROR_COPY[snap.error.kind] ?? ERROR_COPY.interrupted).body}</p>
          </div>
        )}

        {snap?.phase === "done" && (
          <div className="space-y-2">
            <p className={`inline-flex items-center gap-2 border-2 border-ink rounded-full px-5 py-2 font-bold uppercase tracking-widest text-sm ${ok ? "bg-sun" : "bg-blush"}`}>
              <Icon name={ok ? "check" : "x"} className="w-4 h-4" />
              {ok ? t("practice.wordRecognized") : t("practice.wordRetry")}
              {snap.score !== undefined ? ` · ${snap.score}/100` : ""}
            </p>
            {snap.wordFeedback?.[0]?.tajweedRule && (
              <p className="text-[11px] font-bold uppercase tracking-wider text-forest-soft">
                {snap.wordFeedback[0].tajweedRule}
              </p>
            )}
            {snap.voiceResponseText && <p className="text-xs text-ink/75 max-w-sm mx-auto leading-relaxed">{snap.voiceResponseText}</p>}
            {snap.wordFeedback?.[0]?.note && snap.wordFeedback[0].note !== snap.voiceResponseText && (
              <p className="text-xs text-ink/60 max-w-sm mx-auto">{snap.wordFeedback[0].note}</p>
            )}
          </div>
        )}
      </div>
      <div className="flex flex-wrap justify-center gap-2.5 mt-6">
        <Btn variant="cream" onClick={hear} disabled={speaking}>
          <Icon name="headphones" className="w-4 h-4" /> {speaking ? "…" : t("practice.hearWord")}
        </Btn>
        {playAyah && (
          <Btn variant="cream" onClick={playAyah}>
            <Icon name="play" className="w-4 h-4" /> {t("practice.inAyah")}
          </Btn>
        )}
        {snap?.phase === "listening" ? (
          <Btn variant="burg" onClick={stop}>
            <Icon name="pause" className="w-4 h-4" /> {t("action.pause")}
          </Btn>
        ) : (
          <Btn
            variant="ink"
            disabled={snap?.phase === "processing"}
            onClick={() => {
              retry();
              start();
            }}
          >
            <Icon name="mic" className="w-4 h-4" /> {snap?.phase === "done" ? t("practice.reciteAgain") : t("practice.reciteIt")}
          </Btn>
        )}
      </div>
      <div className="flex justify-center mt-5">
        <Btn variant="ghost" onClick={() => onClose(ok)}>
          {ok ? t("practice.doneWord") : t("practice.close")}
        </Btn>
      </div>
    </Modal>
  );
}

/* ---------------- main recitation practice flow ---------------- */

export interface AttemptResult {
  states: WordState[];
  matched: number;
  uncertain: number;
  missed: number;
  total: number;
  elapsedMs: number;
  selfAssessed?: boolean;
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
  transcript?: string;
  deltaFromLast?: number | null;
  bestScore?: number;
  attemptNumber?: number;
}

export interface RecitationPracticeProps {
  words: string[];
  hidden?: boolean;
  onSaved: (r: AttemptResult) => void;
  onNext: () => void;
  nextLabel?: string;
  playAyah?: () => void;
  onWordDrill?: (word: string, ok: boolean) => void;
  onHistoryRefresh?: (summary: RecitationHistorySummary, entries: RecitationHistoryItem[]) => void;
  context?: SessionContext;
}

export function RecitationPractice(props: RecitationPracticeProps) {
  const key = `${props.words.join(" ")}::${props.hidden ? "1" : "0"}`;
  return <RecitationPracticeInner key={key} {...props} />;
}

function RecitationPracticeInner({
  words,
  hidden = false,
  onSaved,
  onNext,
  nextLabel,
  playAyah,
  onWordDrill,
  onHistoryRefresh,
  context,
}: RecitationPracticeProps) {
  useApp();
  const effectiveNextLabel = nextLabel ?? t("action.continue");
  const [result, setResult] = useState<AttemptResult | null>(null);
  const [reveal, setReveal] = useState<"none" | "mistakes" | "full">("none");
  const [drillIdx, setDrillIdx] = useState<number | null>(null);
  const [selectedWordIdx, setSelectedWordIdx] = useState<number | null>(null);
  const [selfCheck, setSelfCheck] = useState(false);
  const [preview, setPreview] = useState(!hidden);
  const [voicePlaying, setVoicePlaying] = useState(false);
  const [myVoicePlaying, setMyVoicePlaying] = useState(false);
  const myAudioRef = useRef<HTMLAudioElement | null>(null);
  const [wordCues, setWordCues] = useState<PreparedWordCue[]>([]);
  const [prepSelectedIdx, setPrepSelectedIdx] = useState<number | null>(null);
  const [scanWordIdx, setScanWordIdx] = useState<number>(0);
  const [tourPlaying, setTourPlaying] = useState(false);

  // Interactive Coach Q&A state
  const [coachQuestion, setCoachQuestion] = useState("");
  const [coachBusy, setCoachBusy] = useState(false);
  const [coachReply, setCoachReply] = useState<{
    question: string;
    answer: string;
    practiceDrillTip: string;
    audioBase64?: string;
    mimeType?: string;
  } | null>(null);
  const [coachError, setCoachError] = useState("");
  const [historyEntries, setHistoryEntries] = useState<RecitationHistoryItem[]>([]);

  const canRecord = typeof navigator !== "undefined" && !!navigator.mediaDevices?.getUserMedia;
  const supported = canRecord || speechRecognitionSupported();

  useEffect(
    () => () => {
      stopVoiceResponse();
      if (myAudioRef.current) {
        myAudioRef.current.pause();
        myAudioRef.current = null;
      }
    },
    []
  );

  useEffect(() => {
    if (!words.length) return;
    prepareWordCues({
      expectedArabic: words.join(" "),
      expectedTransliteration: context?.expectedTransliteration,
      lang: context?.lang ?? currentLang(),
    }).then((cues) => {
      if (cues.length) setWordCues(cues);
    });
  }, [words, context?.expectedTransliteration, context?.lang]);

  useEffect(() => {
    if (!context?.surah || !context?.ayah) return;
    fetchRecitationHistory(context.surah, context.ayah).then((res) => {
      if (res) {
        setHistoryEntries(res.entries);
        onHistoryRefresh?.(res.summary, res.entries);
      }
    });
  }, [context?.surah, context?.ayah, onHistoryRefresh]);

  const playCoachVoice = async (res: AttemptResult) => {
    if (res.voiceAudioBase64) {
      setVoicePlaying(true);
      try {
        await playVoiceAudioBase64(res.voiceAudioBase64, res.voiceAudioMimeType || "audio/wav", () =>
          setVoicePlaying(false)
        );
      } catch {
        setVoicePlaying(false);
      }
      return;
    }
    if (res.voiceResponseText) {
      setVoicePlaying(true);
      const ok = await speakWithBackendTts(res.voiceResponseText);
      if (!ok) setVoicePlaying(false);
      else setTimeout(() => setVoicePlaying(false), 6000);
    }
  };

  const askCoach = async (qText: string) => {
    const clean = qText.trim();
    if (!clean || coachBusy) return;
    setCoachBusy(true);
    setCoachError("");
    const missedWords =
      result?.states
        .map((st, idx) => (st === "missed" || st === "uncertain" ? words[idx] : ""))
        .filter(Boolean) ?? [];
    const res = await askRecitationCoach({
      question: clean,
      surah: context?.surah ?? 1,
      ayah: context?.ayah ?? 1,
      expectedArabic: words.join(" "),
      expectedTransliteration: context?.expectedTransliteration,
      lastScore: result?.score,
      lastAnalysis: result?.analysis,
      missedWords,
    });
    setCoachBusy(false);
    if (!res.ok || !res.answer) {
      setCoachError(res.error || "Could not reach coach right now.");
      return;
    }
    setCoachQuestion("");
    setCoachReply({
      question: clean,
      answer: res.answer,
      practiceDrillTip: res.practiceDrillTip || "",
      audioBase64: res.audioBase64,
      mimeType: res.mimeType,
    });
    if (res.audioBase64) {
      playVoiceAudioBase64(res.audioBase64, res.mimeType || "audio/wav", () => setVoicePlaying(false))
        .then(() => setVoicePlaying(true))
        .catch(() => {});
    }
  };

  const handleDone = (s: SessionSnapshot) => {
    const r: AttemptResult = {
      states: s.states,
      matched: s.matched,
      uncertain: s.uncertain,
      missed: s.missed,
      total: s.total,
      elapsedMs: s.elapsedMs,
      recordedAudioUrl: s.recordedAudioUrl,
      score: s.score,
      accuracyScore: s.accuracyScore,
      pronunciationScore: s.pronunciationScore,
      fluencyScore: s.fluencyScore,
      tajweedScore: s.tajweedScore,
      analysis: s.analysis,
      strengths: s.strengths,
      improvements: s.improvements,
      tajweedObservations: s.tajweedObservations,
      pacing: s.pacing,
      wordFeedback: s.wordFeedback,
      voiceResponseText: s.voiceResponseText,
      voiceAudioBase64: s.voiceAudioBase64,
      voiceAudioMimeType: s.voiceAudioMimeType,
      transcript: s.transcript,
      deltaFromLast: s.deltaFromLast,
      bestScore: s.bestScore,
      attemptNumber: s.attemptNumber,
    };
    setResult(r);
    setCoachReply(null);
    const firstIssue = r.states.findIndex((st) => st === "missed" || st === "uncertain");
    setSelectedWordIdx(firstIssue >= 0 ? firstIssue : 0);
    onSaved(r);

    if (context?.surah && context?.ayah) {
      fetchRecitationHistory(context.surah, context.ayah).then((hist) => {
        if (hist) {
          setHistoryEntries(hist.entries);
          onHistoryRefresh?.(hist.summary, hist.entries);
        }
      });
    }

    if (r.voiceAudioBase64) {
      playVoiceAudioBase64(r.voiceAudioBase64, r.voiceAudioMimeType || "audio/wav", () =>
        setVoicePlaying(false)
      )
        .then(() => setVoicePlaying(true))
        .catch(() => setVoicePlaying(false));
    } else if (r.voiceResponseText && typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        const u = new SpeechSynthesisUtterance(r.voiceResponseText);
        u.lang = currentLang() === "rw" ? "rw-RW" : currentLang() === "ar" ? "ar-SA" : "en-US";
        u.onend = () => setVoicePlaying(false);
        u.onerror = () => setVoicePlaying(false);
        setVoicePlaying(true);
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(u);
      } catch {
        setVoicePlaying(false);
      }
    }
  };

  const { snap, start, stop, retry, levelRef } = useRecitation(words, handleDone, context);
  const phase = snap?.phase ?? "idle";
  const error = snap?.error ?? null;
  const recording = phase === "listening";
  const silent = !!result && result.matched === 0 && result.uncertain === 0 && !(result.score && result.score > 0) && !result.transcript;
  const hardWords = result ? result.states.map((st, i) => ({ st, i })).filter((x) => x.st === "uncertain" || x.st === "missed") : [];

  const activeScanIdx = phase === "processing" && words.length > 0 ? scanWordIdx % words.length : null;

  // Word-by-word animated scanner during backend processing
  useEffect(() => {
    if (phase !== "processing" || words.length === 0) return;
    const id = window.setInterval(() => {
      setScanWordIdx((prev) => (prev + 1) % words.length);
    }, 420);
    return () => window.clearInterval(id);
  }, [phase, words.length]);

  // Animated word-by-word breakdown tour in Result view
  useEffect(() => {
    if (!tourPlaying || !result || words.length === 0) return;
    let idx = 0;
    const id = window.setInterval(() => {
      idx += 1;
      if (idx >= words.length) {
        setTourPlaying(false);
        window.clearInterval(id);
        return;
      }
      setSelectedWordIdx(idx);
    }, 1450);
    return () => window.clearInterval(id);
  }, [tourPlaying, result, words.length]);

  const toggleMyRecording = () => {
    if (!result?.recordedAudioUrl) return;
    if (myVoicePlaying && myAudioRef.current) {
      myAudioRef.current.pause();
      setMyVoicePlaying(false);
      return;
    }
    stopVoiceResponse();
    setVoicePlaying(false);
    const el = new Audio(result.recordedAudioUrl);
    myAudioRef.current = el;
    el.onended = () => setMyVoicePlaying(false);
    el.onerror = () => setMyVoicePlaying(false);
    el.play()
      .then(() => setMyVoicePlaying(true))
      .catch(() => setMyVoicePlaying(false));
  };

  /* ---------- error ---------- */
  if (error) {
    return (
      <ErrorCard
        kind={error.kind}
        detail={error.detail}
        onRetry={() => retry()}
        onSelfCheck={() => setSelfCheck(true)}
      />
    );
  }

  /* ---------- honest self-check fallback ---------- */
  if (selfCheck) {
    return (
      <SelfCheck
        words={words}
        onCancel={() => setSelfCheck(false)}
        onSubmit={(states) => {
          const matched = states.filter((s) => s === "matched").length;
          const r: AttemptResult = { states, matched, uncertain: 0, missed: states.length - matched, total: states.length, elapsedMs: 0, selfAssessed: true };
          setResult(r);
          onSaved(r);
          setSelfCheck(false);
        }}
      />
    );
  }

  /* ---------- result ---------- */
  if (result) {
    const scoreVal = result.score ?? Math.round(((result.matched + result.uncertain * 0.5) / Math.max(1, result.total)) * 100);
    const activeWordDetail: WordFeedbackDetail | undefined =
      selectedWordIdx !== null
        ? result.wordFeedback?.find((w) => w.index === selectedWordIdx) ?? {
            index: selectedWordIdx,
            expected: words[selectedWordIdx],
            status: result.states[selectedWordIdx] === "matched" ? "matched" : result.states[selectedWordIdx] === "uncertain" ? "uncertain" : "missed",
          }
        : undefined;

    const metricBars = [
      { label: t("practice.accuracy"), val: result.accuracyScore },
      { label: t("practice.pronunciation"), val: result.pronunciationScore },
      { label: t("practice.fluency"), val: result.fluencyScore },
      { label: t("practice.tajweed"), val: result.tajweedScore },
    ].filter((m): m is { label: string; val: number } => m.val !== undefined);

    return (
      <div className="card-pop bg-paper rounded-[2rem] p-7 sm:p-9 space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MicStatus phase="done" error={null} />
          <div className="flex flex-wrap items-center gap-2">
            {result.attemptNumber && (
              <span className="text-xs font-bold uppercase tracking-wider border-2 border-ink rounded-full bg-cream px-3 py-1">
                {t("practice.attemptPrefix")} #{result.attemptNumber}
              </span>
            )}
            <span className="text-xs font-bold uppercase tracking-widest text-ink/50 flex items-center gap-1.5">
              <Icon name="check" className="w-3.5 h-3.5 text-forest-soft" /> {t("practice.savedHistory")}
            </span>
          </div>
        </div>

        {/* Always-alive compact waveform header bar */}
        <div className="border-2 border-ink/20 rounded-2xl bg-cream/80 px-4 py-2 flex flex-wrap items-center gap-4">
          <div className="flex-1 min-w-[140px]">
            <AudioVisualizer
              level={levelRef}
              threshold={context?.noiseThreshold}
              active={false}
              mode={voicePlaying || myVoicePlaying ? "speaking" : "idle"}
              className="h-8"
            />
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {result.recordedAudioUrl && (
              <button
                type="button"
                onClick={toggleMyRecording}
                className="inline-flex items-center gap-1.5 border-2 border-ink rounded-full bg-paper px-3 py-1 text-[11px] font-bold uppercase tracking-wider hover:bg-sun transition-colors cursor-pointer"
              >
                <Icon name={myVoicePlaying ? "pause" : "play"} className="w-3 h-3" />
                {myVoicePlaying ? t("practice.stopMyVoice") : t("practice.hearMyVoice")}
              </button>
            )}
            {words.length > 1 && !(hidden && reveal === "none") && (
              <button
                type="button"
                onClick={() => {
                  if (tourPlaying) {
                    setTourPlaying(false);
                  } else {
                    setSelectedWordIdx(0);
                    setTourPlaying(true);
                  }
                }}
                className={`inline-flex items-center gap-1.5 border-2 border-ink rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  tourPlaying ? "bg-burg text-cream" : "bg-paper hover:bg-lav"
                }`}
              >
                <Icon name={tourPlaying ? "pause" : "sparkle"} className="w-3 h-3" />
                {tourPlaying ? t("practice.stopWordTour") : t("practice.playWordTour")}
              </button>
            )}
          </div>
        </div>

        {silent ? (
          <div className="text-center py-8">
            <p className="font-display text-3xl uppercase">{t("practice.noRecitationTitle")}</p>
            <p className="text-sm text-ink/60 mt-3 max-w-md mx-auto">
              {t("practice.noRecitationSub")}
            </p>
          </div>
        ) : (
          <>
            {result.missed === 0 && result.matched > 0 && (
              <motion.div
                initial={{ opacity: 0, scale: 0.96 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.35 }}
                className="bg-sun border-2 border-ink rounded-2xl px-5 py-3 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="flex items-center gap-3">
                  <span className="w-9 h-9 rounded-full bg-ink text-sun grid place-items-center shrink-0">
                    <Icon name="star" className="w-5 h-5" />
                  </span>
                  <p className="font-display text-2xl uppercase">{t("practice.ayahComplete")}</p>
                </div>
                {result.bestScore !== undefined && scoreVal >= result.bestScore && (
                  <span className="text-xs font-bold uppercase tracking-widest border-2 border-ink rounded-full bg-paper px-3 py-1">
                    {t("practice.personalBest")}!
                  </span>
                )}
              </motion.div>
            )}

            {/* Top score + sub-scores */}
            <div className="grid md:grid-cols-[1fr_auto] gap-6 items-end">
              <div>
                <p className="font-display text-5xl sm:text-6xl uppercase leading-none">
                  {result.matched + result.uncertain} <span className="text-ink/40">/ {result.total}</span>
                </p>
                <p className="font-bold uppercase tracking-widest text-sm text-ink/55 mt-2">{t("practice.recognized")}</p>
                <div className="flex flex-wrap gap-2 mt-4">
                  <span className="inline-flex items-center gap-2 border-2 border-ink rounded-full bg-sun px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                    <Icon name="check" className="w-3.5 h-3.5" /> {result.matched} {t("practice.strong")}
                  </span>
                  {result.uncertain > 0 && (
                    <span className="inline-flex items-center gap-2 border-2 border-dashed border-burg rounded-full bg-sun/60 px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                      {result.uncertain} {t("practice.toCheck")}
                    </span>
                  )}
                  {result.missed > 0 && (
                    <span className="inline-flex items-center gap-2 border-2 border-ink rounded-full bg-blush px-3.5 py-1 text-xs font-bold uppercase tracking-wider">
                      {result.missed} {t("practice.missed")}
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1.5 border-2 border-ink/20 rounded-full px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-ink/60">
                    <Icon name="clock" className="w-3.5 h-3.5" /> {Math.max(1, Math.round(result.elapsedMs / 1000))}s
                    {result.selfAssessed ? ` · ${t("practice.selfAssessed")}` : ""}
                  </span>
                </div>
              </div>

              {!result.selfAssessed && (
                <motion.div
                  initial={{ scale: 0.9, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ duration: 0.35 }}
                  className="border-2 border-ink rounded-2xl bg-sun px-6 py-4 text-center shadow-hard-sm min-w-[160px]"
                >
                  <p className="font-display text-5xl leading-none">
                    {scoreVal}
                    <span className="text-lg text-ink/55">/100</span>
                  </p>
                  <p className="text-[10px] font-bold uppercase tracking-widest text-ink/65 mt-1">{t("practice.scoreLabel")}</p>
                  {result.deltaFromLast !== null && result.deltaFromLast !== undefined && (
                    <p className="mt-2 inline-block border border-ink rounded-full bg-paper px-2.5 py-0.5 text-[11px] font-bold">
                      {result.deltaFromLast > 0
                        ? `+${result.deltaFromLast} ${t("practice.vsLast")}`
                        : result.deltaFromLast < 0
                          ? `${result.deltaFromLast} ${t("practice.vsLast")}`
                          : t("practice.sameAsLast")}
                    </p>
                  )}
                </motion.div>
              )}
            </div>

            {/* 4-Pillar Score Breakdown + Pacing */}
            {metricBars.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {metricBars.map((m, idx) => (
                  <div key={m.label} className="border-2 border-ink/15 rounded-2xl bg-cream p-3.5">
                    <div className="flex items-baseline justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-ink/60">{m.label}</span>
                      <span className="font-display text-xl">{m.val}%</span>
                    </div>
                    <div className="h-2 bg-ink/10 rounded-full mt-2 overflow-hidden">
                      <motion.div
                        initial={{ width: "0%" }}
                        animate={{ width: `${m.val}%` }}
                        transition={{ duration: 0.65, delay: 0.08 * idx }}
                        className={`h-full rounded-full ${
                          m.val >= 85 ? "bg-forest" : m.val >= 65 ? "bg-sun-deep" : "bg-burg"
                        }`}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {result.pacing && (
              <div className="border-2 border-ink/15 rounded-2xl bg-cream/70 px-4 py-3 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span className="w-8 h-8 rounded-xl bg-paper border-2 border-ink grid place-items-center shrink-0">
                    <Icon name="clock" className="w-4 h-4 text-forest" />
                  </span>
                  <div>
                    <p className="text-xs font-bold uppercase tracking-wider">
                      {result.pacing.label}
                      {result.pacing.wordsPerMinute > 0 ? ` · ${result.pacing.wordsPerMinute} wpm` : ""}
                    </p>
                    <p className="text-xs text-ink/65 mt-0.5">{result.pacing.tip}</p>
                  </div>
                </div>
              </div>
            )}

            {/* Voice Coach Analysis Card */}
            {(result.analysis || result.voiceResponseText) && (
              <div className="border-2 border-ink rounded-2xl bg-lav/35 p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold uppercase tracking-widest text-lav-deep flex items-center gap-1.5">
                    <Icon name="sparkle" className="w-4 h-4" /> {t("practice.aiCoach")}
                  </span>
                  {(result.voiceAudioBase64 || result.voiceResponseText) && (
                    <button
                      onClick={() => {
                        if (voicePlaying) {
                          stopVoiceResponse();
                          setVoicePlaying(false);
                        } else {
                          void playCoachVoice(result);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 border-2 border-ink rounded-full bg-paper px-3.5 py-1 text-xs font-bold uppercase tracking-wider hover:bg-sun transition-colors cursor-pointer"
                    >
                      <Icon name={voicePlaying ? "pause" : "headphones"} className="w-3.5 h-3.5" />
                      {voicePlaying ? t("practice.stopVoice") : t("practice.hearVoice")}
                    </button>
                  )}
                </div>

                {result.voiceResponseText && <p className="text-sm font-semibold text-ink leading-relaxed">{result.voiceResponseText}</p>}
                {result.analysis && result.analysis !== result.voiceResponseText && (
                  <p className="text-sm text-ink/75 leading-relaxed">{result.analysis}</p>
                )}

                {result.transcript && (
                  <p className="text-xs text-ink/65 border-t border-ink/10 pt-2.5">
                    <span className="font-bold uppercase tracking-wider">{t("practice.heard")}:</span>{" "}
                    <span dir="rtl" lang="ar" className="font-quran text-lg text-ink">
                      {result.transcript}
                    </span>
                  </p>
                )}

                <div className="grid sm:grid-cols-2 gap-3">
                  {result.strengths && result.strengths.length > 0 && (
                    <div className="bg-paper/85 border border-ink/15 rounded-xl p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-forest-soft mb-1.5">{t("practice.strengths")}</p>
                      <ul className="text-xs text-ink/80 space-y-1">
                        {result.strengths.map((st, idx) => (
                          <li key={idx}>• {st}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                  {result.improvements && result.improvements.length > 0 && (
                    <div className="bg-paper/85 border border-ink/15 rounded-xl p-3.5">
                      <p className="text-[10px] font-bold uppercase tracking-widest text-burg mb-1.5">{t("practice.focusNext")}</p>
                      <ul className="text-xs text-ink/80 space-y-1">
                        {result.improvements.map((im, idx) => (
                          <li key={idx}>• {im}</li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>

                {/* Tajweed Observations */}
                {result.tajweedObservations && result.tajweedObservations.length > 0 && (
                  <div className="pt-1">
                    <p className="text-[10px] font-bold uppercase tracking-widest text-ink/55 mb-2">{t("practice.tajweedNotes")}</p>
                    <div className="grid sm:grid-cols-2 gap-2.5">
                      {result.tajweedObservations.map((obs, idx) => (
                        <div key={idx} className="bg-paper/90 border border-ink/15 rounded-xl p-3 flex items-start gap-2.5">
                          <span
                            className={`mt-0.5 w-5 h-5 rounded-full border border-ink grid place-items-center shrink-0 ${
                              obs.status === "good" ? "bg-sun" : "bg-blush"
                            }`}
                          >
                            <Icon name={obs.status === "good" ? "check" : "mic"} className="w-3 h-3" />
                          </span>
                          <div>
                            <p className="text-xs font-bold uppercase tracking-wider">{obs.rule}</p>
                            <p className="text-xs text-ink/70 mt-0.5">{obs.detail}</p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Interactive Word-by-Word Inspector */}
            <div className="border-t-2 border-ink/10 pt-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-widest text-ink/55">
                  {t("practice.wordMap")} <span className="text-ink/40 font-semibold">{t("practice.tapWord")}</span>
                </p>
                <WordTrackLegend />
              </div>

              <WordTrack
                words={words}
                states={result.states}
                hidden={hidden && reveal === "none"}
                revealMistakes={reveal === "mistakes"}
                selectedIndex={selectedWordIdx}
                staggerReveal
                confidences={result.wordFeedback?.map((w) => w.confidence)}
                onSelectWord={(idx) => {
                  setTourPlaying(false);
                  setSelectedWordIdx(idx);
                }}
              />

              {activeWordDetail && !(hidden && reveal === "none") && (
                <motion.div
                  key={activeWordDetail.index}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.2 }}
                  className="border-2 border-ink rounded-2xl bg-cream p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="space-y-1.5 flex-1 min-w-[210px]">
                    <div className="flex flex-wrap items-center gap-2">
                      <span dir="rtl" lang="ar" className="font-quran text-2xl text-ink">
                        {activeWordDetail.expected}
                      </span>
                      <span
                        className={`text-[10px] font-bold uppercase tracking-widest border border-ink rounded-full px-2.5 py-0.5 ${
                          activeWordDetail.status === "matched"
                            ? "bg-sun"
                            : activeWordDetail.status === "uncertain"
                              ? "bg-lav"
                              : "bg-blush"
                        }`}
                      >
                        {activeWordDetail.status}
                      </span>
                      {activeWordDetail.confidence !== undefined && (
                        <span className="text-[10px] font-bold uppercase tracking-widest border border-ink/30 rounded-full bg-paper px-2.5 py-0.5">
                          {t("practice.confidence")}: {activeWordDetail.confidence}%
                        </span>
                      )}
                      {activeWordDetail.tajweedRule && (
                        <span className="text-[10px] font-bold uppercase tracking-widest border border-ink/25 rounded-full bg-paper px-2.5 py-0.5">
                          {activeWordDetail.tajweedRule}
                        </span>
                      )}
                      {activeWordDetail.issueType && activeWordDetail.issueType !== "none" && (
                        <span className="text-[10px] font-bold uppercase tracking-widest border border-burg/50 rounded-full bg-blush/50 px-2.5 py-0.5 text-burg">
                          {activeWordDetail.issueType.replace("-", " ")}
                        </span>
                      )}
                    </div>
                    {activeWordDetail.transliterationCue && (
                      <p className="text-xs italic text-ink/60">“{activeWordDetail.transliterationCue}”</p>
                    )}
                    {activeWordDetail.detectedRules && activeWordDetail.detectedRules.length > 1 && (
                      <div className="flex flex-wrap gap-1.5">
                        {activeWordDetail.detectedRules.map((ruleTag) => (
                          <span key={ruleTag} className="text-[10px] font-semibold bg-paper/90 border border-ink/15 rounded-md px-2 py-0.5 text-ink/70">
                            {ruleTag}
                          </span>
                        ))}
                      </div>
                    )}
                    {activeWordDetail.spoken && (
                      <p className="text-xs text-ink/65">
                        {t("practice.heard")}:{" "}
                        <span dir="rtl" lang="ar" className="font-quran text-base text-ink">
                          {activeWordDetail.spoken}
                        </span>
                      </p>
                    )}
                    {activeWordDetail.note && <p className="text-xs text-ink/80 leading-relaxed">{activeWordDetail.note}</p>}
                  </div>

                  <div className="flex gap-2 shrink-0">
                    <Btn
                      variant="cream"
                      className="text-xs px-3.5 py-2"
                      onClick={() => void speakWithBackendTts(activeWordDetail.expected)}
                    >
                      <Icon name="headphones" className="w-3.5 h-3.5" /> {t("practice.hearWord")}
                    </Btn>
                    {selectedWordIdx !== null && (
                      <Btn
                        variant="ink"
                        className="text-xs px-3.5 py-2"
                        onClick={() => setDrillIdx(selectedWordIdx)}
                      >
                        <Icon name="mic" className="w-3.5 h-3.5" /> {t("practice.drillWord")}
                      </Btn>
                    )}
                  </div>
                </motion.div>
              )}

              {/* Full Word-by-Word Scorecard List */}
              {result.wordFeedback && result.wordFeedback.length > 0 && !(hidden && reveal === "none") && (
                <div className="pt-2">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-ink/55 mb-2.5">
                    {t("practice.wordBreakdownList")}
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2.5">
                    {result.wordFeedback.map((wf) => {
                      const isSel = selectedWordIdx === wf.index;
                      const cardTone =
                        wf.status === "matched"
                          ? "bg-sun/25 border-ink/20"
                          : wf.status === "uncertain"
                            ? "bg-lav/35 border-burg/40"
                            : "bg-blush/45 border-burg";
                      return (
                        <div
                          key={wf.index}
                          onClick={() => {
                            setTourPlaying(false);
                            setSelectedWordIdx(wf.index);
                          }}
                          className={`rounded-2xl border-2 p-3 transition-all cursor-pointer ${cardTone} ${
                            isSel ? "ring-2 ring-ink shadow-hard-sm" : "hover:-translate-y-0.5"
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex items-center gap-2 min-w-0">
                              <span className="text-[10px] font-bold text-ink/45 w-5 shrink-0">#{wf.index + 1}</span>
                              <span dir="rtl" lang="ar" className="font-quran text-2xl text-ink leading-none">
                                {wf.expected}
                              </span>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {wf.confidence !== undefined && (
                                <span className="text-[10px] font-bold border border-ink/20 rounded-full bg-paper px-2 py-0.5">
                                  {wf.confidence}%
                                </span>
                              )}
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setDrillIdx(wf.index);
                                }}
                                aria-label={`Drill ${wf.expected}`}
                                className="w-7 h-7 rounded-full border border-ink bg-paper hover:bg-sun grid place-items-center cursor-pointer"
                              >
                                <Icon name="mic" className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5 mt-2">
                            {wf.tajweedRule && (
                              <span className="text-[10px] font-bold uppercase tracking-wider bg-paper/90 border border-ink/15 rounded-full px-2 py-0.5">
                                {wf.tajweedRule}
                              </span>
                            )}
                            {wf.transliterationCue && (
                              <span className="text-[11px] italic text-ink/55">{wf.transliterationCue}</span>
                            )}
                          </div>
                          {wf.note && <p className="text-xs text-ink/75 mt-1.5 leading-snug">{wf.note}</p>}
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {hardWords.length > 0 && (
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-burg mb-2.5">{t("practice.wordsNeedDrill")}</p>
                <div className="flex flex-wrap gap-2">
                  {hardWords.map(({ i }) => (
                    <button
                      key={i}
                      onClick={() => setDrillIdx(i)}
                      dir="rtl"
                      className="font-quran text-xl border-2 border-ink rounded-xl bg-cream px-4 py-1.5 hover:bg-blush hover:-translate-y-0.5 transition-all cursor-pointer"
                    >
                      {words[i]}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Ask Your Recitation Coach Interactive Q&A */}
            <div className="border-2 border-ink rounded-2xl bg-cream/60 p-5 space-y-3">
              <p className="text-xs font-bold uppercase tracking-widest text-ink/65 flex items-center gap-1.5">
                <Icon name="sparkle" className="w-3.5 h-3.5 text-burg" /> {t("practice.askCoachTitle")}
              </p>
              <div className="flex flex-wrap gap-2">
                {[t("practice.q1"), t("practice.q2"), t("practice.q3")].map((q) => (
                  <button
                    key={q}
                    type="button"
                    disabled={coachBusy}
                    onClick={() => void askCoach(q)}
                    className="border-2 border-ink rounded-full bg-paper px-3 py-1 text-xs font-bold hover:bg-sun transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {q}
                  </button>
                ))}
              </div>
              <form
                onSubmit={(e: FormEvent) => {
                  e.preventDefault();
                  void askCoach(coachQuestion);
                }}
                className="flex gap-2"
              >
                <input
                  value={coachQuestion}
                  onChange={(e) => setCoachQuestion(e.target.value)}
                  placeholder={t("practice.askPlaceholder")}
                  className="flex-1 border-2 border-ink rounded-xl bg-paper px-3.5 py-2.5 text-sm font-medium outline-none focus:bg-sun/20"
                />
                <Btn type="submit" variant="ink" disabled={coachBusy || !coachQuestion.trim()}>
                  {coachBusy ? t("practice.asking") : t("practice.askBtn")}
                </Btn>
              </form>
              {coachError && <p className="text-xs font-semibold text-burg">{coachError}</p>}
              {coachReply && (
                <div className="bg-paper border-2 border-ink rounded-xl p-4 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-ink/55">Q: {coachReply.question}</p>
                    {coachReply.audioBase64 && (
                      <button
                        type="button"
                        onClick={() =>
                          void playVoiceAudioBase64(coachReply.audioBase64!, coachReply.mimeType || "audio/wav", () =>
                            setVoicePlaying(false)
                          )
                        }
                        className="text-xs font-bold uppercase tracking-wider border border-ink rounded-full bg-sun px-3 py-0.5 cursor-pointer"
                      >
                        {t("practice.replayVoice")}
                      </button>
                    )}
                  </div>
                  <p className="text-sm text-ink leading-relaxed">{coachReply.answer}</p>
                  {coachReply.practiceDrillTip && (
                    <p className="text-xs font-semibold text-forest-soft bg-cream rounded-lg px-3 py-2 border border-ink/15">
                      {t("practice.nextStep")}: {coachReply.practiceDrillTip}
                    </p>
                  )}
                </div>
              )}
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              <Btn
                variant="ink"
                onClick={() => {
                  stopVoiceResponse();
                  if (myAudioRef.current) {
                    myAudioRef.current.pause();
                    myAudioRef.current = null;
                  }
                  setMyVoicePlaying(false);
                  setTourPlaying(false);
                  setVoicePlaying(false);
                  retry();
                  setResult(null);
                  setReveal("none");
                }}
              >
                <Icon name="refresh" className="w-4 h-4" /> {t("action.tryAgain")}
              </Btn>
              {hidden && reveal !== "mistakes" && (
                <Btn variant="burg" onClick={() => setReveal("mistakes")}>
                  <Icon name="search" className="w-4 h-4" /> {t("action.revealMistake")}
                </Btn>
              )}
              {hidden && reveal !== "full" && (
                <Btn variant="sun" onClick={() => setReveal("full")}>
                  <Icon name="eye" className="w-4 h-4" /> {t("action.reveal")}
                </Btn>
              )}
              <Btn
                variant="cream"
                onClick={() => {
                  stopVoiceResponse();
                  onNext();
                }}
              >
                {effectiveNextLabel} <Icon name="arrowR" className="w-4 h-4" />
              </Btn>
            </div>
          </>
        )}

        {silent && (
          <div className="flex flex-wrap gap-3 mt-6">
            <Btn
              variant="ink"
              onClick={() => {
                stopVoiceResponse();
                retry();
                setResult(null);
              }}
            >
              <Icon name="refresh" className="w-4 h-4" /> {t("action.tryAgain")}
            </Btn>
            <Btn
              variant="cream"
              onClick={() => {
                stopVoiceResponse();
                onNext();
              }}
            >
              {effectiveNextLabel} <Icon name="arrowR" className="w-4 h-4" />
            </Btn>
          </div>
        )}

        {/* Recent analyzed attempts history for this ayah */}
        {historyEntries.length > 0 && (
          <div className="border-t-2 border-ink/10 pt-5">
            <p className="text-xs font-bold uppercase tracking-widest text-ink/55 mb-3">
              {t("practice.recentHistory")}
            </p>
            <div className="space-y-2">
              {historyEntries.slice(0, 4).map((entry) => (
                <div key={entry.id} className="border border-ink/15 rounded-xl bg-cream/60 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="font-display text-lg bg-sun border border-ink rounded-lg px-2 py-0.5">
                      {entry.score}%
                    </span>
                    <span className="text-ink/70 font-medium line-clamp-1 max-w-md">{entry.analysis}</span>
                  </div>
                  <span className="text-ink/45 font-bold uppercase tracking-wider">{timeAgo(entry.ts)}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        <p className="text-[11px] text-ink/45 leading-relaxed">
          {t("practice.disclaimer")}
        </p>

        {drillIdx !== null && (
          <WordDrill
            word={words[drillIdx]}
            onClose={() => setDrillIdx(null)}
            onResult={(ok) => onWordDrill?.(words[drillIdx], ok)}
            playAyah={playAyah}
            context={context}
          />
        )}
      </div>
    );
  }

  /* ---------- live: listening / processing ---------- */
  if (phase === "listening" || phase === "processing") {
    const live = snap;
    return (
      <div className={`card-pop rounded-[2rem] p-7 sm:p-9 bg-paper ${recording ? "recording" : ""}`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <MicStatus phase={phase} error={null} />
          <div className="flex items-center gap-4">
            {phase === "processing" && words.length > 0 && (
              <span className="text-xs font-bold uppercase tracking-widest text-lav-deep bg-lav/40 border border-ink/25 rounded-full px-3 py-1">
                {t("practice.scanningWord")} {(activeScanIdx ?? 0) + 1} / {words.length}
              </span>
            )}
            <span className="text-xs font-bold uppercase tracking-widest text-ink/55 tabular-nums">
              {Math.floor((live?.elapsedMs ?? 0) / 1000)}s {t("practice.elapsed")}
            </span>
            <p className="font-display text-2xl">
              {live?.resolved ?? 0} <span className="text-ink/40">/ {words.length}</span>{" "}
              <span className="text-sm font-body font-bold uppercase tracking-widest text-ink/50">{t("practice.wordsWord")}</span>
            </p>
          </div>
        </div>
        <div className="mt-5 border-2 border-ink rounded-2xl bg-cream px-4 py-3">
          <AudioVisualizer
            level={levelRef}
            threshold={context?.noiseThreshold}
            active={recording}
            mode={recording ? "listening" : "processing"}
            className="h-16"
          />
        </div>
        <div className="mt-6">
          {hidden ? (
            <div className="border-2 border-dashed border-ink/30 rounded-2xl bg-cream/60 px-6 py-8 text-center">
              <p className="font-display text-2xl uppercase flex items-center justify-center gap-2">
                <Icon name="lock" className="w-5 h-5" /> {t("practice.hidden")}
              </p>
              <p className="text-sm text-ink/55 mt-1">{t("practice.fromMemory")}</p>
            </div>
          ) : (
            live && (
              <WordTrack
                words={words}
                states={live.states}
                scanIndex={activeScanIdx}
              />
            )
          )}
          {recording && live?.interim && (
            <p dir="rtl" lang="ar" className="font-quran text-xl text-ink/40 text-right mt-4 min-h-[2rem]">
              {live.interim}…
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-3 mt-7">
          {recording ? (
            <Btn variant="burg" onClick={stop}>
              <Icon name="pause" className="w-4 h-4" /> {t("practice.stopAnalyze")}
            </Btn>
          ) : (
            <span className="inline-flex items-center gap-2 text-sm font-bold uppercase tracking-widest text-lav-deep">
              <Icon name="clock" className="w-4 h-4 animate-spin" /> {t("practice.analyzing")}
            </span>
          )}
          {hidden && live && (
            <span className="text-sm font-bold text-ink/55">
              {live.resolved} / {words.length} {t("practice.soFar")}
            </span>
          )}
        </div>
        <p className="text-[11px] text-ink/45 mt-4">
          {t("practice.serverPrivacyNote")}
        </p>
      </div>
    );
  }

  const activeCue = prepSelectedIdx !== null ? wordCues[prepSelectedIdx] : undefined;

  /* ---------- ready / permission ---------- */
  return (
    <div className="card-pop bg-paper rounded-[2rem] p-7 sm:p-9">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <MicStatus phase={phase} error={null} />
        <div className="flex flex-wrap items-center gap-2">
          <a
            href="#/app/settings"
            className="text-xs font-bold uppercase tracking-wider border border-ink/25 rounded-full bg-cream px-3 py-1 hover:bg-sun transition-colors"
          >
            {Math.round((context?.noiseThreshold ?? 0.08) * 100)}% · {(context?.micSensitivity ?? 1).toFixed(1)}×
          </a>
          {!supported && (
            <button onClick={() => setSelfCheck(true)} className="text-xs font-bold uppercase tracking-widest text-burg underline underline-offset-4 cursor-pointer">
              {t("practice.selfCheck")}
            </button>
          )}
        </div>
      </div>

      {/* Subtle ambient idle waveform so animation stays alive before reciting */}
      <div className="mt-4 border-2 border-ink/15 rounded-2xl bg-cream/70 px-4 py-2">
        <AudioVisualizer
          level={levelRef}
          threshold={context?.noiseThreshold}
          active={false}
          mode="idle"
          className="h-10"
        />
      </div>

      {hidden && !preview ? (
        <div className="mt-5 border-2 border-dashed border-ink/30 rounded-2xl bg-lav/40 px-6 py-9 text-center">
          <p className="font-display text-3xl uppercase flex items-center justify-center gap-3">
            <Icon name="lock" className="w-6 h-6" /> {t("practice.hidden")}
          </p>
          <p className="text-sm text-ink/60 mt-2">{t("practice.hiddenSub")}</p>
          <button onClick={() => setPreview(true)} className="mt-4 text-xs font-bold uppercase tracking-widest text-ink/55 underline underline-offset-4 cursor-pointer">
            {t("practice.peekFirst")}
          </button>
        </div>
      ) : (
        <div className="mt-5 space-y-4">
          <WordTrack
            words={words}
            states={words.map(() => "locked" as WordState)}
            selectedIndex={prepSelectedIdx}
            staggerReveal
            onSelectWord={(idx) => setPrepSelectedIdx((prev) => (prev === idx ? null : idx))}
          />
          <p className="text-[11px] font-semibold text-ink/55">{t("practice.tapWordPrep")}</p>

          {activeCue && prepSelectedIdx !== null && (
            <motion.div
              key={prepSelectedIdx}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.2 }}
              className="border-2 border-ink rounded-2xl bg-cream p-4 flex flex-wrap items-center justify-between gap-4"
            >
              <div className="space-y-1.5 flex-1 min-w-[200px]">
                <div className="flex flex-wrap items-center gap-2">
                  <span dir="rtl" lang="ar" className="font-quran text-2xl text-ink">
                    {activeCue.word}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-widest border border-ink rounded-full bg-sun px-2.5 py-0.5">
                    {activeCue.primaryRule}
                  </span>
                  {activeCue.transliterationCue && (
                    <span className="text-xs italic text-ink/60">“{activeCue.transliterationCue}”</span>
                  )}
                </div>
                {activeCue.rules.length > 1 && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeCue.rules.map((rTag) => (
                      <span key={rTag} className="text-[10px] font-semibold bg-paper border border-ink/15 rounded-md px-2 py-0.5 text-ink/70">
                        {rTag}
                      </span>
                    ))}
                  </div>
                )}
                <p className="text-xs text-ink/75 leading-relaxed">{activeCue.tip}</p>
              </div>
              <div className="flex gap-2 shrink-0">
                <Btn
                  variant="cream"
                  className="text-xs px-3.5 py-2"
                  onClick={() => void speakWithBackendTts(activeCue.word)}
                >
                  <Icon name="headphones" className="w-3.5 h-3.5" /> {t("practice.hearWord")}
                </Btn>
                <Btn
                  variant="ink"
                  className="text-xs px-3.5 py-2"
                  onClick={() => setDrillIdx(prepSelectedIdx)}
                >
                  <Icon name="mic" className="w-3.5 h-3.5" /> {t("practice.drillWord")}
                </Btn>
              </div>
            </motion.div>
          )}

          <div>
            <WordTrackLegend />
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-4 mt-8">
        <button
          onClick={() => {
            setPreview(false);
            setPrepSelectedIdx(null);
            start();
          }}
          className="group inline-flex items-center gap-3 bg-burg text-cream border-2 border-ink rounded-full pl-5 pr-7 py-4 font-display text-2xl uppercase shadow-hard hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-none transition-all cursor-pointer"
        >
          <span className="w-11 h-11 rounded-full bg-cream text-burg border-2 border-ink grid place-items-center group-hover:scale-110 transition-transform">
            <Icon name="mic" className="w-6 h-6" />
          </span>
          {t("action.recite")}
        </button>
        {playAyah && (
          <Btn variant="cream" onClick={playAyah}>
            <Icon name="play" className="w-4 h-4" /> {t("practice.hearFirst")}
          </Btn>
        )}
      </div>
      <p className="text-xs text-ink/50 mt-5 leading-relaxed max-w-xl">
        {t("practice.startPromptNote")}
      </p>

      {drillIdx !== null && (
        <WordDrill
          word={words[drillIdx]}
          onClose={() => setDrillIdx(null)}
          onResult={(ok) => onWordDrill?.(words[drillIdx], ok)}
          playAyah={playAyah}
          context={context}
        />
      )}
    </div>
  );
}

/* ---------------- self-check fallback ---------------- */

export function SelfCheck({ words, onSubmit, onCancel }: { words: string[]; onSubmit: (states: WordState[]) => void; onCancel: () => void }) {
  useApp();
  const [marks, setMarks] = useState<("ok" | "review" | null)[]>(words.map(() => null));
  return (
    <div className="card-pop bg-paper rounded-[1.6rem] p-7">
      <Pill className="bg-lav">
        <Icon name="shield" className="w-3.5 h-3.5" /> {t("practice.selfCheckTitle")}
      </Pill>
      <p className="text-sm text-ink/65 mt-3 leading-relaxed">
        {t("practice.selfCheckDesc")}
      </p>
      <div dir="rtl" className="mt-5 space-y-2">
        {words.map((w, i) => (
          <div key={i} className="flex items-center justify-between gap-3 border-2 border-ink/15 rounded-xl px-4 py-2.5 bg-cream">
            <span className="font-quran text-2xl">{w}</span>
            <div className="flex gap-2" dir="ltr">
              <button
                onClick={() => setMarks((m) => m.map((x, j) => (j === i ? "ok" : x)))}
                className={`w-9 h-9 rounded-lg border-2 border-ink grid place-items-center cursor-pointer transition-all ${marks[i] === "ok" ? "bg-sun" : "bg-paper hover:bg-sun/50"}`}
                aria-label={`Recognized ${w}`}
              >
                <Icon name="check" className="w-4 h-4" />
              </button>
              <button
                onClick={() => setMarks((m) => m.map((x, j) => (j === i ? "review" : x)))}
                className={`w-9 h-9 rounded-lg border-2 border-ink grid place-items-center cursor-pointer transition-all ${marks[i] === "review" ? "bg-blush" : "bg-paper hover:bg-blush/60"}`}
                aria-label={`Needs review ${w}`}
              >
                <Icon name="x" className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
      <div className="flex gap-3 mt-6">
        <Btn variant="ink" disabled={marks.some((m) => m === null)} onClick={() => onSubmit(marks.map((m) => (m === "ok" ? "matched" : "missed")))}>
          <Icon name="check" className="w-4 h-4" /> {t("practice.saveAttempt")}
        </Btn>
        <Btn variant="ghost" onClick={onCancel}>
          {t("action.cancel")}
        </Btn>
      </div>
    </div>
  );
}
