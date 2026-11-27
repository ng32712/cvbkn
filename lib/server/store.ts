import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import type {
  Achievement,
  Gamification,
  Goals,
  PublicUser,
  RecitationHistoryEntry,
  ResetRecord,
  SessionRecord,
  Settings,
  StoredUser,
  UserData,
} from "./types";

export function resolveDataDir(): string {
  const primary = path.join(process.cwd(), ".noor-data");
  try {
    if (!fs.existsSync(primary)) fs.mkdirSync(primary, { recursive: true });
    fs.accessSync(primary, fs.constants.W_OK);
    return primary;
  } catch {
    const fallback = path.join(os.tmpdir(), "noor-data");
    try {
      if (!fs.existsSync(fallback)) fs.mkdirSync(fallback, { recursive: true });
    } catch {
      /* ignore */
    }
    return fallback;
  }
}

const DATA_DIR = resolveDataDir();
const DB_FILE = path.join(DATA_DIR, "db.json");
const DAY = 86_400_000;

export const AVATAR_COLORS = [
  "bg-burg",
  "bg-lav-deep",
  "bg-sun-deep",
  "bg-blush-deep",
  "bg-forest-soft",
  "bg-sage",
];

interface DbSchema {
  users: StoredUser[];
  userData: Record<string, UserData>;
  sessions: Record<string, SessionRecord>;
  resets: Record<string, ResetRecord>;
  recitationHistory: Record<string, RecitationHistoryEntry[]>;
}

const g = globalThis as unknown as { __noorDb?: DbSchema };

export function todayKey(ts = Date.now()): string {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function getDefaultAchievements(): Achievement[] {
  return [
    { id: "first_ayah", name: "First Ayah", description: "Read your first ayah", icon: "📖", progress: 0, target: 1 },
    { id: "first_surah", name: "First Surah", description: "Complete reading a surah", icon: "📚", progress: 0, target: 1 },
    { id: "streak_7", name: "7-Day Streak", description: "Maintain a 7-day learning streak", icon: "🔥", progress: 0, target: 7 },
    { id: "streak_30", name: "30-Day Streak", description: "Maintain a 30-day learning streak", icon: "⭐", progress: 0, target: 30 },
    { id: "memorize_10", name: "Memorize 10 Ayahs", description: "Memorize 10 ayahs", icon: "🧠", progress: 0, target: 10 },
    { id: "memorize_50", name: "Memorize 50 Ayahs", description: "Memorize 50 ayahs", icon: "💎", progress: 0, target: 50 },
    { id: "quiz_master", name: "Quiz Master", description: "Complete 10 quizzes with 80%+ accuracy", icon: "🎯", progress: 0, target: 10 },
    { id: "tajweed_beginner", name: "Tajweed Beginner", description: "Complete 3 tajweed lessons", icon: "✨", progress: 0, target: 3 },
  ];
}

export function defaultSettings(): Settings {
  return {
    theme: "light",
    lang: "en",
    arabicSize: 34,
    reciter: "Alafasy_128kbps",
    speed: 1,
    showTranslation: true,
    autoPlay: true,
    micSensitivity: 1,
    noiseThreshold: 0.08,
  };
}

export function defaultGoals(): Goals {
  return { daily: 10, weeklyMem: 5, practice: 5, targetSurah: 1 };
}

export function defaultGamification(): Gamification {
  return {
    xp: 0,
    level: 1,
    streak: 0,
    longestStreak: 0,
    lastActiveDate: "",
    achievements: getDefaultAchievements(),
    totalMinutesLearned: 0,
    totalAyahsRead: 0,
    totalAyahsMemorized: 0,
  };
}

export function emptyUserData(): UserData {
  return {
    lastRead: null,
    readKeys: [],
    mem: {},
    sessions: [],
    bookmarks: [],
    notes: [],
    quiz: [],
    goals: defaultGoals(),
    settings: defaultSettings(),
    daily: {},
    diffWords: {},
    gamification: defaultGamification(),
  };
}

export function hashPassword(password: string, salt = crypto.randomBytes(16).toString("hex")): { hash: string; salt: string } {
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return { hash: derived, salt };
}

export function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  try {
    const derived = crypto.scryptSync(password, salt, 64);
    const expected = Buffer.from(storedHash, "hex");
    if (derived.length !== expected.length) return false;
    return crypto.timingSafeEqual(derived, expected);
  } catch {
    return false;
  }
}

