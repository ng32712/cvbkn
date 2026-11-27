"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "motion/react";
import { BASMALA, FEATURED, getAyah, surahMeta, wordsOf } from "../data/quran";
import { ayahAudioUrl, t, useApp } from "../lib/core";
import { Btn, Flower, Icon, Pill, RingBadge, Squiggle, Star8 } from "../components/ui";
import { Footer, PublicNav } from "./landing";
import { InstallCard } from "../components/pwa";

/* ---------------- hero interactive ayah card ---------------- */

function HeroMushafCard() {
  const words = wordsOf(1, 2);
  const ayah = getAyah(1, 2);
  const [step, setStep] = useState(0);
  const [playing, setPlaying] = useState(false);
  const timerRef = useRef<number | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const stopPreview = () => {
    if (timerRef.current) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    setPlaying(false);
    setStep(0);
  };

  useEffect(() => () => stopPreview(), []);

  const runPreview = () => {
    if (playing) {
      stopPreview();
      return;
    }
    setPlaying(true);
    setStep(1);

    const audio = new Audio(ayahAudioUrl("Husary_128kbps", 1, 2));
    audioRef.current = audio;
    audio.play().catch(() => {});

    let idx = 1;
    timerRef.current = window.setInterval(() => {
      idx += 1;
      setStep(idx);
      if (idx > words.length) {
        if (timerRef.current) {
          window.clearInterval(timerRef.current);
          timerRef.current = null;
        }
        window.setTimeout(() => {
          setStep(0);
          setPlaying(false);
        }, 1200);
      }
    }, 560);
  };

  return (
    <div className="relative">
      <div className="relative bg-paper border-2 border-ink rounded-[2rem] shadow-hard p-7 sm:p-9">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
          <Pill className="bg-blush">
            <Icon name="headphones" className="w-3.5 h-3.5 text-burg" /> Surah Al-Fatihah · 1:2
          </Pill>
          <span className="text-[11px] font-bold uppercase tracking-[0.18em] text-forest-soft inline-flex items-center gap-1.5">
            <Icon name="sparkle" className="w-3.5 h-3.5 text-sun-deep" /> Word tracker preview
          </span>
        </div>

        <p dir="rtl" lang="ar" className="font-quran text-[32px] sm:text-[38px] leading-[2.3] text-ink text-right">
          {words.map((w, i) => (
            <span
              key={i}
              className={`word-chip inline-block px-2 mx-0.5 rounded-xl border-2 ${
                step > i + 1
                  ? "word-ok border-ink"
                  : step === i + 1
                    ? "word-current border-ink"
                    : "border-transparent"
              }`}
            >
              {w}
            </span>
          ))}
        </p>

        <div className="mt-4 pt-4 border-t-2 border-ink/10">
          <p className="text-[11px] font-bold uppercase tracking-widest text-ink/45">Transliteration</p>
          <p className="text-base font-medium text-ink/80 mt-1">{ayah?.en ?? "Alhamdu lillaahi Rabbil 'aalameen"}</p>
        </div>

        <div className="mt-5 grid grid-cols-3 gap-2.5">
          {[
            ["Accuracy", "Verified"],
            ["Coach", "Voice + Text"],
            ["Calibration", "Mic Ready"],
          ].map(([k, v]) => (
            <div key={k} className="border-2 border-ink/15 rounded-xl bg-cream px-3 py-2">
              <p className="text-[10px] font-bold uppercase tracking-widest text-ink/45">{k}</p>
              <p className="text-xs font-bold text-ink mt-0.5">{v}</p>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 mt-6">
          <button
            onClick={runPreview}
            className="inline-flex items-center gap-3 group cursor-pointer"
            aria-label={playing ? "Stop preview" : "Listen and track words"}
          >
            <span className="w-12 h-12 rounded-full bg-ink text-cream border-2 border-ink grid place-items-center group-hover:bg-burg transition-colors">
              <Icon name={playing ? "pause" : "play"} className="w-5 h-5" />
            </span>
            <span className="text-left">
              <span className="block text-xs font-bold uppercase tracking-widest text-ink">
                {playing ? "Playing recitation…" : "Listen → follow word by word"}
              </span>
              <span className="block text-xs font-semibold text-burg">{words.length} Arabic words highlighted</span>
            </span>
          </button>

          <a
            href="#/quran/1"
            className="text-xs font-bold uppercase tracking-wider border-2 border-ink rounded-full bg-sun px-4 py-2 hover:shadow-hard-sm transition-all"
          >
            Open Surah 1 →
          </a>
        </div>
      </div>

      <div className="absolute -top-9 -left-5 sm:-left-9 floaty pointer-events-none" style={{ ["--rot" as string]: "-10deg" }}>
        <Flower className="w-16 h-16 sm:w-20 sm:h-20" />
      </div>
      <div className="hidden sm:block absolute -bottom-11 -right-7 pointer-events-none">
        <RingBadge text="READ • CALIBRATE • RECITE • MEMORIZE • " className="w-28 h-28" />
      </div>
    </div>
  );
}

/* ---------------- interactive word-tracking stage ---------------- */

function LiveRecitationShowcase() {
  const words = wordsOf(112, 1);
  const ayah = getAyah(112, 1);
  const [states, setStates] = useState<string[]>(words.map(() => "pending"));
  const [running, setRunning] = useState(false);
  const timer = useRef<number | null>(null);

  const playDemo = () => {
    if (running) return;
    setRunning(true);
    setStates(words.map(() => "pending"));
    new Audio(ayahAudioUrl("Alafasy_128kbps", 112, 1)).play().catch(() => {});
    let i = 0;
    timer.current = window.setInterval(() => {
      setStates((prev) => {
        const next = [...prev];
        if (i > 0) next[i - 1] = "ok";
        if (i < words.length) next[i] = "current";
        return next;
      });
      i += 1;
      if (i > words.length) {
        if (timer.current) {
          window.clearInterval(timer.current);
          timer.current = null;
        }
        setRunning(false);
      }
    }, 600);
  };

  useEffect(() => () => {
    if (timer.current) window.clearInterval(timer.current);
  }, []);

  return (
    <section className="grain bg-blush relative overflow-hidden border-t-2 border-ink">
      <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28 grid lg:grid-cols-12 gap-12 items-center">
        <div className="lg:col-span-5">
          <Pill className="bg-cream">
            <Icon name="mic" className="w-3.5 h-3.5 text-burg" /> Live word-by-word AI coach
          </Pill>
          <h2 className="font-display uppercase leading-[0.92] text-5xl sm:text-6xl mt-6 text-ink">
            Recite aloud.
            <br />
            <span className="text-burg">Hear your coach.</span>
          </h2>
          <p className="mt-5 text-ink/75 leading-relaxed">
            Every recitation attempt compares your spoken Arabic against the verified text to compute accuracy, pronunciation, and fluency scores — paired with natural spoken voice guidance.
          </p>
          <div className="flex flex-wrap gap-3 mt-8">
            <Btn variant="ink" onClick={playDemo}>
              <Icon name="play" className="w-4 h-4" /> {running ? "Tracking words…" : "See Surah Al-Ikhlas track"}
            </Btn>
            <a href="#/app/practice/112/1">
              <Btn variant="cream">Practice this ayah</Btn>
            </a>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="bg-paper border-2 border-ink rounded-[2rem] shadow-hard p-7 sm:p-10">
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <Pill className="bg-sun">
                <Icon name="book" className="w-3.5 h-3.5" /> Surah Al-Ikhlas · 112:1
              </Pill>
              <span className="text-xs font-bold uppercase tracking-widest text-ink/50">Alafasy recitation</span>
            </div>

            <p dir="rtl" lang="ar" className="font-quran text-4xl sm:text-5xl text-right leading-[2.3]">
              {words.map((w, i) => (
                <span
                  key={i}
                  className={`word-chip inline-block px-2 py-0.5 mx-1 rounded-xl border-2 ${
                    states[i] === "ok"
                      ? "word-ok border-ink"
                      : states[i] === "current"
                        ? "word-current border-ink"
                        : "border-transparent bg-cream"
                  }`}
                >
                  {w}
                </span>
              ))}
            </p>
            <p className="text-sm font-medium text-ink/70 mt-3">{ayah?.en ?? "Qul huwal laahu ahad"}</p>

            <div className="grid sm:grid-cols-3 gap-3 mt-7">
              {[
                ["01 · Calibrate", "Tune mic gain & room floor", "gear"],
                ["02 · Recite", "Word tracker & audio waveform", "mic"],
                ["03 · Voice Coach", "Scores & spoken pronunciation tips", "headphones"],
              ].map(([title, sub, ic], idx) => (
                <div key={title} className="flex items-start gap-3 bg-cream border-2 border-ink/15 rounded-2xl p-3.5">
                  <span
                    className={`w-9 h-9 rounded-xl border-2 border-ink grid place-items-center shrink-0 ${
                      idx < states.filter((x) => x === "ok").length ? "bg-sun" : "bg-paper"
                    }`}
                  >
                    <Icon name={ic} className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="font-bold text-xs uppercase tracking-wider">{title}</p>
                    <p className="text-xs text-ink/60 mt-0.5">{sub}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ---------------- main landing page ---------------- */

export function PremiumLandingPage() {
  const { user } = useApp();

  const features = [
    {
      n: "01",
      title: "Verified Mushaf & Transliteration",
      body: "Browse all 114 surahs and 6,236 ayahs cleanly, pairing Uthmani Arabic with dynamic transliteration, notes, and bookmarks.",
      icon: "book",
      bg: "bg-paper",
      href: "#/quran",
      cta: "Open Mushaf",
    },
    {
      n: "02",
      title: "Pre-Session Voice Calibration",
      body: "Test your microphone live in Settings and dial in your sensitivity threshold so room ambiance never interferes with recitation.",
      icon: "gear",
      bg: "bg-sun",
      href: user ? "#/app/settings" : "#/register",
      cta: user ? "Open Calibration" : "Set Up Account",
    },
    {
      n: "03",
      title: "AI Scoring & Spoken Feedback",
      body: "Receive accuracy, pronunciation, and fluency scores out of 100 along with spoken audio coaching tailored to the words you recited.",
      icon: "mic",
      bg: "bg-lav",
      href: user ? "#/app/practice" : "#/login",
      cta: "Start Practicing",
    },
    {
      n: "04",
      title: "Hidden-Ayah Memorization",
      body: "Hide verses to test recall from memory, flag tricky words for targeted drills, and let spaced repetition surface due reviews automatically.",
      icon: "brain",
      bg: "bg-blush",
      href: user ? "#/app/memorize" : "#/register",
      cta: "Try Memorization",
    },
  ];

  const tajweedRules = [
    "Izhar",
    "Ikhfa",
    "Idgham",
    "Iqlab",
    "Qalqalah",
    "Ghunnah",
    "Madd",
    "Noon Sakinah",
    "Tanween",
    "Meem Sakinah",
  ];

  return (
    <div className="min-h-screen bg-cream text-ink">
      <PublicNav />

      {/* 1. Hero Section */}
      <section className="grain bg-forest relative overflow-hidden">
        <div className="absolute inset-0 dot-grid-light opacity-35" />
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 pt-32 md:pt-40 pb-24 md:pb-28 grid lg:grid-cols-12 gap-12 items-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="lg:col-span-6"
          >
            <Pill className="bg-forest-soft text-cream border-cream/50">
              <Icon name="book" className="w-3.5 h-3.5 text-sun" /> {t("land.badgeTop")}
            </Pill>

            <h1 className="font-display text-cream uppercase leading-[0.88] text-[14vw] sm:text-7xl xl:text-[5.5rem] mt-6">
              {t("land.h1Top")}
              <br />
              <span className="inline-block mt-2">
                {t("land.h1Master")}{" "}
                <span className="relative inline-block px-3 bg-sun text-ink border-2 border-ink -rotate-1 shadow-hard-sm">
                  {t("land.h1Quran")}
                  <Squiggle className="absolute -bottom-3 left-1 w-[95%] h-4" color="var(--color-burg)" />
                </span>
              </span>
            </h1>

            <p className="text-cream/85 text-lg md:text-xl max-w-xl mt-8 leading-relaxed">
              {t("land.heroFullDesc")}
            </p>

            <div className="flex flex-wrap gap-4 mt-9">
              <a href={user ? "#/app" : "#/register"}>
                <Btn variant="sun" className="text-base px-8 py-4">
                  {user ? t("land.goDashboard") : t("action.start")} <Icon name="arrowR" className="w-5 h-5" />
                </Btn>
              </a>
              <a href="#/quran">
                <Btn variant="cream" className="text-base px-8 py-4">
                  {t("land.exploreMushaf")}
                </Btn>
              </a>
            </div>

            <div className="flex flex-wrap items-center gap-x-7 gap-y-2.5 mt-10 text-cream/75 text-sm font-semibold">
              {[t("land.verifiedAyahs"), t("land.wordTracking"), t("land.voiceCalib"), t("land.worksOffline")].map((item) => (
                <span key={item} className="inline-flex items-center gap-2">
                  <Icon name="check" className="w-4 h-4 text-sun" /> {item}
                </span>
              ))}
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.1 }}
            className="lg:col-span-6 relative"
          >
            <HeroMushafCard />
          </motion.div>
        </div>

        {/* Marquee bar */}
        <div className="relative z-10 bg-sun border-y-2 border-ink overflow-hidden marquee" aria-hidden="true">
          <div className="marquee-track flex w-max items-center gap-8 py-3.5 px-4">
            {[0, 1].map((dup) => (
              <div key={dup} className="flex items-center gap-8">
                {[
                  "114 SURAHS",
                  "ACCURATE TRANSLITERATION",
                  "VOICE CALIBRATION",
                  "AI RECITATION SCORING",
                  "SPOKEN COACH FEEDBACK",
                  "TAJWEED ACADEMY",
                  "SPACED REVISION",
                ].map((label) => (
                  <span key={label} className="flex items-center gap-8 font-display text-lg md:text-xl uppercase whitespace-nowrap text-ink">
                    {label}
                    <Star8 className="w-5 h-5" color="var(--color-burg)" />
                  </span>
                ))}
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Featured Surahs & Mushaf Showcase */}
      <section className="grain bg-cream relative overflow-hidden">
        <div className="absolute inset-0 dot-grid opacity-45" />
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div>
              <Pill className="bg-sun">
                <Icon name="book" className="w-3.5 h-3.5" /> Complete Mushaf
              </Pill>
              <h2 className="font-display text-5xl sm:text-6xl md:text-7xl uppercase leading-[0.92] mt-5">
                Start with any <span className="text-burg">Surah.</span>
              </h2>
            </div>
            <div className="max-w-sm">
              <p className="text-ink/70 leading-relaxed">
                Every verse keeps the verified Arabic alongside dynamic transliteration, multiple renowned reciters, bookmarks, and private notes.
              </p>
              <a href="#/quran" className="inline-block mt-4">
                <Btn variant="ink">
                  {t("land.browseAll")} <Icon name="arrowR" className="w-4 h-4" />
                </Btn>
              </a>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12">
            {FEATURED.slice(0, 4).map((id, i) => {
              const s = surahMeta(id);
              const firstAyah = getAyah(id, 1);
              const bg = ["bg-paper", "bg-lav/55", "bg-blush/45", "bg-sun/55"][i % 4];
              return (
                <a
                  key={id}
                  href={`#/quran/${id}`}
                  className={`card-pop flex flex-col justify-between ${bg} rounded-[1.6rem] p-6`}
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <span className="font-display text-4xl text-ink/25">{String(s.id).padStart(2, "0")}</span>
                      <span className="border-2 border-ink rounded-full bg-cream px-3 py-0.5 text-xs font-bold">
                        {s.ayahs} {t("quran.ayahs")}
                      </span>
                    </div>
                    <p dir="rtl" lang="ar" className="font-quran text-4xl mt-5 text-ink">
                      {s.arabic}
                    </p>
                    <p className="font-display text-2xl uppercase mt-2">{s.name}</p>
                    <p className="text-xs font-bold uppercase tracking-wider text-ink/55 mt-0.5">
                      {s.meaning} · {s.type}
                    </p>
                    {firstAyah && (
                      <p className="text-xs text-ink/65 mt-3 line-clamp-2 italic border-t border-ink/10 pt-2.5">
                        {firstAyah.en}
                      </p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-2 mt-5 text-xs font-bold uppercase tracking-widest text-burg">
                    {t("land.readListen")} <Icon name="arrowR" className="w-4 h-4" />
                  </span>
                </a>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 mt-9">
            <span className="text-xs font-bold uppercase tracking-widest text-ink/50 mr-1">{t("land.popularChoices")}</span>
            {FEATURED.slice(4).map((id) => (
              <a
                key={id}
                href={`#/quran/${id}`}
                className="border-2 border-ink bg-paper rounded-full px-4 py-1.5 text-xs font-bold uppercase tracking-wider hover:bg-sun transition-colors"
              >
                {surahMeta(id).name}
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 3. Four-Pillar Learning Method */}
      <section className="grain bg-burg text-cream relative overflow-hidden border-t-2 border-ink">
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28">
          <div className="max-w-3xl">
            <Pill className="bg-burg-deep text-cream border-cream/40">
              <Icon name="sparkle" className="w-3.5 h-3.5 text-sun" /> Built for steady progress
            </Pill>
            <h2 className="font-display text-5xl sm:text-6xl md:text-7xl uppercase leading-[0.92] mt-5">
              One focused loop. <span className="text-sun">Every day.</span>
            </h2>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-5 mt-12 text-ink">
            {features.map((f) => (
              <a
                key={f.n}
                href={f.href}
                className={`card-pop ${f.bg} rounded-[1.8rem] p-7 flex flex-col justify-between relative overflow-hidden`}
              >
                <span className="absolute -right-2 -top-4 font-display text-[5.5rem] leading-none text-ink/10 select-none">
                  {f.n}
                </span>
                <div>
                  <div className="w-12 h-12 rounded-2xl bg-ink text-cream grid place-items-center mb-5">
                    <Icon name={f.icon} className="w-6 h-6" />
                  </div>
                  <h3 className="font-display text-2xl uppercase leading-tight">{f.title}</h3>
                  <p className="text-sm text-ink/75 mt-3 leading-relaxed">{f.body}</p>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-widest text-burg mt-6">
                  {f.cta} <Icon name="arrowR" className="w-3.5 h-3.5" />
                </span>
              </a>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Interactive Live Word Tracking Showcase */}
      <LiveRecitationShowcase />

      {/* 5. Spaced Revision + Voice Calibration */}
      <section className="grain bg-lav relative overflow-hidden border-t-2 border-ink">
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div className="space-y-4">
            {[
              {
                label: "Needs attention",
                count: "Priority",
                bg: "bg-burg text-cream",
                note: "Weak memorizations & missed words surface first",
              },
              {
                label: "Voice calibration",
                count: "Noise Gate",
                bg: "bg-paper text-ink",
                note: "Live microphone meter & ambient noise floor tuning in Settings",
              },
              {
                label: "Holding strong",
                count: "Spaced 14d",
                bg: "bg-sun text-ink",
                note: "Successful recalls extend review intervals automatically",
              },
            ].map((card) => (
              <div
                key={card.label}
                className={`card-pop ${card.bg} rounded-3xl px-6 py-5 flex items-center justify-between gap-4`}
              >
                <div>
                  <p className="font-display text-2xl uppercase">{card.label}</p>
                  <p className="text-sm opacity-80 mt-1">{card.note}</p>
                </div>
                <span className="font-display text-lg uppercase whitespace-nowrap border-2 border-current rounded-xl px-3.5 py-1.5">
                  {card.count}
                </span>
              </div>
            ))}
          </div>

          <div>
            <Pill className="bg-cream">
              <Icon name="refresh" className="w-3.5 h-3.5 text-lav-deep" /> Calibrated & adaptive
            </Pill>
            <h2 className="font-display uppercase leading-[0.92] text-5xl sm:text-6xl mt-6 text-ink">
              Tuned to your voice & <span className="text-lav-deep">your memory.</span>
            </h2>
            <p className="mt-5 text-ink/75 leading-relaxed max-w-lg">
              Dial in your microphone before starting a session, isolate tricky Arabic words into one-click drills, and let Noor&apos;s spaced review schedule bring verses back right before you forget them.
            </p>
            <div className="flex flex-wrap gap-3 mt-8">
              <a href={user ? "#/app/settings" : "#/register"}>
                <Btn variant="ink">
                  <Icon name="gear" className="w-4 h-4" /> Calibrate microphone
                </Btn>
              </a>
              <a href={user ? "#/app/review" : "#/login"}>
                <Btn variant="cream">Open review queue</Btn>
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* 6. Tajweed Academy */}
      <section className="grain bg-sun relative overflow-hidden border-t-2 border-ink">
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28 grid lg:grid-cols-12 gap-12 items-center">
          <div className="lg:col-span-7">
            <Pill className="bg-cream">
              <Icon name="sparkle" className="w-3.5 h-3.5 text-burg" /> Tajweed Academy
            </Pill>
            <h2 className="font-display uppercase leading-[0.92] text-5xl sm:text-6xl md:text-7xl mt-6 text-ink">
              Ten visual lessons.
              <br />
              <span className="text-burg">Real Qur&apos;anic examples.</span>
            </h2>
            <p className="mt-5 text-ink/80 max-w-xl leading-relaxed">
              Study each rule, inspect live verses drawn straight from the dataset, listen to clarity-focused audio, and reinforce what you learn with interactive quizzes.
            </p>
            <div className="flex flex-wrap gap-2.5 mt-7">
              {tajweedRules.map((rule, i) => (
                <a
                  key={rule}
                  href={`#/tajweed/${["izhar", "ikhfa", "idgham", "iqlab", "qalqalah", "ghunnah", "madd", "noon-sakinah", "tanween", "meem-sakinah"][i]}`}
                  className="border-2 border-ink bg-paper rounded-full px-4 py-1.5 text-sm font-bold hover:bg-blush hover:-translate-y-0.5 transition-all"
                >
                  {rule}
                </a>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="bg-paper border-2 border-ink rounded-[2rem] shadow-hard p-8">
              <div className="flex items-center justify-between">
                <Pill className="bg-lav">Lesson · Ikhfa</Pill>
                <span className="text-xs font-bold uppercase tracking-widest text-ink/50">114:4</span>
              </div>
              <p dir="rtl" lang="ar" className="font-quran text-4xl text-right mt-6">
                مِن <span className="bg-lav px-2 rounded-xl border-2 border-ink">شَ</span>رِّ الْوَسْوَاسِ
              </p>
              <p className="text-sm text-ink/70 mt-4 leading-relaxed">
                Conceal the nasal sound lightly before the letter ش for two counts while moving cleanly into pronunciation.
              </p>
              <div className="grid grid-cols-4 gap-2 mt-6">
                {["Rule", "Ayah", "Audio", "Quiz"].map((stepLabel, idx) => (
                  <span
                    key={stepLabel}
                    className={`text-center text-[11px] font-bold uppercase tracking-wider border-2 border-ink rounded-full py-1.5 ${
                      idx === 1 ? "bg-sun" : "bg-cream"
                    }`}
                  >
                    {stepLabel}
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 7. Offline Install Section */}
      <section className="grain bg-cream relative overflow-hidden border-t-2 border-ink">
        <div className="absolute inset-0 dot-grid opacity-35" />
        <div className="relative z-10 max-w-7xl mx-auto px-5 md:px-8 py-24 md:py-28 grid lg:grid-cols-2 gap-12 items-center">
          <div>
            <Pill className="bg-blush">
              <Icon name="monitor" className="w-3.5 h-3.5" /> Offline-capable PWA
            </Pill>
            <h2 className="font-display uppercase leading-[0.92] text-5xl sm:text-6xl mt-6 text-ink">
              Always open, <span className="text-burg">even offline.</span>
            </h2>
            <p className="mt-5 text-ink/75 max-w-md leading-relaxed">
              Install Noor on your phone or desktop. The validated mushaf, transliterations, bookmarks, notes, and review state remain cached on-device and sync cleanly to your account.
            </p>
          </div>
          <InstallCard />
        </div>
      </section>

      {/* 8. Closing Banner */}
      <section className="grain bg-forest text-cream relative overflow-hidden border-t-2 border-ink">
        <div className="absolute inset-0 dot-grid-light opacity-30" />
        <div className="relative z-10 max-w-4xl mx-auto px-5 md:px-8 py-24 md:py-32 text-center">
          <div className="flex justify-center gap-5 mb-8">
            <Flower className="w-12 h-12" />
            <Star8 className="w-10 h-10" color="var(--color-sun)" />
          </div>
          <h2 className="font-display text-5xl sm:text-7xl uppercase leading-[0.9]">
            {t("land.closing1")} <span className="text-sun">{t("land.closing2")}</span>
          </h2>
          <p dir="rtl" lang="ar" className="font-quran text-3xl sm:text-4xl text-cream/90 mt-8">
            {BASMALA}
          </p>
          <p className="text-sm font-medium text-cream/70 mt-2">Bismillaahir Rahmaanir Raheem</p>
          <div className="flex flex-wrap justify-center gap-4 mt-9">
            <a href={user ? "#/app" : "#/register"}>
              <Btn variant="sun" className="text-base px-8 py-4">
                {user ? t("land.goDashboard") : t("land.createFree")} <Icon name="arrowR" className="w-5 h-5" />
              </Btn>
            </a>
            <a href="#/login">
              <Btn variant="cream" className="text-base px-8 py-4">
                {t("land.signInGoogleEmail")}
              </Btn>
            </a>
          </div>
        </div>
      </section>

      <Footer />
    </div>
  );
}
