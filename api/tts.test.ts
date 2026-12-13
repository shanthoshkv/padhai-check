import { describe, expect, it } from "vitest";
import { handleTts } from "./tts";
import { neuralVoice, prosodyRate } from "./voices";

const req = (init: { method?: string; origin?: string; ip?: string; len?: string; body?: string } = {}) =>
  new Request("https://app.test/api/tts", {
    method: init.method ?? "POST",
    headers: {
      host: "app.test",
      origin: init.origin ?? "https://app.test",
      "x-forwarded-for": init.ip ?? "9.9.9.9",
      "content-type": "application/json",
      ...(init.len ? { "content-length": init.len } : {}),
    },
    body: init.method === "GET" ? undefined : (init.body ?? JSON.stringify({ text: "hi", lang: "xx" })),
  });

describe("neural voices", () => {
  it("maps each reading language to an Indian neural voice", () => {
    expect(neuralVoice("en")).toBe("en-IN-NeerjaNeural");
    expect(neuralVoice("hi")).toBe("hi-IN-SwaraNeural");
    expect(neuralVoice("kn")).toBe("kn-IN-SapnaNeural");
    expect(neuralVoice("ta")).toBe("ta-IN-PallaviNeural");
    expect(neuralVoice("te")).toBe("te-IN-ShrutiNeural");
    expect(neuralVoice("mr")).toBe("mr-IN-AarohiNeural");
    expect(neuralVoice("kok")).toBeUndefined();
  });

  it("turns a playback rate into an SSML percentage", () => {
    expect(prosodyRate(1)).toBe("+0%");
    expect(prosodyRate(0.92)).toBe("-8%");
    expect(prosodyRate(1.6)).toBe("+60%");
    expect(prosodyRate(0.1)).toBe("-60%");
  });
});

describe("api/tts guard", () => {
  it("405 on non-POST", async () => expect((await handleTts(req({ method: "GET" }))).status).toBe(405));
  it("403 on a foreign origin", async () => expect((await handleTts(req({ origin: "https://evil.example" }))).status).toBe(403));
  it("413 on a huge body", async () => expect((await handleTts(req({ len: "20000", ip: "8.8.8.8" }))).status).toBe(413));
  it("404 when the language has no neural voice", async () => expect((await handleTts(req({ ip: "7.7.7.7" }))).status).toBe(404));
});
