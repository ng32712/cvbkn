"use client";
import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type Auth,
  type User as FirebaseUser,
  type UserCredential,
} from "firebase/auth";
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Firestore,
} from "firebase/firestore";
import firebaseConfig from "../../firebase-applet-config.json";
import type { User, UserData } from "./core";
import type { RecitationHistoryItem } from "./speech";

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

let appInstance: FirebaseApp | null = null;
let authInstance: Auth | null = null;
let dbInstance: Firestore | null = null;
let connectionTested = false;

export function isFirebaseConfigured(): boolean {
  return Boolean(
    firebaseConfig.projectId &&
      firebaseConfig.projectId !== "remixed-project-id" &&
      firebaseConfig.apiKey &&
      firebaseConfig.firestoreDatabaseId
  );
}

export function getFirebaseApp(): FirebaseApp {
  if (!appInstance) {
    appInstance = getApps().length ? getApp() : initializeApp(firebaseConfig);
  }
  return appInstance;
}

export function getFirebaseAuth(): Auth {
  if (!authInstance) {
    authInstance = getAuth(getFirebaseApp());
  }
  return authInstance;
}

export function getFirebaseDb(): Firestore {
  if (!dbInstance) {
    const app = getFirebaseApp();
    dbInstance = firebaseConfig.firestoreDatabaseId
      ? getFirestore(app, firebaseConfig.firestoreDatabaseId)
      : getFirestore(app);
  }
  return dbInstance;
}

export async function testConnection(): Promise<void> {
  if (typeof window === "undefined" || connectionTested || !isFirebaseConfigured()) return;
  connectionTested = true;
  try {
    const db = getFirebaseDb();
    await getDocFromServer(doc(db, "test", "connection"));
  } catch (error) {
    if (error instanceof Error && error.message.includes("the client is offline")) {
      console.error("Please check your Firebase configuration.");
    }
  }
}

export function handleFirestoreError(error: unknown, operationType: OperationType, path: string | null): never {
  const auth = isFirebaseConfigured() ? getFirebaseAuth() : null;
  const currentUser = auth?.currentUser ?? null;
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: currentUser?.uid,
      email: currentUser?.email,
      emailVerified: currentUser?.emailVerified,
      isAnonymous: currentUser?.isAnonymous,
      tenantId: currentUser?.tenantId,
      providerInfo:
        currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

/** Resolves once Firebase Auth finishes restoring any persisted IndexedDB browser session. */
export function waitForFirebaseAuthUser(timeoutMs = 2500): Promise<FirebaseUser | null> {
  if (typeof window === "undefined" || !isFirebaseConfigured()) return Promise.resolve(null);
  const auth = getFirebaseAuth();
  if (auth.currentUser) return Promise.resolve(auth.currentUser);
  return new Promise((resolve) => {
    let settled = false;
    const timer = window.setTimeout(() => {
      if (!settled) {
        settled = true;
        unsub();
        resolve(auth.currentUser);
      }
    }, timeoutMs);
    const unsub = onAuthStateChanged(
      auth,
      (user) => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          unsub();
          resolve(user);
        }
      },
      () => {
        if (!settled) {
          settled = true;
          clearTimeout(timer);
          unsub();
          resolve(null);
        }
      }
    );
  });
}

export async function signInWithGooglePopup(): Promise<UserCredential> {
  const auth = getFirebaseAuth();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  return signInWithPopup(auth, provider);
}

export async function firebaseSignOut(): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    await signOut(getFirebaseAuth());
  } catch {
    /* ignore if uninitialized */
  }
}

/* ---------------- Firestore serialization & sanitization ---------------- */

function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((v) => stripUndefined(v)) as unknown as T;
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, "_").slice(0, 128);
  return cleaned || "id";
}

function isVerifiedFirebaseUser(u: FirebaseUser | null): u is FirebaseUser {
  return Boolean(u && u.uid && u.emailVerified);
}

