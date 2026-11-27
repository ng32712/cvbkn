import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";
import firebaseConfig from "@/firebase-applet-config.json";
import { assertSameOrigin, attachSessionCookie, createSession } from "@/lib/server/auth";
import {
  AVATAR_COLORS,
  emptyUserData,
  getDb,
  hashPassword,
  persistDb,
  toPublicUser,
} from "@/lib/server/store";
import type { StoredUser } from "@/lib/server/types";

function getAdminAuth() {
  if (!firebaseConfig.projectId || firebaseConfig.projectId === "remixed-project-id") {
    throw new Error("Firebase project is not configured.");
  }
  const app = getApps().length ? getApp() : initializeApp({ projectId: firebaseConfig.projectId });
  return getAuth(app);
}

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ ok: false, error: "Invalid request origin." }, { status: 403 });
  }

  let body: { idToken?: unknown; goal?: unknown; target?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid JSON payload." }, { status: 400 });
  }

  const idToken = typeof body.idToken === "string" ? body.idToken.trim() : "";
  if (!idToken) {
    return NextResponse.json({ ok: false, error: "Firebase ID token is required." }, { status: 400 });
  }

  let decoded: { uid: string; email?: string; email_verified?: boolean; name?: string };
  try {
    decoded = await getAdminAuth().verifyIdToken(idToken);
  } catch {
    return NextResponse.json(
      { ok: false, error: "Firebase sign-in could not be verified. Please try again." },
      { status: 401 }
    );
  }

  const firebaseUid = decoded.uid;
  const rawEmail = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";
  const normalizedEmail = rawEmail || `${firebaseUid}@firebase.noor.local`;

  const db = getDb();
  let user = db.users.find((u) => u.firebaseUid === firebaseUid);
  if (!user && rawEmail && decoded.email_verified) {
    user = db.users.find((u) => u.email === rawEmail);
    if (user && !user.firebaseUid) {
      user.firebaseUid = firebaseUid;
    }
  }

  if (!user) {
    const displayName =
      (typeof decoded.name === "string" && decoded.name.trim()) ||
      (rawEmail ? rawEmail.split("@")[0] : "Noor Learner");
    const randomPass = crypto.randomBytes(24).toString("hex");
    const { hash, salt } = hashPassword(randomPass);
    const id = `fb_${firebaseUid.slice(0, 18)}`;

    const newUser: StoredUser = {
      id,
      name: displayName.slice(0, 80),
      email: normalizedEmail,
      passHash: hash,
      salt,
      firebaseUid,
      createdAt: Date.now(),
      avatar: {
        color: AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)],
        glyph: (displayName[0] || "N").toUpperCase(),
      },
    };

    const userData = emptyUserData();
    if (typeof body.goal === "number" && Number.isFinite(body.goal)) {
      userData.goals.daily = Math.max(1, Math.min(100, Math.floor(body.goal)));
    }
    if (typeof body.target === "number" && Number.isFinite(body.target)) {
      userData.goals.targetSurah = Math.max(1, Math.min(114, Math.floor(body.target)));
    }

    db.users.push(newUser);
    db.userData[id] = userData;
    user = newUser;
    persistDb(db);
  } else if (!db.userData[user.id]) {
    db.userData[user.id] = emptyUserData();
    persistDb(db);
  } else {
    persistDb(db);
  }

  const data = db.userData[user.id] ?? emptyUserData();
  const { token } = createSession(user.id);
  const res = NextResponse.json({
    ok: true,
    user: toPublicUser(user),
    data,
    token,
  });
  attachSessionCookie(res, token);
  return res;
}
