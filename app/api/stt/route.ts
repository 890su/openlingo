import { NextRequest, NextResponse } from "next/server";
import OpenAI from "openai";
import { getSession } from "@/lib/auth-server";

export async function POST(request: NextRequest) {
  if (!(await getSession())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!process.env.OPENAI_API_KEY) {
    return NextResponse.json({ error: "Speech recognition is not configured" }, { status: 503 });
  }
  const formData = await request.formData();
  const audio = formData.get("audio");
  const language = formData.get("language");

  if (!audio || !(audio instanceof Blob)) {
    return NextResponse.json({ error: "audio file is required" }, { status: 400 });
  }
  if (!language || typeof language !== "string") {
    return NextResponse.json({ error: "language is required" }, { status: 400 });
  }

  const file = new File([audio], "recording.webm", { type: audio.type || "audio/webm" });

  const transcription = await new OpenAI().audio.transcriptions.create({
    model: "whisper-1",
    file,
    language,
  });

  return NextResponse.json({ text: transcription.text });
}
