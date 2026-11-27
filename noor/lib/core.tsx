"use client";
/* ============================================================
   NOOR core engine — backend-authenticated user sessions,
   server-persisted per-user data store, spaced-repetition
   review, Arabic word matching, i18n and recitation audio.
   ============================================================ */
import { useSyncExternalStore } from "react";
import { ayahKey, pad3 } from "../data/quran";
import {
  deleteUserCloudData,
  ensureFirestoreProfile,
  firebaseSignOut,
  getFirebaseAuth,
  isFirebaseConfigured,
  loadFirestoreLearningState,
  loadFirestoreRecitationHistory,
  saveFirestoreLearningState,
  signInWithGooglePopup,
  testConnection,
  updateFirestoreProfile,
  waitForFirebaseAuthUser,
} from "./firebase";
import { translateKey, type Lang } from "./i18n";

export type { Lang };

/* ---------------- types ---------------- */

export interface Avatar {
  color: string;
  glyph: string;
}
export interface User {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  avatar: Avatar;
}

export interface MemRecord {
  attempts: number;
  success: number;
  failed: number;
  strength: number; // 0..100
  lastPracticed?: number;
  lastSuccess?: number;
  due?: number;
}
export interface SessionRec {
  id: string;
  ts: number;
  s: number;
  a: number;
  mode: "practice" | "memorize" | "review" | "word";
  recognized: number;
  total: number;
  words: ("ok" | "review")[];
  /** Attempt duration in milliseconds (0 for self-assessed / word drills). */
  durationMs?: number;
  /** True when the learner marked words manually (no speech recognition). */
  selfAssessed?: boolean;
  completionStatus?: "complete" | "partial";
  score?: number;
  analysis?: string;
}
export interface NoteRec {
  id: string;
  s: number;
  a: number;
  text: string;
  created: number;
  updated: number;
}
export interface BookmarkRec {
  s: number;
  a: number;
  ts: number;
  collection?: string; // Custom collection name
}
export interface QuizRec {
  id: string;
  ts: number;
  lesson: string;
  correct: number;
  total: number;
}
export interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  unlockedAt?: number;
  progress?: number; // 0-100
  target?: number;
}
export interface Gamification {
  xp: number;
  level: number;
  streak: number;
  longestStreak: number;
  lastActiveDate: string;
  achievements: Achievement[];
  totalMinutesLearned: number;
  totalAyahsRead: number;
  totalAyahsMemorized: number;
}
export interface Settings {
  theme: "light" | "dark" | "system";
  lang: "en" | "rw" | "ar";
  arabicSize: number; // px
  reciter: string;
  speed: number;
  showTranslation: boolean;
  autoPlay: boolean;
  micSensitivity: number; // 0.5..2.5 gain multiplier
  noiseThreshold: number; // 0.02..0.40 noise gate
}
export interface Goals {
  daily: number;
  weeklyMem: number;
  practice: number;
  targetSurah: number;
}
export interface UserData {
  lastRead: { s: number; a: number } | null;
  readKeys: string[];
  mem: Record<string, MemRecord>;
  sessions: SessionRec[];
  bookmarks: BookmarkRec[];
  notes: NoteRec[];
  quiz: QuizRec[];
  goals: Goals;
  settings: Settings;
  daily: Record<string, { read: string[]; practiced: string[] }>;
  diffWords: Record<string, number>;
  gamification: Gamification;
}

/* ---------------- storage helpers ---------------- */

const LS = {
  lang: "noor.lang.v1",
  theme: "noor.theme.v1",
  backupPrefix: "noor.backup.v1.",
};

function backupKey(email: string): string {
  return `${LS.backupPrefix}${email.trim().toLowerCase()}`;
}

function dataRichnessScore(d: UserData | null | undefined): number {
  if (!d) return 0;
  return (
    (d.readKeys?.length || 0) * 2 +
    Object.keys(d.mem || {}).length * 3 +
    (d.sessions?.length || 0) * 2 +
    (d.bookmarks?.length || 0) * 2 +
    (d.notes?.length || 0) * 3 +
    (d.quiz?.length || 0) * 2 +
    (d.gamification?.xp || 0)
  );
}

function writeLocalBackup(email: string, data: UserData, clientUpdatedAt = Date.now()) {
  if (!email) return;
  write(backupKey(email), { data, clientUpdatedAt });
}

function readLocalBackup(email: string): { data: UserData; clientUpdatedAt: number } | null {
  if (!email) return null;
  const raw = read<{ data?: UserData; clientUpdatedAt?: number } | null>(backupKey(email), null);
  if (!raw || !raw.data || !raw.data.goals || !raw.data.settings) return null;
  return {
    data: raw.data,
    clientUpdatedAt: typeof raw.clientUpdatedAt === "number" ? raw.clientUpdatedAt : 0,
  };
}