function buildValidatedLearningStatePayload(uid: string, data: UserData, clientUpdatedAt: number) {
  const cleanLastRead =
    data.lastRead && typeof data.lastRead.s === "number" && typeof data.lastRead.a === "number"
      ? {
          s: Math.max(1, Math.min(114, Math.trunc(data.lastRead.s))),
          a: Math.max(1, Math.trunc(data.lastRead.a)),
        }
      : null;

  return stripUndefined({
    ownerId: uid,
    lastRead: cleanLastRead,
    readKeys: Array.isArray(data.readKeys)
      ? data.readKeys.filter((k): k is string => typeof k === "string").slice(0, 7000)
      : [],
    mem: data.mem && typeof data.mem === "object" ? data.mem : {},
    sessions: Array.isArray(data.sessions) ? data.sessions.slice(0, 250) : [],
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks.slice(0, 1000) : [],
    notes: Array.isArray(data.notes) ? data.notes.slice(0, 1000) : [],
    quiz: Array.isArray(data.quiz) ? data.quiz.slice(0, 100) : [],
    goals: data.goals || { daily: 10, weeklyMem: 5, practice: 5, targetSurah: 1 },
    settings: data.settings || {
      theme: "light",
      lang: "en",
      arabicSize: 34,
      reciter: "Alafasy_128kbps",
      speed: 1,
      showTranslation: true,
      autoPlay: true,
      micSensitivity: 1,
      noiseThreshold: 0.08,
    },
    daily: data.daily && typeof data.daily === "object" ? data.daily : {},
    diffWords: data.diffWords && typeof data.diffWords === "object" ? data.diffWords : {},
    gamification: data.gamification,
    clientUpdatedAt: Math.max(0, Math.trunc(clientUpdatedAt)),
  });
}

/* ---------------- Firestore persistence API ---------------- */

