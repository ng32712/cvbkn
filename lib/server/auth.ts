import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import type { NextRequest, NextResponse } from "next/server";
import { getDb, persistDb, resolveDataDir, toPublicUser } from "./store";
import type { PublicUser, SessionRecord, StoredUser } from "./types";

export const SESSION_COOKIE = "noor_session";
export const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const g = globalThis as unknown as { __noorSessionSecret?: string };

function getSessionSecret(): string {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) return envSecret;
  if (g.__noorSessionSecret) return g.__noorSessionSecret;

  const secretPath = path.join(resolveDataDir(), ".session-secret");
  try {
    if (fs.existsSync(secretPath)) {
      const existing = fs.readFileSync(secretPath, "utf8").trim();
      if (existing.length >= 32) {
        g.__noorSessionSecret = existing;
        return existing;
      }
    }
  } catch {
    /* ignore */
  }

  const generated = crypto.randomBytes(32).toString("hex");
  g.__noorSessionSecret = generated;
  try {
    fs.writeFileSync(secretPath, generated, { encoding: "utf8", mode: 0o600 });
  } catch {
    /* ignore read-only fs */
  }
  return generated;
}

function signPayload(payload: string): string {
  return crypto.createHmac("sha256", getSessionSecret()).update(payload).digest("base64url");
}

export function createSession(userId: string): { token: string; session: SessionRecord } {
  const db = getDb();
  const sid = crypto.randomBytes(24).toString("base64url");
  const now = Date.now();
  const session: SessionRecord = {
    sid,
    userId,
    createdAt: now,
    expiresAt: now + SESSION_TTL_MS,
  };

  // Prune expired sessions occasionally
  for (const [key, rec] of Object.entries(db.sessions)) {
    if (rec.expiresAt <= now) delete db.sessions[key];
  }

  db.sessions[sid] = session;
  persistDb(db);

  const payload = `${sid}.${userId}.${session.expiresAt}`;
  const sig = signPayload(payload);
  return { token: `${payload}.${sig}`, session };
}

export function revokeSession(tokenOrSid: string | null | undefined): void {
  if (!tokenOrSid) return;
  const sid = tokenOrSid.includes(".") ? tokenOrSid.split(".")[0] : tokenOrSid;
  const db = getDb();
  if (db.sessions[sid]) {
    delete db.sessions[sid];
    persistDb(db);
  }
}

export function revokeAllUserSessions(userId: string): void {
  const db = getDb();
  let changed = false;
  for (const [sid, rec] of Object.entries(db.sessions)) {
    if (rec.userId === userId) {
      delete db.sessions[sid];
      changed = true;
    }
  }
  if (changed) persistDb(db);
}

export function verifySessionToken(token: string | null | undefined): { user: StoredUser; session: SessionRecord } | null {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [sid, userId, expStr, providedSig] = parts;
  const exp = Number(expStr);
  if (!sid || !userId || !Number.isFinite(exp) || exp <= Date.now()) return null;

  const expectedSig = signPayload(`${sid}.${userId}.${expStr}`);
  try {
    const a = Buffer.from(providedSig, "utf8");
    const b = Buffer.from(expectedSig, "utf8");
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  } catch {
    return null;
  }

  const db = getDb();
  const session = db.sessions[sid];
  if (!session || session.userId !== userId || session.expiresAt <= Date.now()) return null;

  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;

  return { user, session };
}

export function extractTokenFromRequest(req: NextRequest): string | null {
  const authHeader = req.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    const bearer = authHeader.slice(7).trim();
    if (bearer) return bearer;
  }
  return req.cookies.get(SESSION_COOKIE)?.value ?? null;
}

export function getAuthenticatedUser(req: NextRequest): { user: StoredUser; publicUser: PublicUser; session: SessionRecord; token: string } | null {
  const token = extractTokenFromRequest(req);
  const verified = verifySessionToken(token);
  if (!verified || !token) return null;
  return {
    user: verified.user,
    publicUser: toPublicUser(verified.user),
    session: verified.session,
    token,
  };
}

export function attachSessionCookie(res: NextResponse, token: string): void {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=${encodeURIComponent(token)}; Path=/; Max-Age=${maxAge}; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

export function clearSessionCookie(res: NextResponse): void {
  res.headers.append(
    "Set-Cookie",
    `${SESSION_COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned`
  );
}

/** CSRF check for cookie-authenticated state-changing endpoints. */
export function assertSameOrigin(req: NextRequest): boolean {
  const origin = req.headers.get("origin");
  const expectedHost = (req.headers.get("x-forwarded-host") || req.headers.get("host") || "").split(",")[0].trim().toLowerCase();
  if (origin) {
    try {
      const originHost = new URL(origin).host.toLowerCase();
      if (expectedHost && originHost === expectedHost) return true;
      return false;
    } catch {
      return false;
    }
  }
  // If Origin is absent (e.g., same-origin non-fetch or server check), accept explicit custom header or Bearer auth
  const auth = req.headers.get("authorization");
  const xrw = req.headers.get("x-requested-with");
  return Boolean((auth && auth.toLowerCase().startsWith("bearer ")) || xrw === "XMLHttpRequest");
}
