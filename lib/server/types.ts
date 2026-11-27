export interface Avatar {
  color: string;
  glyph: string;
}

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  createdAt: number;
  avatar: Avatar;
}

export interface StoredUser extends PublicUser {
  passHash: string;
  salt: string;
  firebaseUid?: string;
}

export interface MemRecord {
  attempts: number;
  success: number;
  failed: number;
  strength: number;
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
  durationMs?: number;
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
  collection?: string;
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
  progress?: number;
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
  arabicSize: number;
  reciter: string;
  speed: number;
  showTranslation: boolean;
  autoPlay: boolean;
  micSensitivity: number;
  noiseThreshold: number;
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

export interface SessionRecord {
  sid: string;
  userId: string;
  createdAt: number;
  expiresAt: number;
}

export interface ResetRecord {
  codeHash: string;
  salt: string;
  exp: number;
  attempts: number;
}

export interface Ayah {
  s: number;
  a: number;
  ar: string;
  en: string;
}

export type WordIssueType =
  | "none"
  | "vowel-length"
  | "letter-articulation"
  | "tajweed-timing"
  | "hesitation"
  | "omitted";

export interface RecitationWordAnalysis {
  index: number;
  expected: string;
  status: "matched" | "uncertain" | "missed";
  confidence?: number;
  spoken?: string;
  note?: string;
  tajweedRule?: string;
  issueType?: WordIssueType;
  transliterationCue?: string;
  detectedRules?: string[];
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

export interface RecitationAnalysisResult {
  transcript: string;
  score: number;
  accuracyScore: number;
  pronunciationScore: number;
  fluencyScore: number;
  tajweedScore: number;
  analysis: string;
  strengths: string[];
  improvements: string[];
  tajweedObservations: TajweedObservation[];
  pacing: RecitationPacing;
  voiceResponseText: string;
  voiceAudioBase64?: string;
  voiceAudioMimeType?: string;
  wordFeedback: RecitationWordAnalysis[];
  deltaFromLast?: number | null;
  bestScore?: number;
  attemptNumber?: number;
}

export interface RecitationHistoryEntry {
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
  wordFeedback: RecitationWordAnalysis[];
}
