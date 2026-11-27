import { NextRequest, NextResponse } from "next/server";
import { assertSameOrigin, getAuthenticatedUser } from "@/lib/server/auth";
import { synthesizeVoiceResponse } from "@/lib/server/gemini";

export async function POST(req: NextRequest) {
  if (!assertSameOrigin(req)) {
    return NextResponse.json({ error: "Invalid request origin." }, { status: 403 });
  }

  const auth = getAuthenticatedUser(req);
  if (!auth) {
    return NextResponse.json({ error: "Authentication required." }, { status: 401 });
  }

  let body: { text?: unknown; style?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON payload." }, { status: 400 });
  }

  const text = typeof body.text === "string" ? body.text.trim() : "";
  if (!text || text.length > 1000) {
    return NextResponse.json({ error: "Text must be between 1 and 1000 characters." }, { status: 400 });
  }

  const style =
    typeof body.style === "string" && body.style.trim()
      ? body.style.trim().slice(0, 160)
      : "Clear, gentle Arabic Qur'an teacher pronunciation";

  try {
    const tts = await synthesizeVoiceResponse(text, style);
    if (!tts) {
      return NextResponse.json({ error: "No audio returned by TTS service." }, { status: 502 });
    }
    return NextResponse.json({ ok: true, ...tts });
  } catch (err) {
    const message = err instanceof Error ? err.message : "TTS synthesis failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