export function toPublicUser(u: StoredUser): PublicUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    createdAt: u.createdAt,
    avatar: u.avatar,
  };
}

function loadDb(): DbSchema {
  if (g.__noorDb) return g.__noorDb;
  let db: DbSchema = { users: [], userData: {}, sessions: {}, resets: {}, recitationHistory: {} };
  try {
    if (fs.existsSync(DB_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(DB_FILE, "utf8")) as Partial<DbSchema>;
      db = {
        users: Array.isArray(parsed.users) ? parsed.users : [],
        userData: parsed.userData && typeof parsed.userData === "object" ? parsed.userData : {},
        sessions: parsed.sessions && typeof parsed.sessions === "object" ? parsed.sessions : {},
        resets: parsed.resets && typeof parsed.resets === "object" ? parsed.resets : {},
        recitationHistory:
          parsed.recitationHistory && typeof parsed.recitationHistory === "object" ? parsed.recitationHistory : {},
      };
    }
  } catch {
    db = { users: [], userData: {}, sessions: {}, resets: {}, recitationHistory: {} };
  }

  // Remove any legacy demo account and orphaned user data/sessions
  const removedIds = new Set(
    db.users
      .filter((u) => u.id === "demo_issa_noor" || u.email.toLowerCase() === "issa@noor.app")
      .map((u) => u.id)
  );
  removedIds.add("demo_issa_noor");

  db.users = db.users.filter((u) => !removedIds.has(u.id));
  const validUserIds = new Set(db.users.map((u) => u.id));

  for (const uid of Object.keys(db.userData)) {
    if (removedIds.has(uid) || !validUserIds.has(uid)) {
      delete db.userData[uid];
    }
  }
  for (const uid of Object.keys(db.recitationHistory)) {
    if (removedIds.has(uid) || !validUserIds.has(uid)) {
      delete db.recitationHistory[uid];
    }
  }
  for (const sid of Object.keys(db.sessions)) {
    if (removedIds.has(db.sessions[sid].userId) || !validUserIds.has(db.sessions[sid].userId)) {
      delete db.sessions[sid];
    }
  }

  g.__noorDb = db;
  persistDb(db);
  return db;
}

export function getDb(): DbSchema {
  return loadDb();
}