function mergeUserData(primary: UserData, secondary: UserData): UserData {
  const readSet = new Set([...(primary.readKeys || []), ...(secondary.readKeys || [])]);
  const mem: Record<string, MemRecord> = { ...(secondary.mem || {}) };
  for (const [k, v] of Object.entries(primary.mem || {})) {
    const prev = mem[k];
    if (!prev || v.attempts >= prev.attempts) mem[k] = v;
  }
  const sessMap = new Map<string, SessionRec>();
  [...(primary.sessions || []), ...(secondary.sessions || [])].forEach((s) => {
    if (s?.id && !sessMap.has(s.id)) sessMap.set(s.id, s);
  });
  const sessions = Array.from(sessMap.values()).sort((a, b) => b.ts - a.ts).slice(0, 250);

  const bmMap = new Map<string, BookmarkRec>();
  [...(primary.bookmarks || []), ...(secondary.bookmarks || [])].forEach((b) => {
    const k = `${b.s}:${b.a}`;
    if (!bmMap.has(k)) bmMap.set(k, b);
  });
  const bookmarks = Array.from(bmMap.values()).slice(0, 1000);

  const noteMap = new Map<string, NoteRec>();
  [...(primary.notes || []), ...(secondary.notes || [])].forEach((n) => {
    const k = `${n.s}:${n.a}`;
    const prev = noteMap.get(k);
    if (!prev || n.updated >= prev.updated) noteMap.set(k, n);
  });
  const notes = Array.from(noteMap.values()).slice(0, 1000);

  const quizMap = new Map<string, QuizRec>();
  [...(primary.quiz || []), ...(secondary.quiz || [])].forEach((q) => {
    if (q?.id && !quizMap.has(q.id)) quizMap.set(q.id, q);
  });
  const quiz = Array.from(quizMap.values()).sort((a, b) => b.ts - a.ts).slice(0, 100);

  const daily: Record<string, { read: string[]; practiced: string[] }> = { ...(secondary.daily || {}) };
  for (const [day, val] of Object.entries(primary.daily || {})) {
    const prev = daily[day] || { read: [], practiced: [] };
    daily[day] = {
      read: Array.from(new Set([...(val.read || []), ...(prev.read || [])])),
      practiced: Array.from(new Set([...(val.practiced || []), ...(prev.practiced || [])])),
    };
  }

  const diffWords: Record<string, number> = { ...(secondary.diffWords || {}) };
  for (const [w, count] of Object.entries(primary.diffWords || {})) {
    diffWords[w] = Math.max(count, diffWords[w] || 0);
  }

  const g1 = primary.gamification || defaultGamification();
  const g2 = secondary.gamification || defaultGamification();
  const gamification: Gamification = g1.xp >= g2.xp ? g1 : g2;

  return {
    lastRead: primary.lastRead ?? secondary.lastRead ?? null,
    readKeys: Array.from(readSet).slice(0, 7000),
    mem,
    sessions,
    bookmarks,
    notes,
    quiz,
    goals: primary.goals || secondary.goals,
    settings: primary.settings || secondary.settings,
    daily,
    diffWords,
    gamification,
  };
}

function read<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
function write(key: string, value: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* storage full / private mode — keep running in-memory */
  }
}

export const uid = (): string => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export const todayKey = (ts = Date.now()): string => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

/* ---------------- defaults ---------------- */

const defaultSettings = (): Settings => ({
  theme: (read<string>(LS.theme, "light") as Settings["theme"]) || "light",
  lang: (read<string>(LS.lang, "en") as Settings["lang"]) || "en",
  arabicSize: 34,
  reciter: "Alafasy_128kbps",
  speed: 1,
  showTranslation: true,
  autoPlay: true,
  micSensitivity: 1,
  noiseThreshold: 0.08,
});
const defaultGoals = (): Goals => ({ daily: 10, weeklyMem: 5, practice: 5, targetSurah: 1 });

const getDefaultAchievements = (): Achievement[] => [
  { id: "first_ayah", name: "First Ayah", description: "Read your first ayah", icon: "📖", progress: 0, target: 1 },
  { id: "first_surah", name: "First Surah", description: "Complete reading a surah", icon: "📚", progress: 0, target: 1 },
  { id: "streak_7", name: "7-Day Streak", description: "Maintain a 7-day learning streak", icon: "🔥", progress: 0, target: 7 },
  { id: "streak_30", name: "30-Day Streak", description: "Maintain a 30-day learning streak", icon: "⭐", progress: 0, target: 30 },
  { id: "memorize_10", name: "Memorize 10 Ayahs", description: "Memorize 10 ayahs", icon: "🧠", progress: 0, target: 10 },
  { id: "memorize_50", name: "Memorize 50 Ayahs", description: "Memorize 50 ayahs", icon: "💎", progress: 0, target: 50 },
  { id: "quiz_master", name: "Quiz Master", description: "Complete 10 quizzes with 80%+ accuracy", icon: "🎯", progress: 0, target: 10 },
  { id: "tajweed_beginner", name: "Tajweed Beginner", description: "Complete 3 tajweed lessons", icon: "✨", progress: 0, target: 3 },
];

const defaultGamification = (): Gamification => ({
  xp: 0,
  level: 1,
  streak: 0,
  longestStreak: 0,
  lastActiveDate: "",
  achievements: getDefaultAchievements(),
  totalMinutesLearned: 0,
  totalAyahsRead: 0,
  totalAyahsMemorized: 0,
});
const emptyData = (): UserData => ({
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
});

/* ---------------- store ---------------- */

export interface AppState {
  user: User | null;
  data: UserData | null;
  ready: boolean;
}

let state: AppState = { user: null, data: null, ready: false };
let memoryToken: string | null = null; // In-memory bearer fallback; primary session lives in HttpOnly cookie
let lastClientMutationTs = 0;
let cloudSyncReady = false;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}
function setState(next: AppState) {
  state = next;
  emit();
}

export function isCloudSyncActive(): boolean {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return false;
  return Boolean(cloudSyncReady && getFirebaseAuth().currentUser?.emailVerified);
}

export function getAuthHeaders(): Record<string, string> {
  const headers: Record<string, string> = {
    "X-Requested-With": "XMLHttpRequest",
  };
  if (memoryToken) {
    headers["Authorization"] = `Bearer ${memoryToken}`;
  }
  return headers;
}

