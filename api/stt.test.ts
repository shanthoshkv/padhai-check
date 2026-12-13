import { describe, expect, it, vi } from "vitest";
import handler from "./stt";

vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("no network in tests"); }));
process.env.BHASHINI_USER_ID = "u";
process.env.BHASHINI_API_KEY = "k";

const req = (init: { method?: string; origin?: string; ip?: string; len?: string } = {}) =>
  new Request("https://app.test/api/stt?lang=en", {
    method: init.method ?? "POST",
    headers: {
      host: "app.test",
      origin: init.origin ?? "https://app.test",
      "x-forwarded-for": init.ip ?? "1.1.1.1",
      ...(init.len ? { "content-length": init.len } : {}),
    },
    body: init.method === "GET" ? undefined : new Uint8Array([1, 2, 3]),
  });

describe("api/stt guard", () => {
  it("405 on non-POST", async () => expect((await handler(req({ method: "GET" }))).status).toBe(405));
  it("403 on foreign origin", async () => expect((await handler(req({ origin: "https://evil.example" }))).status).toBe(403));
  it("413 on oversize content-length", async () => expect((await handler(req({ len: String(3 * 1024 * 1024), ip: "2.2.2.2" }))).status).toBe(413));
  it("429 after 20 requests", async () => {
    for (let i = 0; i < 20; i++) expect((await handler(req({ ip: "3.3.3.3" }))).status).toBe(502);
    const r = await handler(req({ ip: "3.3.3.3" }));
    expect(r.status).toBe(429);
    expect(r.headers.get("Retry-After")).toBeTruthy();
  });
});