export function persistDb(db: DbSchema = loadDb()): void {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    const tmp = `${DB_FILE}.${process.pid}.${Date.now()}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(db), "utf8");
    fs.renameSync(tmp, DB_FILE);
  } catch {
    // Keep operating in-memory if filesystem write is restricted
  }
}

export function getUserRecitationHistory(
  userId: string,
  filter?: { surah?: number; ayah?: number }
): RecitationHistoryEntry[] {
  const db = getDb();
  const list = db.recitationHistory[userId] ?? [];
  if (!filter?.surah && !filter?.ayah) return list;
  return list.filter(
    (item) =>
      (!filter.surah || item.surah === filter.surah) &&
      (!filter.ayah || item.ayah === filter.ayah)
  );
}

export function appendRecitationHistory(userId: string, entry: RecitationHistoryEntry): void {
  const db = getDb();
  const list = db.recitationHistory[userId] ?? [];
  list.unshift(entry);
  if (list.length > 80) list.length = 80;
  db.recitationHistory[userId] = list;
  persistDb(db);
}

export function sanitizeUserData(input: unknown, fallback: UserData): UserData {
  if (!input || typeof input !== "object") return fallback;
  const raw = input as Partial<UserData>;
  const base = emptyUserData();
  return {
    lastRead:
      raw.lastRead && typeof raw.lastRead.s === "number" && typeof raw.lastRead.a === "number"
        ? { s: Math.max(1, Math.min(114, Math.floor(raw.lastRead.s))), a: Math.max(1, Math.floor(raw.lastRead.a)) }
        : fallback.lastRead,
    readKeys: Array.isArray(raw.readKeys) ? raw.readKeys.filter((k): k is string => typeof k === "string").slice(0, 7000) : fallback.readKeys,
    mem: raw.mem && typeof raw.mem === "object" && !Array.isArray(raw.mem) ? raw.mem : fallback.mem,
    sessions: Array.isArray(raw.sessions) ? raw.sessions.slice(0, 250) : fallback.sessions,
    bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks.slice(0, 1000) : fallback.bookmarks,
    notes: Array.isArray(raw.notes) ? raw.notes.slice(0, 1000) : fallback.notes,
    quiz: Array.isArray(raw.quiz) ? raw.quiz.slice(0, 100) : fallback.quiz,
    goals: {
      daily: typeof raw.goals?.daily === "number" ? Math.max(1, Math.min(100, raw.goals.daily)) : base.goals.daily,
      weeklyMem: typeof raw.goals?.weeklyMem === "number" ? Math.max(1, Math.min(100, raw.goals.weeklyMem)) : base.goals.weeklyMem,
      practice: typeof raw.goals?.practice === "number" ? Math.max(1, Math.min(100, raw.goals.practice)) : base.goals.practice,
      targetSurah: typeof raw.goals?.targetSurah === "number" ? Math.max(1, Math.min(114, raw.goals.targetSurah)) : base.goals.targetSurah,
    },
    settings: {
      theme: raw.settings?.theme === "dark" || raw.settings?.theme === "system" ? raw.settings.theme : "light",
      lang: raw.settings?.lang === "rw" || raw.settings?.lang === "ar" ? raw.settings.lang : "en",
      arabicSize: typeof raw.settings?.arabicSize === "number" ? Math.max(20, Math.min(64, raw.settings.arabicSize)) : 34,
      reciter: typeof raw.settings?.reciter === "string" && raw.settings.reciter.length < 80 ? raw.settings.reciter : base.settings.reciter,
      speed: typeof raw.settings?.speed === "number" ? Math.max(0.5, Math.min(2, raw.settings.speed)) : 1,
      showTranslation: typeof raw.settings?.showTranslation === "boolean" ? raw.settings.showTranslation : true,
      autoPlay: typeof raw.settings?.autoPlay === "boolean" ? raw.settings.autoPlay : true,
      micSensitivity:
        typeof raw.settings?.micSensitivity === "number" && Number.isFinite(raw.settings.micSensitivity)
          ? Math.round(Math.max(0.5, Math.min(2.5, raw.settings.micSensitivity)) * 100) / 100
          : 1,
      noiseThreshold:
        typeof raw.settings?.noiseThreshold === "number" && Number.isFinite(raw.settings.noiseThreshold)
          ? Math.round(Math.max(0.02, Math.min(0.4, raw.settings.noiseThreshold)) * 100) / 100
          : 0.08,
    },
    daily: raw.daily && typeof raw.daily === "object" && !Array.isArray(raw.daily) ? raw.daily : fallback.daily,
    diffWords: raw.diffWords && typeof raw.diffWords === "object" && !Array.isArray(raw.diffWords) ? raw.diffWords : fallback.diffWords,
    gamification:
      raw.gamification && typeof raw.gamification === "object"
        ? {
            ...base.gamification,
            ...raw.gamification,
            achievements: Array.isArray(raw.gamification.achievements)
              ? raw.gamification.achievements
              : base.gamification.achievements,
          }
        : fallback.gamification,
  };
}
