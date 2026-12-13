import { expect, it } from "vitest";
import { parseTeacherCommand } from "./commands";
import type { Student } from "../types";

const ravi = { id: "s1", name: "Ravi", aliases: ["ravi"], lang: "kn", problemSounds: [] } as unknown as Student;

it("starts a named check and asks who needs help", () => {
  expect(parseTeacherCommand("start Ravi's check", [ravi])?.kind).toBe("check");
  expect(parseTeacherCommand("स्टार्ट रवि चेक", [{ ...ravi, aliases: ["ravi", "रवि"] }])?.kind).toBe("check");
  expect(parseTeacherCommand("who needs help today?", [ravi])?.kind).toBe("who");
  expect(parseTeacherCommand("who is below word level", [ravi])?.kind).toBe("filter");
  expect(parseTeacherCommand("open accuracy check", [ravi])?.kind).toBe("open");
});