export async function ensureFirestoreProfile(localUser?: User | null): Promise<User | null> {
  if (!isFirebaseConfigured()) return null;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return null;

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (snap.exists()) {
    const raw = snap.data() as {
      name?: string;
      email?: string;
      avatarColor?: string;
      avatarGlyph?: string;
    };
    return {
      id: localUser?.id || `fb_${uid.slice(0, 18)}`,
      name: (raw.name || localUser?.name || fbUser.displayName || "Noor Learner").slice(0, 80),
      email: (raw.email || localUser?.email || fbUser.email || `${uid}@firebase.noor.local`).slice(0, 160),
      createdAt: localUser?.createdAt || Date.now(),
      avatar: {
        color: raw.avatarColor || localUser?.avatar.color || "bg-burg",
        glyph: raw.avatarGlyph || localUser?.avatar.glyph || "N",
      },
    };
  }

  const name = (localUser?.name || fbUser.displayName || fbUser.email?.split("@")[0] || "Noor Learner")
    .trim()
    .slice(0, 80) || "Noor Learner";
  const email = (localUser?.email || fbUser.email || `${uid}@firebase.noor.local`).trim().slice(0, 160);
  const avatarColor = (localUser?.avatar?.color || "bg-burg").slice(0, 40);
  const avatarGlyph = (localUser?.avatar?.glyph || name[0] || "N").slice(0, 8).toUpperCase();

  try {
    await setDoc(ref, {
      uid,
      name,
      email,
      avatarColor,
      avatarGlyph,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    id: localUser?.id || `fb_${uid.slice(0, 18)}`,
    name,
    email,
    createdAt: localUser?.createdAt || Date.now(),
    avatar: { color: avatarColor, glyph: avatarGlyph },
  };
}

export async function updateFirestoreProfile(patch: {
  name?: string;
  avatarColor?: string;
  avatarGlyph?: string;
}): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return;

  await ensureFirestoreProfile();

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const path = `users/${uid}`;
  const ref = doc(db, "users", uid);

  const updates: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (typeof patch.name === "string" && patch.name.trim()) {
    updates.name = patch.name.trim().slice(0, 80);
  }
  if (typeof patch.avatarColor === "string" && patch.avatarColor.trim()) {
    updates.avatarColor = patch.avatarColor.trim().slice(0, 40);
  }
  if (typeof patch.avatarGlyph === "string" && patch.avatarGlyph.trim()) {
    updates.avatarGlyph = patch.avatarGlyph.trim().slice(0, 8);
  }

  try {
    await updateDoc(ref, updates);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadFirestoreLearningState(): Promise<{ data: UserData; clientUpdatedAt: number } | null> {
  if (!isFirebaseConfigured()) return null;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return null;

  await ensureFirestoreProfile();

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const path = `users/${uid}/state/main`;
  const ref = doc(db, "users", uid, "state", "main");

  let snap;
  try {
    snap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!snap.exists()) return null;
  const raw = snap.data() as Partial<UserData> & { clientUpdatedAt?: number };
  if (!raw || !raw.goals || !raw.settings || !raw.gamification) return null;

  const data: UserData = {
    lastRead: raw.lastRead ?? null,
    readKeys: Array.isArray(raw.readKeys) ? raw.readKeys : [],
    mem: raw.mem ?? {},
    sessions: Array.isArray(raw.sessions) ? raw.sessions : [],
    bookmarks: Array.isArray(raw.bookmarks) ? raw.bookmarks : [],
    notes: Array.isArray(raw.notes) ? raw.notes : [],
    quiz: Array.isArray(raw.quiz) ? raw.quiz : [],
    goals: raw.goals,
    settings: raw.settings,
    daily: raw.daily ?? {},
    diffWords: raw.diffWords ?? {},
    gamification: raw.gamification,
  };

  return {
    data,
    clientUpdatedAt: typeof raw.clientUpdatedAt === "number" ? raw.clientUpdatedAt : 0,
  };
}

export async function saveFirestoreLearningState(data: UserData, clientUpdatedAt = Date.now()): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return;

  await ensureFirestoreProfile();

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const path = `users/${uid}/state/main`;
  const ref = doc(db, "users", uid, "state", "main");
  const fullPayload = buildValidatedLearningStatePayload(uid, data, clientUpdatedAt);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (!existingSnap.exists()) {
    try {
      await setDoc(ref, {
        ...fullPayload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, path);
    }
    return;
  }

  const { ownerId: _ignoredOwner, ...mutableFields } = fullPayload;
  void _ignoredOwner;
  try {
    await updateDoc(ref, {
      ...mutableFields,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function saveFirestoreRecitationEntry(entry: RecitationHistoryItem): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return;

  await ensureFirestoreProfile();

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const entryId = sanitizeId(entry.id || `${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  const path = `users/${uid}/recitationHistory/${entryId}`;
  const ref = doc(db, "users", uid, "recitationHistory", entryId);

  const clampPct = (n: number) => Math.max(0, Math.min(100, Math.round(Number(n) || 0)));

  const docData = stripUndefined({
    ownerId: uid,
    entryId,
    ts: typeof entry.ts === "number" ? Math.trunc(entry.ts) : Date.now(),
    surah: Math.max(1, Math.min(114, Math.trunc(entry.surah || 1))),
    ayah: Math.max(1, Math.min(286, Math.trunc(entry.ayah || 1))),
    mode: String(entry.mode || "practice").slice(0, 32) || "practice",
    durationMs: Math.max(0, Math.min(600_000, Math.trunc(entry.durationMs || 0))),
    score: clampPct(entry.score),
    accuracyScore: clampPct(entry.accuracyScore),
    pronunciationScore: clampPct(entry.pronunciationScore),
    fluencyScore: clampPct(entry.fluencyScore),
    tajweedScore: clampPct(entry.tajweedScore),
    transcript: String(entry.transcript || "").slice(0, 4000),
    analysis: String(entry.analysis || "").slice(0, 4000),
    strengths: Array.isArray(entry.strengths) ? entry.strengths.map(String).slice(0, 20) : [],
    improvements: Array.isArray(entry.improvements) ? entry.improvements.map(String).slice(0, 20) : [],
    tajweedObservations: Array.isArray(entry.tajweedObservations) ? entry.tajweedObservations.slice(0, 30) : [],
    pacing: entry.pacing || { wordsPerMinute: 0, label: "steady", tip: "" },
    voiceResponseText: String(entry.voiceResponseText || "").slice(0, 2000),
    wordFeedback: Array.isArray(entry.wordFeedback) ? entry.wordFeedback.slice(0, 400) : [],
    createdAt: serverTimestamp(),
  });

  try {
    await setDoc(ref, docData);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadFirestoreRecitationHistory(filter?: {
  surah?: number;
  ayah?: number;
}): Promise<RecitationHistoryItem[]> {
  if (!isFirebaseConfigured()) return [];
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return [];

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const path = `users/${uid}/recitationHistory`;
  const q = query(collection(db, "users", uid, "recitationHistory"), where("ownerId", "==", uid));

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }

  const items: RecitationHistoryItem[] = [];
  snap.forEach((docSnap) => {
    const d = docSnap.data() as Record<string, unknown>;
    const surah = Number(d.surah || 1);
    const ayah = Number(d.ayah || 1);
    if (filter?.surah && surah !== filter.surah) return;
    if (filter?.ayah && ayah !== filter.ayah) return;
    items.push({
      id: String(d.entryId || docSnap.id),
      ts: Number(d.ts || Date.now()),
      surah,
      ayah,
      mode: String(d.mode || "practice"),
      durationMs: Number(d.durationMs || 0),
      score: Number(d.score || 0),
      accuracyScore: Number(d.accuracyScore || 0),
      pronunciationScore: Number(d.pronunciationScore || 0),
      fluencyScore: Number(d.fluencyScore || 0),
      tajweedScore: Number(d.tajweedScore || 0),
      transcript: String(d.transcript || ""),
      analysis: String(d.analysis || ""),
      strengths: Array.isArray(d.strengths) ? d.strengths.map(String) : [],
      improvements: Array.isArray(d.improvements) ? d.improvements.map(String) : [],
      tajweedObservations: Array.isArray(d.tajweedObservations)
        ? (d.tajweedObservations as RecitationHistoryItem["tajweedObservations"])
        : [],
      pacing: (d.pacing as RecitationHistoryItem["pacing"]) || { wordsPerMinute: 0, label: "steady", tip: "" },
      voiceResponseText: String(d.voiceResponseText || ""),
      wordFeedback: Array.isArray(d.wordFeedback)
        ? (d.wordFeedback as RecitationHistoryItem["wordFeedback"])
        : [],
    });
  });

  items.sort((a, b) => b.ts - a.ts);
  return items.slice(0, 80);
}

export async function deleteFirestoreRecitationHistory(filter?: { surah?: number; ayah?: number }): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return;

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);
  const basePath = `users/${uid}/recitationHistory`;
  const q = query(collection(db, "users", uid, "recitationHistory"), where("ownerId", "==", uid));

  let snap;
  try {
    snap = await getDocs(q);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, basePath);
  }

  for (const docSnap of snap.docs) {
    const d = docSnap.data() as { surah?: number; ayah?: number };
    if (filter?.surah && filter?.ayah && !(d.surah === filter.surah && d.ayah === filter.ayah)) {
      continue;
    }
    try {
      await deleteDoc(docSnap.ref);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${basePath}/${docSnap.id}`);
    }
  }
}

export async function deleteUserCloudData(): Promise<void> {
  if (!isFirebaseConfigured()) return;
  const fbUser = getFirebaseAuth().currentUser;
  if (!isVerifiedFirebaseUser(fbUser)) return;

  const db = getFirebaseDb();
  const uid = sanitizeId(fbUser.uid);

  // Delete subcollections BEFORE parent user doc so parentUserExists(uid) passes
  await deleteFirestoreRecitationHistory();

  const statePath = `users/${uid}/state/main`;
  try {
    await deleteDoc(doc(db, "users", uid, "state", "main"));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, statePath);
  }

  const userPath = `users/${uid}`;
  try {
    await deleteDoc(doc(db, "users", uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, userPath);
  }
}
