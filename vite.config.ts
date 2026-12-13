import { spawn } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, type Plugin } from "vitest/config";
import react from "@vitejs/plugin-react";

/** Read-only view of the laptop database. Dev server only; the live site has no database. */
function nationalDbPlugin(): Plugin {
  return {
    name: "national-db",
    configureServer(server) {
      server.middlewares.use("/api/nationaldb", (req, res) => {
        // imported on demand: node:sqlite needs Node 22+, and builds must not load it
        void import("./scripts/national-db.mjs")
          .then(async ({ queryNationalDb }) => {
            const body = await queryNationalDb(new URL(req.url ?? "", "http://localhost").searchParams);
            res.setHeader("Content-Type", "application/json");
            res.end(JSON.stringify(body));
          })
          .catch((err) => {
            server.config.logger.error(String(err));
            res.statusCode = 500;
            res.end("{}");
          });
      });
    },
  };
}

function windowsFolder(): Promise<string> {
  const script = path.join(path.dirname(fileURLToPath(import.meta.url)), "scripts", "pick-folder.ps1");
  return new Promise((resolve, reject) => {
    if (!fs.existsSync(script)) {
      reject(new Error(`missing ${script}`));
      return;
    }
    const child = spawn("powershell.exe", ["-STA", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", script], { windowsHide: false });
    let out = "";
    let err = "";
    child.stdout.setEncoding("utf8");
    child.stderr.setEncoding("utf8");
    child.stdout.on("data", (chunk) => { out += chunk; });
    child.stderr.on("data", (chunk) => { err += chunk; });
    child.on("error", reject);
    child.on("close", (code) => {
      const picked = out.trim();
      if (code && !picked) reject(new Error(err.trim() || `folder window exited ${code}`));
      else resolve(picked);
    });
  });
}

function isDir(dir: string): boolean {
  try {
    return path.isAbsolute(dir) && fs.statSync(dir).isDirectory();
  } catch {
    return false;
  }
}

function readBody(req: import("node:http").IncomingMessage, max: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let size = 0;
    req.on("data", (chunk: Buffer) => {
      size += chunk.length;
      if (size > max) {
        req.destroy();
        reject(new Error("too big"));
        return;
      }
      chunks.push(Buffer.from(chunk));
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

function saveFolderPlugin(): Plugin {
  return {
    name: "padhai-save-folder",
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url || "";
        if (url.startsWith("/api/tts") && req.method === "POST") {
          void (async () => {
            try {
              const raw = await readBody(req, 16_000);
              const host = req.headers.host || "localhost";
              const request = new Request(`http://${host}/api/tts`, {
                method: "POST",
                headers: {
                  host,
                  origin: String(req.headers.origin || ""),
                  "content-type": String(req.headers["content-type"] || "application/json"),
                  "x-forwarded-for": String(req.headers["x-forwarded-for"] || "local"),
                  "content-length": String(raw.length),
                },
                body: raw,
              });
              const { handleTts } = await import("./api/tts");
              const response = await handleTts(request);
              res.statusCode = response.status;
              const buf = Buffer.from(await response.arrayBuffer());
              response.headers.forEach((value, key) => {
                if (key !== "content-length") res.setHeader(key, value);
              });
              res.end(buf);
            } catch {
              res.statusCode = 500;
              res.setHeader("content-type", "application/json");
              res.end(JSON.stringify({ error: "TTS failed" }));
            }
          })();
          return;
        }
        if (url.startsWith("/api/pick-folder") && req.method === "POST") {
          void windowsFolder().then((picked) => {
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ path: picked }));
          }).catch((err: unknown) => {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: String(err) }));
          });
          return;
        }
        if (url.startsWith("/api/save-listing")) {
          const dir = new URL(url, "http://local").searchParams.get("dir") || "";
          if (!isDir(dir)) {
            res.statusCode = 404;
            res.end("{}");
            return;
          }
          const entries = fs.readdirSync(dir, { withFileTypes: true }).map((entry) => ({ name: entry.name, kind: entry.isDirectory() ? "directory" : "file" }));
          res.setHeader("content-type", "application/json");
          res.end(JSON.stringify({ path: dir, entries }));
          return;
        }
        if (url.startsWith("/api/save-recording") && req.method === "POST") {
          const query = new URL(url, "http://local").searchParams;
          const dir = query.get("dir") || "";
          const filename = path.basename(query.get("name") || "recording.webm");
          if (!isDir(dir) || !filename) {
            res.statusCode = 400;
            res.end("no folder");
            return;
          }
          const chunks: Buffer[] = [];
          req.on("data", (chunk: Buffer) => chunks.push(Buffer.from(chunk)));
          req.on("end", () => {
            const dest = path.join(dir, filename);
            fs.writeFileSync(dest, Buffer.concat(chunks));
            res.setHeader("content-type", "application/json");
            res.end(JSON.stringify({ path: dest }));
          });
          return;
        }
        next();
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), saveFolderPlugin(), nationalDbPlugin()],
  test: {
    environment: "node",
    include: ["src/**/*.test.ts", "api/**/*.test.ts"],
  },
});
