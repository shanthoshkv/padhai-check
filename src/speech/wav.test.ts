import { expect, it } from "vitest";
import { encodeWav } from "./wav";

it("writes a valid 16 kHz mono 16-bit WAV header and clamped samples", () => {
  const v = new DataView(encodeWav(new Float32Array([0, 1, -1, 2]), 16000));
  const tag = (at: number) => String.fromCharCode(...[0, 1, 2, 3].map((i) => v.getUint8(at + i)));
  expect([tag(0), tag(8), tag(12), tag(36)]).toEqual(["RIFF", "WAVE", "fmt ", "data"]);
  expect(v.byteLength).toBe(44 + 8);
  expect(v.getUint32(4, true)).toBe(36 + 8);
  expect(v.getUint16(22, true)).toBe(1);
  expect(v.getUint32(24, true)).toBe(16000);
  expect(v.getUint16(34, true)).toBe(16);
  expect(v.getUint32(40, true)).toBe(8);
  expect([44, 46, 48, 50].map((at) => v.getInt16(at, true))).toEqual([0, 32767, -32768, 32767]);
});