async function apiFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const mergedHeaders = {
    "Content-Type": "application/json",
    ...getAuthHeaders(),
    ...(init.headers as Record<string, string> | undefined),
  };
  return fetch(url, {
    ...init,
    credentials: "include",
    headers: mergedHeaders,
  });
}

async function syncCloudHistoryToServer() {
  try {
    const entries = await loadFirestoreRecitationHistory();
    if (entries.length > 0) {
      await apiFetch("/api/recitation/history", {
        method: "POST",
        body: JSON.stringify({ entries }),
      }).catch(() => {});
    }
  } catch {
    /* surface only on explicit Firestore permission error if needed */
  }
}

async function reconcileCloudAndServer(serverUser: User, serverData: UserData): Promise<{ user: User; data: UserData }> {
  let finalUser = serverUser;
  let finalData = serverData;
  const localSnap = readLocalBackup(serverUser.email);

  const fbUser = getFirebaseAuth().currentUser;
  if (fbUser && fbUser.emailVerified && isFirebaseConfigured()) {
    cloudSyncReady = true;
    const cloudProfile = await ensureFirestoreProfile(serverUser);
    if (cloudProfile) {
      finalUser = cloudProfile;
    }

    const cloudState = await loadFirestoreLearningState();
    if (cloudState) {
      const cloudRich = dataRichnessScore(cloudState.data);
      const serverRich = dataRichnessScore(serverData);
      const localRich = dataRichnessScore(localSnap?.data);

      // Prefer whichever has newer timestamp OR strictly richer progress if server/cloud reset
      const candidates: Array<{ data: UserData; ts: number; rich: number }> = [
        { data: cloudState.data, ts: cloudState.clientUpdatedAt, rich: cloudRich },
        { data: serverData, ts: 0, rich: serverRich },
      ];
      if (localSnap) {
        candidates.push({ data: localSnap.data, ts: localSnap.clientUpdatedAt, rich: localRich });
      }
      candidates.sort((a, b) => (b.ts !== a.ts ? b.ts - a.ts : b.rich - a.rich));
      const primary = candidates[0];
      const secondary = candidates[1];

      finalData = secondary && secondary.rich > 0 ? mergeUserData(primary.data, secondary.data) : primary.data;
      lastClientMutationTs = Math.max(Date.now(), primary.ts);

      if (dataRichnessScore(finalData) > cloudRich || (localSnap && localSnap.clientUpdatedAt > cloudState.clientUpdatedAt)) {
        await saveFirestoreLearningState(finalData, lastClientMutationTs);
      }
      if (dataRichnessScore(finalData) > serverRich) {
        await apiFetch("/api/user/data", {
          method: "PUT",
          body: JSON.stringify({ data: finalData }),
        }).catch(() => {});
      }
    } else {
      // First time seeding Firestore for this Firebase user
      if (localSnap && dataRichnessScore(localSnap.data) > dataRichnessScore(serverData)) {
        finalData = mergeUserData(localSnap.data, serverData);
      }
      lastClientMutationTs = Date.now();
      await saveFirestoreLearningState(finalData, lastClientMutationTs);
      await apiFetch("/api/user/data", {
        method: "PUT",
        body: JSON.stringify({ data: finalData }),
      }).catch(() => {});
    }

    await syncCloudHistoryToServer();
  } else if (localSnap && dataRichnessScore(localSnap.data) > dataRichnessScore(serverData)) {
    finalData = mergeUserData(localSnap.data, serverData);
    await apiFetch("/api/user/data", {
      method: "PUT",
      body: JSON.stringify({ data: finalData }),
    }).catch(() => {});
  }

  writeLocalBackup(finalUser.email, finalData, lastClientMutationTs || Date.now());
  return { user: finalUser, data: finalData };
}

let bootPromise: Promise<void> | null = null;
export function bootSession(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (bootPromise) return bootPromise;
  bootPromise = (async () => {
    void testConnection();
    let serverUser: User | null = null;
    let serverData: UserData | null = null;

    try {
      const res = await apiFetch("/api/auth/me", { method: "GET" });
      if (res.ok) {
        const json = (await res.json()) as { user?: User | null; data?: UserData | null };
        if (json.user && json.data) {
          serverUser = json.user;
          serverData = json.data;
        }
      }
    } catch {
      /* offline or server unavailable */
    }

    const fbUser = await waitForFirebaseAuthUser();

    // If server restarted/deployed and lost volatile session cookie, seamlessly re-mint session via Firebase Auth
    if ((!serverUser || !serverData) && fbUser) {
      try {
        const idToken = await fbUser.getIdToken();
        const res = await apiFetch("/api/auth/firebase", {
          method: "POST",
          body: JSON.stringify({ idToken }),
        });
        if (res.ok) {
          const json = (await res.json()) as { ok?: boolean; user?: User; data?: UserData; token?: string };
          if (json.ok && json.user && json.data) {
            memoryToken = json.token ?? null;
            serverUser = json.user;
            serverData = json.data;
          }
        }
      } catch {
        /* fallback below */
      }
    }

    if (serverUser && serverData) {
      const reconciled = await reconcileCloudAndServer(serverUser, serverData);
      if (reconciled.data.settings?.lang) write(LS.lang, reconciled.data.settings.lang);
      if (reconciled.data.settings?.theme) write(LS.theme, reconciled.data.settings.theme);
      setState({ user: reconciled.user, data: reconciled.data, ready: true });
      return;
    }

    // Offline fallback when Firebase Auth user is signed in locally
    if (fbUser && fbUser.emailVerified && isFirebaseConfigured()) {
      cloudSyncReady = true;
      const fallbackUser: User = {
        id: `fb_${fbUser.uid.slice(0, 18)}`,
        name: fbUser.displayName || fbUser.email?.split("@")[0] || "Noor Learner",
        email: fbUser.email || `${fbUser.uid}@firebase.noor.local`,
        createdAt: Date.now(),
        avatar: {
          color: "bg-burg",
          glyph: (fbUser.displayName?.[0] || fbUser.email?.[0] || "N").toUpperCase(),
        },
      };
      try {
        const reconciled = await reconcileCloudAndServer(fallbackUser, emptyData());
        if (reconciled.data.settings?.lang) write(LS.lang, reconciled.data.settings.lang);
        if (reconciled.data.settings?.theme) write(LS.theme, reconciled.data.settings.theme);
        setState({ user: reconciled.user, data: reconciled.data, ready: true });
        return;
      } catch {
        /* fall through */
      }
    }

    setState({ user: null, data: null, ready: true });
  })();
  return bootPromise;
}

