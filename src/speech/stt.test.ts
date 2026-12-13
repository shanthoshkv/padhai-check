import { expect, it, vi } from "vitest";
import { startWebSpeech } from "./stt";

it("keeps words that were still unfinished when the recording stopped", () => {
  let rec!: { onresult: ((event: unknown) => void) | null };
  vi.stubGlobal("window", {
    SpeechRecognition: class {
      onresult = null;
      constructor() { rec = this; }
      start() {}
      stop() {}
    },
  });
  const heard: string[] = [];
  const session = startWebSpeech("en", (words) => heard.push(...words.map((word) => word.text)));
  rec.onresult!({ resultIndex: 0, results: [{ isFinal: false, 0: { transcript: "the red kite", confidence: 0 } }] });
  expect(heard).toEqual([]);
  session.stop();
  expect(heard).toEqual(["the", "red", "kite"]);
  vi.unstubAllGlobals();
});
