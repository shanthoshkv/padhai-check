import { describe, expect, it } from "vitest";
import { cleanStory, parseNote } from "./notes";

describe("notes", () => {
  it("parses sounds, confusions and mood", () => {
    const n = parseNote("Ravi was tired and mixes b and d, also struggles with sha", ["sha", "ra"]);
    expect(n.tags).toContain("confuses b/d");
    expect(n.tags).toContain("tired");
    expect(n.sounds).toContain("sha");
    expect(n.sounds).not.toContain("ra");
  });
  it("handles Kannada confusion", () => {
    expect(parseNote("ಬ ಮತ್ತು ದ").tags).toContain("confuses ಬ/ದ");
  });
  it("cleans story", () => {
    expect(cleanStory("meena had a cat  it was  big! she loved it")).toBe("Meena had a cat it was big! She loved it.");
  });
});