export const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};
export const getState = (): AppState => state;

export function useApp(): AppState {
  return useSyncExternalStore(subscribe, getState, getState);
}

let syncTimer: ReturnType<typeof setTimeout> | null = null;
function scheduleServerSync(data: UserData) {
  if (typeof window === "undefined" || !state.user) return;
  const email = state.user.email;
  const mutationTs = Date.now();
  lastClientMutationTs = mutationTs;
  writeLocalBackup(email, data, mutationTs);

  if (syncTimer) clearTimeout(syncTimer);
  syncTimer = setTimeout(() => {
    syncTimer = null;
    apiFetch("/api/user/data", {
      method: "PUT",
      body: JSON.stringify({ data }),
    }).catch(() => {});

    if (isCloudSyncActive()) {
      void saveFirestoreLearningState(data, mutationTs).catch((err) => {
        console.error(err);
      });
    }
  }, 250);
}

function mutateData(fn: (d: UserData) => void) {
  if (!state.user || !state.data) return;
  const d = JSON.parse(JSON.stringify(state.data)) as UserData;
  fn(d);
  setState({ ...state, data: d });
  scheduleServerSync(d);
}

/* ---------------- auth ---------------- */

export async function register(
  name: string,
  email: string,
  pass: string,
  opts?: { goal?: number; target?: number }
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await apiFetch("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, pass, goal: opts?.goal, target: opts?.target }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; user?: User; data?: UserData; token?: string };
    if (!res.ok || !json.ok || !json.user || !json.data) {
      return { ok: false, error: json.error || "Registration failed." };
    }
    memoryToken = json.token ?? null;
    const localSnap = readLocalBackup(json.user.email);
    const merged = localSnap && dataRichnessScore(localSnap.data) > dataRichnessScore(json.data)
      ? mergeUserData(localSnap.data, json.data)
      : json.data;
    writeLocalBackup(json.user.email, merged, Date.now());
    if (merged !== json.data) {
      void apiFetch("/api/user/data", { method: "PUT", body: JSON.stringify({ data: merged }) }).catch(() => {});
    }
    setState({ user: json.user, data: merged, ready: true });
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}

export async function login(email: string, pass: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await apiFetch("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, pass }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; user?: User; data?: UserData; token?: string };
    if (!res.ok || !json.ok || !json.user || !json.data) {
      return { ok: false, error: json.error || "Login failed." };
    }
    memoryToken = json.token ?? null;
    const localSnap = readLocalBackup(json.user.email);
    const merged = localSnap && dataRichnessScore(localSnap.data) > dataRichnessScore(json.data)
      ? mergeUserData(localSnap.data, json.data)
      : json.data;
    writeLocalBackup(json.user.email, merged, Date.now());
    if (merged !== json.data) {
      void apiFetch("/api/user/data", { method: "PUT", body: JSON.stringify({ data: merged }) }).catch(() => {});
    }
    setState({ user: json.user, data: merged, ready: true });
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}

export async function firebaseGoogleLogin(opts?: { goal?: number; target?: number }): Promise<{ ok: boolean; error?: string }> {
  try {
    const priorData = state.data ? (JSON.parse(JSON.stringify(state.data)) as UserData) : null;
    const cred = await signInWithGooglePopup();
    const idToken = await cred.user.getIdToken();
    const res = await apiFetch("/api/auth/firebase", {
      method: "POST",
      body: JSON.stringify({ idToken, goal: opts?.goal, target: opts?.target }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; user?: User; data?: UserData; token?: string };
    if (!res.ok || !json.ok || !json.user || !json.data) {
      return { ok: false, error: json.error || "Google sign-in failed." };
    }
    memoryToken = json.token ?? null;
    const seededData = priorData && dataRichnessScore(priorData) > 0 ? mergeUserData(priorData, json.data) : json.data;
    const reconciled = await reconcileCloudAndServer(json.user, seededData);
    if (reconciled.data.settings?.lang) write(LS.lang, reconciled.data.settings.lang);
    if (reconciled.data.settings?.theme) write(LS.theme, reconciled.data.settings.theme);
    setState({ user: reconciled.user, data: reconciled.data, ready: true });
    return { ok: true };
  } catch (err) {
    const code = (err as { code?: string })?.code || "";
    if (code === "auth/popup-closed-by-user") {
      return { ok: false, error: "Sign-in window was closed before completing." };
    }
    if (code === "auth/popup-blocked") {
      return { ok: false, error: "Sign-in popup was blocked by your browser. Please allow popups and try again." };
    }
    if (code === "auth/unauthorized-domain") {
      return { ok: false, error: "Add this preview domain to Authorized Domains in Firebase Authentication settings." };
    }
    return { ok: false, error: "Google sign-in failed — please try again." };
  }
}

export async function logout(): Promise<void> {
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  cloudSyncReady = false;
  await firebaseSignOut();
  try {
    await apiFetch("/api/auth/logout", { method: "POST", body: JSON.stringify({}) });
  } catch {
    /* ignore */
  }
  memoryToken = null;
  setState({ user: null, data: null, ready: true });
}

export async function requestReset(email: string): Promise<{ ok: boolean; code?: string; error?: string }> {
  try {
    const res = await apiFetch("/api/auth/reset-request", {
      method: "POST",
      body: JSON.stringify({ email }),
    });
    const json = (await res.json()) as { ok?: boolean; code?: string; error?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || "Could not send code." };
    }
    return { ok: true, code: json.code };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}

export async function doReset(email: string, code: string, newPass: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await apiFetch("/api/auth/reset-confirm", {
      method: "POST",
      body: JSON.stringify({ email, code, newPass }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || "Reset failed." };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}

export async function changePassword(current: string, next: string): Promise<{ ok: boolean; error?: string }> {
  if (!state.user) return { ok: false, error: "Not signed in." };
  try {
    const res = await apiFetch("/api/auth/change-password", {
      method: "POST",
      body: JSON.stringify({ current, next }),
    });
    const json = (await res.json()) as { ok?: boolean; error?: string; token?: string };
    if (!res.ok || !json.ok) {
      return { ok: false, error: json.error || "Could not change password." };
    }
    if (json.token) memoryToken = json.token;
    return { ok: true };
  } catch {
    return { ok: false, error: "Network error — please try again." };
  }
}

export async function deleteAccount(): Promise<void> {
  if (!state.user) return;
  const email = state.user.email;
  if (syncTimer) {
    clearTimeout(syncTimer);
    syncTimer = null;
  }
  if (isCloudSyncActive()) {
    try {
      await deleteUserCloudData();
    } catch {
      /* continue with server/local deletion */
    }
  }
  cloudSyncReady = false;
  await firebaseSignOut();
  try {
    await apiFetch("/api/user/account", { method: "DELETE" });
  } catch {
    /* ignore */
  }
  if (typeof window !== "undefined" && email) {
    try {
      localStorage.removeItem(backupKey(email));
    } catch {
      /* ignore */
    }
  }
  memoryToken = null;
  setState({ user: null, data: null, ready: true });
}

export async function patchProfile(patch: Partial<Pick<User, "name">> & { avatar?: Partial<Avatar> }): Promise<void> {
  if (!state.user) return;
  const optimistic: User = {
    ...state.user,
    ...(patch.name !== undefined ? { name: patch.name } : {}),
    ...(patch.avatar ? { avatar: { ...state.user.avatar, ...patch.avatar } } : {}),
  };
  setState({ ...state, user: optimistic });
  if (isCloudSyncActive()) {
    void updateFirestoreProfile({
      name: optimistic.name,
      avatarColor: optimistic.avatar.color,
      avatarGlyph: optimistic.avatar.glyph,
    }).catch((err) => {
      console.error(err);
    });
  }
  try {
    const res = await apiFetch("/api/user/profile", {
      method: "PATCH",
      body: JSON.stringify(patch),
    });
    if (res.ok) {
      const json = (await res.json()) as { user?: User };
      if (json.user) {
        setState({ ...state, user: json.user });
      }
    }
  } catch {
    /* keep optimistic state */
  }
}

export async function exportUserBackupJson(): Promise<string> {
  let recitationHistory: unknown[] = [];
  if (isCloudSyncActive()) {
    try {
      recitationHistory = await loadFirestoreRecitationHistory();
    } catch {
      recitationHistory = [];
    }
  }
  if (recitationHistory.length === 0) {
    try {
      const res = await apiFetch("/api/recitation/history", { method: "GET" });
      if (res.ok) {
        const json = (await res.json()) as { entries?: unknown[] };
        if (Array.isArray(json.entries)) recitationHistory = json.entries;
      }
    } catch {
      /* ignore */
    }
  }
  return JSON.stringify(
    {
      format: "noor-backup-v1",
      exportedAt: new Date().toISOString(),
      user: state.user,
      data: state.data,
      recitationHistory,
    },
    null,
    2
  );
}

export async function importUserBackupJson(rawJson: string): Promise<{ ok: boolean; error?: string }> {
  if (!state.user || !state.data) {
    return { ok: false, error: "Please sign in first to restore a backup." };
  }
  let parsed: { format?: string; data?: UserData; recitationHistory?: unknown[] };
  try {
    parsed = JSON.parse(rawJson) as { format?: string; data?: UserData; recitationHistory?: unknown[] };
  } catch {
    return { ok: false, error: "Invalid backup JSON file." };
  }
  if (!parsed || !parsed.data || typeof parsed.data !== "object" || !parsed.data.goals || !parsed.data.settings) {
    return { ok: false, error: "Backup file does not contain valid Noor learning data." };
  }
  const merged = mergeUserData(parsed.data, state.data);
  const ts = Date.now();
  lastClientMutationTs = ts;
  writeLocalBackup(state.user.email, merged, ts);
  if (merged.settings?.lang) write(LS.lang, merged.settings.lang);
  if (merged.settings?.theme) write(LS.theme, merged.settings.theme);
  setState({ ...state, data: merged });

  await apiFetch("/api/user/data", {
    method: "PUT",
    body: JSON.stringify({ data: merged }),
  }).catch(() => {});

  if (Array.isArray(parsed.recitationHistory) && parsed.recitationHistory.length > 0) {
    await apiFetch("/api/recitation/history", {
      method: "POST",
      body: JSON.stringify({ entries: parsed.recitationHistory }),
    }).catch(() => {});
  }

  if (isCloudSyncActive()) {
    await saveFirestoreLearningState(merged, ts);
  }
  return { ok: true };
}

/* ---------------- data actions ---------------- */

export const patchSettings = (patch: Partial<Settings>) => {
  if (patch.lang) write(LS.lang, patch.lang);
  if (patch.theme) write(LS.theme, patch.theme);
  mutateData((d) => Object.assign(d.settings, patch));
};
export const patchGoals = (patch: Partial<Goals>) => mutateData((d) => Object.assign(d.goals, patch));

export function setLastRead(s: number, a: number) {
  mutateData((d) => {
    d.lastRead = { s, a };
  });
}

export function markAyahRead(s: number, a: number) {
  mutateData((d) => {
    const key = ayahKey(s, a);
    if (!d.readKeys.includes(key)) d.readKeys.push(key);
    const tk = todayKey();
    d.daily[tk] = d.daily[tk] || { read: [], practiced: [] };
    if (!d.daily[tk].read.includes(key)) d.daily[tk].read.push(key);
    d.lastRead = { s, a };
    
    // Update gamification
    updateGamification(d, 0);
  });
}

export function isBookmarked(s: number, a: number): boolean {
  return !!state.data?.bookmarks.some((b) => b.s === s && b.a === a);
}

export function toggleBookmark(s: number, a: number) {
  mutateData((d) => {
    const i = d.bookmarks.findIndex((b) => b.s === s && b.a === a);
    if (i >= 0) d.bookmarks.splice(i, 1);
    else d.bookmarks.unshift({ s, a, ts: Date.now() });
  });
}

export function upsertNote(s: number, a: number, text: string) {
  mutateData((d) => {
    const existing = d.notes.find((n) => n.s === s && n.a === a);
    if (existing) {
      existing.text = text;
      existing.updated = Date.now();
    } else {
      d.notes.unshift({ id: uid(), s, a, text, created: Date.now(), updated: Date.now() });
    }
  });
}
export function deleteNote(id: string) {
  mutateData((d) => {
    d.notes = d.notes.filter((n) => n.id !== id);
  });
}

export function recordQuiz(lesson: string, correct: number, total: number) {
  mutateData((d) => {
    d.quiz.unshift({ id: uid(), ts: Date.now(), lesson, correct, total });
    if (d.quiz.length > 100) d.quiz.length = 100;
    
    // Award XP based on quiz performance
    const accuracy = total > 0 ? correct / total : 0;
    const xpGain = Math.round(20 * accuracy); // Up to 20 XP per quiz
    d.gamification.xp += xpGain;
    d.gamification.level = Math.floor(d.gamification.xp / 100) + 1;
    
    // Update streak
    updateGamification(d, 0);
  });
}

const DAY = 86400000;
const intervalDays = (strength: number): number =>
  strength < 40 ? 1 : strength < 60 ? 2 : strength < 80 ? 4 : strength < 95 ? 7 : 14;

/** Core learning event: a recitation attempt with per-word outcomes. */
export function recordPractice(opts: {
  s: number;
  a: number;
  mode: SessionRec["mode"];
  words: ("ok" | "review")[];
  rawWords?: string[];
  durationMs?: number;
  selfAssessed?: boolean;
  completionStatus?: "complete" | "partial";
  score?: number;
  analysis?: string;
}) {
  mutateData((d) => {
    const key = ayahKey(opts.s, opts.a);
    const total = opts.words.length;
    const recognized = opts.words.filter((w) => w === "ok").length;
    const ratio = total ? recognized / total : 0;
    const success = ratio >= 0.75 || (opts.score !== undefined && opts.score >= 75);
    const rec: MemRecord = d.mem[key] || { attempts: 0, success: 0, failed: 0, strength: 0 };
    rec.attempts += 1;
    rec.lastPracticed = Date.now();
    if (success) {
      rec.success += 1;
      rec.lastSuccess = Date.now();
      rec.strength = Math.min(100, Math.round(rec.strength + 10 + ratio * 12));
      rec.due = Date.now() + intervalDays(rec.strength) * DAY;
    } else {
      rec.failed += 1;
      rec.strength = Math.max(0, rec.strength - 18);
      rec.due = Date.now() + DAY / 2;
    }
    d.mem[key] = rec;
    // difficult words
    if (opts.rawWords) {
      opts.words.forEach((w, i) => {
        if (w === "review" && opts.rawWords![i]) {
          const n = normalizeAr(opts.rawWords![i]);
          d.diffWords[n] = (d.diffWords[n] || 0) + 1;
        }
      });
    }
    // session log (learning statistics only — never raw audio)
    d.sessions.unshift({
      id: uid(),
      ts: Date.now(),
      s: opts.s,
      a: opts.a,
      mode: opts.mode,
      recognized,
      total,
      words: opts.words,
      durationMs: opts.durationMs ?? 0,
      selfAssessed: opts.selfAssessed,
      completionStatus: opts.completionStatus ?? (success ? "complete" : "partial"),
      score: opts.score,
      analysis: opts.analysis,
    });
    if (d.sessions.length > 250) d.sessions.length = 250;
    // daily stats
    const tk = todayKey();
    d.daily[tk] = d.daily[tk] || { read: [], practiced: [] };
    if (!d.daily[tk].practiced.includes(key)) d.daily[tk].practiced.push(key);
    
    // Update gamification
    updateGamification(d, opts.durationMs ?? 0);
  });
}

/* ---------------- gamification helpers ---------------- */

function updateGamification(d: UserData, durationMs: number) {
  const today = todayKey();
  const g = d.gamification;
  
  // Update streak
  if (g.lastActiveDate !== today) {
    const yesterday = new Date(Date.now() - DAY);
    const yesterdayKey = todayKey(yesterday.getTime());
    
    if (g.lastActiveDate === yesterdayKey) {
      g.streak += 1;
      g.longestStreak = Math.max(g.longestStreak, g.streak);
    } else if (g.lastActiveDate !== today) {
      g.streak = 1;
    }
    g.lastActiveDate = today;
  }
  
  // Add XP for practice
  const xpGain = Math.round(10 + (durationMs / 60000) * 2); // 10 XP base + 2 XP per minute
  g.xp += xpGain;
  
  // Update level (every 100 XP = 1 level)
  g.level = Math.floor(g.xp / 100) + 1;
  
  // Update total minutes
  g.totalMinutesLearned += Math.round(durationMs / 60000);
  
  // Update total ayahs read
  g.totalAyahsRead = d.readKeys.length;
  
  // Update total ayahs memorized
  g.totalAyahsMemorized = Object.values(d.mem).filter(m => m.strength >= 80).length;
  
  // Check and update achievements
  updateAchievements(d);
}

function updateAchievements(d: UserData) {
  const g = d.gamification;
  const now = Date.now();
  
  g.achievements.forEach(ach => {
    if (ach.unlockedAt) return; // Already unlocked
    
    switch (ach.id) {
      case "first_ayah":
        ach.progress = Math.min(100, (d.readKeys.length / ach.target!) * 100);
        if (d.readKeys.length >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "first_surah":
        // Check if any surah is fully read
        const surahsRead = new Set(d.readKeys.map(k => parseInt(k.split(":")[0])));
        ach.progress = Math.min(100, (surahsRead.size / ach.target!) * 100);
        if (surahsRead.size >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "streak_7":
        ach.progress = Math.min(100, (g.streak / ach.target!) * 100);
        if (g.streak >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "streak_30":
        ach.progress = Math.min(100, (g.streak / ach.target!) * 100);
        if (g.streak >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "memorize_10":
        ach.progress = Math.min(100, (g.totalAyahsMemorized / ach.target!) * 100);
        if (g.totalAyahsMemorized >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "memorize_50":
        ach.progress = Math.min(100, (g.totalAyahsMemorized / ach.target!) * 100);
        if (g.totalAyahsMemorized >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "quiz_master":
        const highScoreQuizzes = d.quiz.filter(q => (q.correct / q.total) >= 0.8).length;
        ach.progress = Math.min(100, (highScoreQuizzes / ach.target!) * 100);
        if (highScoreQuizzes >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
      case "tajweed_beginner":
        const tajweedLessons = d.quiz.filter(q => q.lesson.startsWith("tajweed_")).length;
        ach.progress = Math.min(100, (tajweedLessons / ach.target!) * 100);
        if (tajweedLessons >= ach.target!) {
          ach.unlockedAt = now;
          ach.progress = 100;
        }
        break;
    }
  });
}

export function addXP(amount: number) {
  mutateData((d) => {
    d.gamification.xp += amount;
    d.gamification.level = Math.floor(d.gamification.xp / 100) + 1;
  });
}

/* ---------------- derived stats ---------------- */

export function todayActivity(d: UserData | null): { read: number; practiced: number; goal: number } {
  if (!d) return { read: 0, practiced: 0, goal: 10 };
  const t = d.daily[todayKey()] || { read: [], practiced: [] };
  return { read: t.read.length, practiced: t.practiced.length, goal: d.goals.daily };
}

export function streak(d: UserData | null): number {
  if (!d) return 0;
  let count = 0;
  let cursor = Date.now();
  const active = (ts: number) => {
    const rec = d.daily[todayKey(ts)];
    return !!rec && rec.read.length + rec.practiced.length > 0;
  };
  if (!active(cursor)) cursor -= DAY; // today not started yet — keep yesterday's streak alive
  while (active(cursor)) {
    count++;
    cursor -= DAY;
  }
  return count;
}

export function memorizedCount(d: UserData | null): number {
  if (!d) return 0;
  return Object.values(d.mem).filter((m) => m.strength >= 80 && m.success > 0).length;
}

export interface QueueItem {
  s: number;
  a: number;
  rec: MemRecord;
}

export function reviewQueue(d: UserData | null): { attention: QueueItem[]; soon: QueueItem[]; strong: QueueItem[] } {
  const out = { attention: [] as QueueItem[], soon: [] as QueueItem[], strong: [] as QueueItem[] };
  if (!d) return out;
  const now = Date.now();
  Object.entries(d.mem).forEach(([key, rec]) => {
    if (rec.attempts === 0) return;
    const [s, a] = key.split(":").map(Number);
    const due = rec.due ?? now;
    if (due <= now) (rec.strength < 60 ? out.attention : out.soon).push({ s, a, rec });
    else if (due <= now + 3 * DAY) out.soon.push({ s, a, rec });
    else out.strong.push({ s, a, rec });
  });
  out.attention.sort((x, y) => (x.rec.due ?? 0) - (y.rec.due ?? 0));
  return out;
}

const RW_WEEKDAYS = ["Cyu", "Mbe", "Kab", "Gtu", "Kan", "Gtn", "Gtm"];

export function last7Days(d: UserData | null): { label: string; count: number }[] {
  const days: { label: string; count: number }[] = [];
  const lang = currentLang();
  for (let i = 6; i >= 0; i--) {
    const ts = Date.now() - i * DAY;
    const rec = d?.daily[todayKey(ts)];
    const dt = new Date(ts);
    const label =
      lang === "rw"
        ? RW_WEEKDAYS[dt.getDay()]
        : dt.toLocaleDateString(lang === "ar" ? "ar" : "en", { weekday: "short" }).slice(0, 2);
    days.push({
      label,
      count: rec ? rec.read.length + rec.practiced.length : 0,
    });
  }
  return days;
}

/* ---------------- Arabic matching ---------------- */

export function normalizeAr(s: string): string {
  return s
    .replace(/[\u064B-\u0652\u0670\u0640\u0610-\u061A\u06D6-\u06ED\u08F0-\u08FF\u0653-\u065F]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/[^\u0621-\u064A\s]/g, "")
    .trim();
}

function lev(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n;
  if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

function similarity(a: string, b: string): number {
  if (!a || !b) return 0;
  if (a === b) return 1;
  const dist = lev(a, b);
  return 1 - dist / Math.max(a.length, b.length);
}

/** Compare spoken transcript against the verified word sequence.
    Returns a state per target word plus the recognized text. */
export function matchWords(targetWords: string[], spoken: string): { states: ("ok" | "review")[]; matched: number } {
  const targets = targetWords.map(normalizeAr).filter(Boolean);
  const tokens = spoken.split(/\s+/).map(normalizeAr).filter(Boolean);
  const used = new Array(tokens.length).fill(false);
  const states = targets.map(() => "review" as "ok" | "review");
  let matched = 0;
  targets.forEach((tw, ti) => {
    let best = -1, bestScore = 0;
    for (let k = 0; k < tokens.length; k++) {
      if (used[k]) continue;
      const drift = Math.abs(k - ti);
      const score = similarity(tw, tokens[k]) - drift * 0.02;
      if (score > bestScore) {
        bestScore = score;
        best = k;
      }
    }
    if (best >= 0 && bestScore >= 0.72) {
      used[best] = true;
      states[ti] = "ok";
      matched++;
    }
  });
  return { states, matched };
}

/* ---------------- speech recognition ---------------- */

type SpeechRec = {
  start: () => void;
  stop: () => void;
  supported: boolean;
};

export function speechSupported(): boolean {
  const w = window as unknown as Record<string, unknown>;
  return !!(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function createRecognizer(handlers: {
  onInterim?: (text: string) => void;
  onFinal?: (text: string) => void;
  onEnd?: () => void;
  onError?: (e: string) => void;
}): SpeechRec {
  const w = window as unknown as Record<string, unknown>;
  const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => {
    lang: string;
    continuous: boolean;
    interimResults: boolean;
    onresult: ((e: { resultIndex: number; results: { [i: number]: { isFinal: boolean; 0: { transcript: string } }; length: number } }) => void) | null;
    onend: (() => void) | null;
    onerror: ((e: { error?: string }) => void) | null;
    start: () => void;
    stop: () => void;
  }) | undefined;
  if (!Ctor) return { start: () => {}, stop: () => {}, supported: false };
  const rec = new Ctor();
  rec.lang = "ar-SA";
  rec.continuous = true;
  rec.interimResults = true;
  rec.onresult = (e) => {
    let interim = "", final = "";
    for (let i = 0; i < e.results.length; i++) {
      const r = e.results[i];
      if (r.isFinal) final += r[0].transcript + " ";
      else interim += r[0].transcript + " ";
    }
    if (interim) handlers.onInterim?.(interim.trim());
    if (final) handlers.onFinal?.(final.trim());
  };
  rec.onend = () => handlers.onEnd?.();
  rec.onerror = (e) => handlers.onError?.(e.error || "unknown");
  return {
    start: () => {
      try {
        rec.start();
      } catch {
        /* already started */
      }
    },
    stop: () => {
      try {
        rec.stop();
      } catch {
        /* already stopped */
      }
    },
    supported: true,
  };
}

/* ---------------- recitation audio ---------------- */

export const RECITERS = [
  { id: "Alafasy_128kbps", name: "Mishary Rashid Alafasy" },
  { id: "Husary_128kbps", name: "Mahmoud Khalil Al-Husary" },
  { id: "Minshawy_Murattal_128kbps", name: "Mohamed Siddiq El-Minshawy" },
];

export const ayahAudioUrl = (reciter: string, s: number, a: number): string =>
  `https://everyayah.com/data/${reciter}/${pad3(s)}${pad3(a)}.mp3`;

/* ---------------- i18n & theme helpers ---------------- */

export function currentLang(): Lang {
  return (state.data?.settings.lang as Lang) ?? (read<string>(LS.lang, "en") as Lang) ?? "en";
}

export function t(key: string, lang?: Lang): string {
  const l = lang ?? currentLang();
  return translateKey(key, l);
}

export function setPublicLang(lang: Lang) {
  write(LS.lang, lang);
  if (state.data) {
    mutateData((d) => {
      d.settings.lang = lang;
    });
    return;
  }
  state = { ...state };
  emit();
}

export function currentTheme(): Settings["theme"] {
  return state.data?.settings.theme ?? (read<Settings["theme"]>(LS.theme, "light") || "light");
}

export function setPublicTheme(theme: Settings["theme"]) {
  write(LS.theme, theme);
  if (state.data) {
    mutateData((d) => {
      d.settings.theme = theme;
    });
    return;
  }
  state = { ...state };
  emit();
}
