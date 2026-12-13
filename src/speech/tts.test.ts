import { describe, expect, it } from "vitest";
import { chooseVoice, langOf, piecesOf } from "./tts";

const heera = { lang: "en-IN", name: "Microsoft Heera", localService: true };
const ravi = { lang: "en-IN", name: "Microsoft Ravi", localService: true };
const zira = { lang: "en-US", name: "Microsoft Zira", localService: true, default: true };
const valluvar = { lang: "ta-IN", name: "Microsoft Valluvar", localService: true };
const kalpana = { lang: "hi-IN", name: "Microsoft Kalpana", localService: true };

describe("chooseVoice", () => {
  const installed = [zira, heera, ravi, valluvar];

  it("uses the Indian English voice instead of Zira", () => {
    expect(chooseVoice("en", installed)).toBe(heera);
  });

  it("uses Valluvar for Tamil", () => {
    expect(chooseVoice("ta", installed)).toBe(valluvar);
  });

  it("does not read Hindi, Kannada, Telugu or Marathi with an English voice", () => {
    for (const lang of ["hi", "kn", "te", "mr", "ml"]) {
      expect(chooseVoice(lang, installed)).toBeUndefined();
    }
  });

  it("uses a language voice as soon as Windows has one", () => {
    expect(chooseVoice("hi", [...installed, kalpana])).toBe(kalpana);
    expect(chooseVoice("kn", [...installed, { lang: "kn-IN", localService: true }])?.lang).toBe("kn-IN");
  });
});

it("language follows the script of the text", () => {
  expect(langOf("ನಮಸ್ಕಾರ", "en")).toBe("kn");
  expect(langOf("नमस्कार", "mr")).toBe("mr");
  expect(piecesOf("Hello.\nनमस्ते", "en").map((p) => p.lang)).toEqual(["en", "hi"]);
});
