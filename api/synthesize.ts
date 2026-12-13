import { MsEdgeTTS, OUTPUT_FORMAT } from "msedge-tts";
import { escapeXml } from "./voices.js";

/** Speak one line with a Microsoft neural voice. Returns MP3 bytes. */
export async function synthesize(text: string, voice: string, rate: string): Promise<Uint8Array> {
  const tts = new MsEdgeTTS();
  try {
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);
    const { audioStream } = tts.toStream(escapeXml(text), { rate });
    const chunks: Buffer[] = [];
    for await (const chunk of audioStream) chunks.push(Buffer.from(chunk));
    const audio = Buffer.concat(chunks);
    if (!audio.length) throw new Error("empty audio");
    return audio;
  } finally {
    tts.close();
  }
}
