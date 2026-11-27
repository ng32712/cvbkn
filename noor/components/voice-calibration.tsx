"use client";
import { useEffect, useRef, useState } from "react";
import { patchSettings, t, useApp } from "../lib/core";
import { MicrophoneController } from "../lib/speech";
import { Btn, Icon, Pill, toast } from "./ui";

export function VoiceCalibration() {
  const { data } = useApp();
  const s = data?.settings;
  const sensitivity = s?.micSensitivity ?? 1;
  const threshold = s?.noiseThreshold ?? 0.08;

  const [testing, setTesting] = useState(false);
  const [calibrating, setCalibrating] = useState(false);
  const [calibCountdown, setCalibCountdown] = useState(0);
  const [liveLevel, setLiveLevel] = useState(0);
  const [peakLevel, setPeakLevel] = useState(0);
  const [permState, setPermState] = useState<"granted" | "denied" | "prompt" | "unknown">("unknown");
  const [errorMsg, setErrorMsg] = useState("");

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const rafRef = useRef<number>(0);
  const meterTimerRef = useRef<number>(0);
  const levelRef = useRef<number>(0);
  const peakRef = useRef<number>(0);
  const sensitivityRef = useRef(sensitivity);
  const thresholdRef = useRef(threshold);

  useEffect(() => {
    sensitivityRef.current = sensitivity;
  }, [sensitivity]);

  useEffect(() => {
    thresholdRef.current = threshold;
  }, [threshold]);

  useEffect(() => {
    MicrophoneController.permissionState().then(setPermState).catch(() => {});
  }, []);

  const stopTest = () => {
    cancelAnimationFrame(rafRef.current);
    clearInterval(meterTimerRef.current);
    streamRef.current?.getTracks().forEach((tr) => tr.stop());
    streamRef.current = null;
    ctxRef.current?.close().catch(() => {});
    ctxRef.current = null;
    analyserRef.current = null;
    levelRef.current = 0;
    setTesting(false);
    setCalibrating(false);
    setCalibCountdown(0);
    setLiveLevel(0);
  };

  useEffect(() => () => stopTest(), []);

  const startTest = async (): Promise<boolean> => {
    setErrorMsg("");
    if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
      setErrorMsg("Microphone access is not available in this browser.");
      return false;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      setPermState("granted");
      streamRef.current = stream;

      const AC: typeof AudioContext =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AC();
      if (ctx.state === "suspended") await ctx.resume().catch(() => {});
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      analyser.smoothingTimeConstant = 0.55;
      source.connect(analyser);

      ctxRef.current = ctx;
      analyserRef.current = analyser;
      peakRef.current = 0;
      setPeakLevel(0);
      setTesting(true);

      const bins = new Uint8Array(analyser.frequencyBinCount);
      const loop = () => {
        if (!analyserRef.current) return;
        analyserRef.current.getByteFrequencyData(bins);
        let sum = 0;
        for (let i = 0; i < bins.length; i++) sum += bins[i];
        const scaled = Math.min(1, (sum / bins.length / 255) * 1.9 * sensitivityRef.current);
        levelRef.current = scaled;
        if (scaled > peakRef.current) peakRef.current = scaled;
        rafRef.current = requestAnimationFrame(loop);
      };
      rafRef.current = requestAnimationFrame(loop);

      meterTimerRef.current = window.setInterval(() => {
        setLiveLevel(levelRef.current);
        setPeakLevel(peakRef.current);
      }, 65);

      return true;
    } catch (err) {
      const name = (err as Error)?.name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        setPermState("denied");
        setErrorMsg("Microphone access was blocked. Allow microphone permission in your browser settings and try again.");
      } else {
        setErrorMsg("No working microphone could be opened on this device.");
      }
      return false;
    }
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const BARS = 48;
    const hist = new Array<number>(BARS).fill(0);
    let raf = 0;

    const resize = () => {
      const dpr = window.devicePixelRatio || 1;
      canvas.width = canvas.clientWidth * dpr;
      canvas.height = canvas.clientHeight * dpr;
    };
    resize();
    window.addEventListener("resize", resize);

    const draw = () => {
      const cur = testing ? levelRef.current : 0;
      const gate = thresholdRef.current;
      hist.shift();
      hist.push(cur);

      const dpr = window.devicePixelRatio || 1;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      const isDark = document.documentElement.classList.contains("dark");
      const bw = w / BARS;
      for (let i = 0; i < BARS; i++) {
        const v = hist[i];
        const bh = Math.max(4 * dpr, v * h * 0.88);
        const x = i * bw + bw * 0.2;
        const y = h - bh;
        ctx.fillStyle = v >= gate
          ? isDark ? "#86d9b3" : "var(--color-forest)"
          : isDark ? "rgba(244, 239, 230, 0.26)" : "rgba(16, 27, 21, 0.26)";
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") ctx.roundRect(x, y, bw * 0.6, bh, 3 * dpr);
        else ctx.rect(x, y, bw * 0.6, bh);
        ctx.fill();
      }

      // Draw calibrated threshold line across meter
      const gateY = Math.max(4 * dpr, Math.min(h - 4 * dpr, h - gate * h * 0.88));
      ctx.save();
      ctx.strokeStyle = isDark ? "#f291a4" : "#8b3a4a";
      ctx.lineWidth = 2 * dpr;
      ctx.setLineDash([6 * dpr, 4 * dpr]);
      ctx.beginPath();
      ctx.moveTo(0, gateY);
      ctx.lineTo(w, gateY);
      ctx.stroke();
      ctx.restore();

      raf = requestAnimationFrame(draw);
    };

    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("resize", resize);
    };
  }, [testing]);

  const autoCalibrateNoiseFloor = async () => {
    if (calibrating) return;
    if (!testing) {
      const ok = await startTest();
      if (!ok) return;
    }
    setCalibrating(true);
    setCalibCountdown(2);
    const samples: number[] = [];

    const sampler = window.setInterval(() => {
      samples.push(levelRef.current);
    }, 80);

    window.setTimeout(() => setCalibCountdown(1), 1000);

    window.setTimeout(() => {
      clearInterval(sampler);
      setCalibrating(false);
      setCalibCountdown(0);
      if (samples.length > 0) {
        const avg = samples.reduce((a, b) => a + b, 0) / samples.length;
        const max = Math.max(...samples);
        const suggested = Math.min(0.38, Math.max(0.04, Math.round((Math.max(avg * 1.6, max + 0.03)) * 100) / 100));
        patchSettings({ noiseThreshold: suggested });
        toast(`Noise gate tuned to ${Math.round(suggested * 100)}%`);
      }
    }, 2000);
  };

  const voiceDetected = testing && liveLevel >= threshold;

  return (
    <div id="voice-calibration" className="card-pop bg-paper rounded-[2rem] p-8 mt-6 space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Pill className="bg-blush">
            <Icon name="mic" className="w-3.5 h-3.5 text-burg" /> {t("calib.preSession")}
          </Pill>
          <h3 className="font-display text-2xl sm:text-3xl uppercase mt-3">{t("calib.title")}</h3>
          <p className="text-sm text-ink/60 mt-1 max-w-lg">
            {t("calib.desc")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="border-2 border-ink rounded-full bg-cream px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider inline-flex items-center gap-1.5">
            <Icon name={permState === "denied" ? "x" : permState === "granted" ? "check" : "shield"} className="w-3.5 h-3.5 text-forest-soft" />
            {permState === "granted" ? t("calib.micAllowed") : permState === "denied" ? t("calib.micBlocked") : t("calib.micReady")}
          </span>
        </div>
      </div>

      {/* Live visualizer meter */}
      <div className="border-2 border-ink rounded-2xl bg-cream p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest">
            <Icon name={calibrating ? "clock" : voiceDetected ? "check" : "mic"} className="w-4 h-4 text-burg" />
            {calibrating
              ? `${t("calib.stayQuiet")} (${calibCountdown}s)…`
              : testing
                ? voiceDetected
                  ? t("calib.voiceDetected")
                  : t("calib.ambientSound")
                : t("calib.idle")}
          </span>
          <span className="text-xs font-bold uppercase tracking-wider text-ink/60 tabular-nums">
            Live: {Math.round(liveLevel * 100)}% · Peak: {Math.round(peakLevel * 100)}% · Gate: {Math.round(threshold * 100)}%
          </span>
        </div>

        <div className="relative rounded-xl bg-paper border border-ink/15 p-3">
          <canvas ref={canvasRef} className="w-full h-24" aria-label="Live microphone calibration meter" />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold text-ink/55">
          <span>{t("calib.lineHint")} ({Math.round(threshold * 100)}%)</span>
          <span>{t("calib.barsHint")}</span>
        </div>
      </div>

      {errorMsg && (
        <p className="text-sm font-semibold text-burg bg-blush/40 border-2 border-burg/40 rounded-xl px-4 py-3">
          {errorMsg}
        </p>
      )}

      {/* Action buttons */}
      <div className="flex flex-wrap items-center gap-3">
        {testing ? (
          <Btn variant="burg" onClick={stopTest}>
            <Icon name="pause" className="w-4 h-4" /> {t("calib.stopMic")}
          </Btn>
        ) : (
          <Btn variant="ink" onClick={() => void startTest()}>
            <Icon name="mic" className="w-4 h-4" /> {t("calib.testMic")}
          </Btn>
        )}
        <Btn variant="sun" onClick={() => void autoCalibrateNoiseFloor()} disabled={calibrating}>
          <Icon name="sparkle" className="w-4 h-4" /> {calibrating ? t("calib.calibrating") : t("calib.autoCalib")}
        </Btn>
        <Btn
          variant="cream"
          onClick={() => {
            patchSettings({ micSensitivity: 1, noiseThreshold: 0.08 });
            toast("Voice calibration reset to defaults");
          }}
        >
          <Icon name="refresh" className="w-4 h-4" /> {t("calib.reset")}
        </Btn>
      </div>

      {/* Sliders */}
      <div className="grid sm:grid-cols-2 gap-6 pt-2 border-t-2 border-ink/10">
        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="noise-threshold-slider" className="text-xs font-bold uppercase tracking-widest text-ink/65">
              {t("calib.thresholdLabel")}
            </label>
            <span className="font-display text-lg tabular-nums">{Math.round(threshold * 100)}%</span>
          </div>
          <input
            id="noise-threshold-slider"
            type="range"
            min={2}
            max={40}
            step={1}
            value={Math.round(threshold * 100)}
            onChange={(e) => patchSettings({ noiseThreshold: Number(e.target.value) / 100 })}
            className="w-full accent-[var(--color-burg)] cursor-pointer"
          />
          <p className="text-xs text-ink/50 mt-1.5">
            {t("calib.thresholdHint")}
          </p>
        </div>

        <div>
          <div className="flex items-center justify-between mb-2">
            <label htmlFor="mic-gain-slider" className="text-xs font-bold uppercase tracking-widest text-ink/65">
              {t("calib.gainLabel")}
            </label>
            <span className="font-display text-lg tabular-nums">{sensitivity.toFixed(1)}×</span>
          </div>
          <input
            id="mic-gain-slider"
            type="range"
            min={0.5}
            max={2.5}
            step={0.1}
            value={sensitivity}
            onChange={(e) => patchSettings({ micSensitivity: Number(e.target.value) })}
            className="w-full accent-[var(--color-forest)] cursor-pointer"
          />
          <p className="text-xs text-ink/50 mt-1.5">
            {t("calib.gainHint")}
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-ink/55">
        <span>{t("calib.autoSavedHint")}</span>
        <a href="#/app/practice" className="font-bold uppercase tracking-wider text-burg hover:underline inline-flex items-center gap-1">
          {t("calib.startPractice")} <Icon name="arrowR" className="w-3.5 h-3.5" />
        </a>
      </div>
    </div>
  );
}
