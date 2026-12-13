import { useEffect, useRef, useState } from "react";
import { go } from "../router";
import { scoreReading, toAttempt } from "../score/diagnose";
import { consentLine } from "../score/national";
import { addStudent } from "../storage";
import { loadClip } from "../speech/audioStore";
import { startLive, type LiveSession } from "../speech/stt";
import { speak as say } from "../speech/tts";
import { useStore } from "../store";
import type { AlignedToken, Lang, Passage } from "../types";

const SPEAK: { id: Lang; label: string }[] = [
  { id: "en", label: "English" },
  { id: "hi", label: "Hindi" },
  { id: "kn", label: "Kannada" },
  { id: "ta", label: "Tamil" },
  { id: "te", label: "Telugu" },
  { id: "mr", label: "Marathi" },
];

type Dir = {
  name: string;
  queryPermission?: (options: { mode: "readwrite" }) => Promise<PermissionState>;
  requestPermission?: (options: { mode: "readwrite" }) => Promise<PermissionState>;
  entries: () => AsyncIterable<[string, { kind: "file" | "directory"; name: string }]>;
  getDirectoryHandle: (name: string) => Promise<Dir>;
  getFileHandle: (name: string, options: { create: boolean }) => Promise<{ createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;
};
type Row = { name: string; kind: "file" | "directory" };

function pickFolder(): Promise<Dir> {
  const host = window as unknown as { showDirectoryPicker?: (options: { mode: "readwrite"; id: string }) => Promise<Dir> };
  if (typeof host.showDirectoryPicker !== "function") throw new Error("This browser cannot open a folder. Use Chrome or Edge.");
  return host.showDirectoryPicker({ mode: "readwrite", id: "padhai-live" });
}

function openFolderDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("padhai-folder", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("dir");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function rememberFolder(dir: Dir) {
  const db = await openFolderDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("dir", "readwrite");
    tx.objectStore("dir").put(dir, "live");
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

async function rememberedFolder(): Promise<Dir | null> {
  try {
    const db = await openFolderDb();
    const dir = await new Promise<Dir | undefined>((resolve, reject) => {
      const tx = db.transaction("dir", "readonly");
      const request = tx.objectStore("dir").get("live");
      request.onsuccess = () => resolve(request.result as Dir | undefined);
      request.onerror = () => reject(request.error);
    });
    db.close();
    if (!dir?.entries) return null;
    const permission = dir.queryPermission ? await dir.queryPermission({ mode: "readwrite" }) : "granted";
    if (permission === "granted") return dir;
    return dir.requestPermission && (await dir.requestPermission({ mode: "readwrite" })) === "granted" ? dir : null;
  } catch {
    return null;
  }
}

async function listDir(dir: Dir): Promise<Row[]> {
  const rows: Row[] = [];
  for await (const [name, handle] of dir.entries()) rows.push({ name, kind: handle.kind });
  return rows.sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "directory" ? -1 : 1));
}

async function writeFile(dir: Dir, name: string, blob: Blob) {
  const file = await dir.getFileHandle(name, { create: true });
  const writable = await file.createWritable();
  await writable.write(blob);
  await writable.close();
}

function fileName(student: string): string {
  const safe = student.replace(/[^\w-]+/g, "-").replace(/^-|-$/g, "").slice(0, 40) || "child";
  return `${safe}-${new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19)}.webm`;
}

async function saveAs(name: string, blob: Blob): Promise<string> {
  const host = window as unknown as {
    showSaveFilePicker?: (options: { suggestedName: string; types: { description: string; accept: Record<string, string[]> }[] }) => Promise<{ name: string; createWritable: () => Promise<{ write: (data: Blob) => Promise<void>; close: () => Promise<void> }> }>;
  };
  if (typeof host.showSaveFilePicker !== "function") {
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = name;
    link.click();
    URL.revokeObjectURL(url);
    return name;
  }
  const handle = await host.showSaveFilePicker({ suggestedName: name, types: [{ description: "Recording", accept: { "audio/webm": [".webm"] } }] });
  const writable = await handle.createWritable();
  await writable.write(blob);
  await writable.close();
  return handle.name;
}

export function LiveClass() {
  const { db, update } = useStore();
  const [name, setName] = useState("");
  const [line, setLine] = useState("");
  const [speak, setSpeak] = useState<Lang>("en");
  const [heard, setHeard] = useState("");
  const [marks, setMarks] = useState<AlignedToken[]>([]);
  const [level, setLevel] = useState(0);
  const [on, setOn] = useState(false);
  const [msg, setMsg] = useState("");
  const [audioId, setAudioId] = useState<string | undefined>();
  const [stack, setStack] = useState<Dir[]>([]);
  const [rows, setRows] = useState<Row[]>([]);
  const [diskPath, setDiskPath] = useState(() => localStorage.getItem("padhai-save-dir") || "");
  const [picking, setPicking] = useState(false);
  const live = useRef<LiveSession | null>(null);
  const meter = useRef(0);
  const folder = stack[stack.length - 1];
  const sample = db.passages.find((p) => p.lang === speak && p.level === "sentences" && !p.custom && !p.practice)?.text ?? "";
  const target = line.trim() || sample;
  const right = marks.filter((m) => m.status === "correct" || m.status === "selfCorrected").length;
  const path = diskPath || stack.map((dir) => dir.name).join(" / ");
  const today = new Date().toISOString().slice(0, 10);
  const takes = db.attempts.filter((a) => a.id.startsWith("live-") && a.at.slice(0, 10) === today);

  async function show(dir: Dir) {
    setRows(await listDir(dir).catch(() => []));
  }

  async function loadDisk(dir: string) {
    const res = await fetch(`/api/save-listing?dir=${encodeURIComponent(dir)}`);
    if (!res.ok) return;
    const data = await res.json() as { path?: string; entries?: Row[] };
    if (!data.path) return;
    localStorage.setItem("padhai-save-dir", data.path);
    setDiskPath(data.path);
    setRows([...(data.entries ?? [])].sort((a, b) => (a.kind === b.kind ? a.name.localeCompare(b.name) : a.kind === "directory" ? -1 : 1)));
  }

  useEffect(() => {
    const saved = localStorage.getItem("padhai-save-dir") || "";
    if (saved) void loadDisk(saved);
    void rememberedFolder().then((dir) => {
      if (!dir || localStorage.getItem("padhai-save-dir")) return;
      setStack([dir]);
      void show(dir);
    });
    return () => {
      window.clearInterval(meter.current);
      void live.current?.stop();
    };
  }, []);

  async function chooseFolder() {
    setPicking(true);
    setMsg("Opening File Explorer. If it is behind this window, click it on the taskbar. Choose a folder and press Save here.");
    try {
      const res = await fetch("/api/pick-folder", { method: "POST" });
      const data = await res.json().catch(() => ({})) as { path?: string; error?: string };
      if (res.ok && data.path) {
        await loadDisk(data.path);
        setMsg(`Saving into ${data.path}`);
        return;
      }
      if (res.ok && !data.path) {
        setMsg("Save folder window closed. Nothing changed.");
        return;
      }
    } catch {
      /* the page is not running from the local app server */
    }
    try {
      const dir = await pickFolder();
      await rememberFolder(dir);
      setStack([dir]);
      setDiskPath("");
      localStorage.removeItem("padhai-save-dir");
      await show(dir);
      setMsg(`Saving into ${dir.name}`);
    } catch (err) {
      const reason = err instanceof DOMException ? err.name : err instanceof Error ? err.message : "unknown";
      if (reason === "AbortError") setMsg("Save folder window closed. Nothing changed.");
      else {
        setMsg(`Save folder did not open (${reason}). Restart the app with npm run dev, then try again.`);
        window.alert(`Save folder did not open (${reason}). Restart the app with npm run dev, then click Save folder again.`);
      }
    } finally {
      setPicking(false);
    }
  }

  function joinDisk(dir: string, name: string) {
    const slash = dir.includes("\\") ? "\\" : "/";
    return `${dir.replace(/[\\/]$/, "")}${slash}${name}`;
  }

  async function enter(row: Row) {
    if (diskPath && row.kind === "directory") {
      await loadDisk(joinDisk(diskPath, row.name));
      return;
    }
    if (!folder || row.kind !== "directory") return;
    const next = await folder.getDirectoryHandle(row.name);
    const trail = [...stack, next];
    setStack(trail);
    await show(next);
  }

  async function up() {
    if (diskPath) {
      const parent = diskPath.replace(/[\\/][^\\/]+$/, "");
      if (parent && parent !== diskPath) await loadDisk(parent);
      return;
    }
    if (stack.length < 2) return;
    const trail = stack.slice(0, -1);
    setStack(trail);
    await show(trail[trail.length - 1]);
  }

  async function play(id: string) {
    const blob = await loadClip(id).catch(() => undefined);
    if (!blob) { setMsg("That recording is not on this phone."); return; }
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.onended = () => URL.revokeObjectURL(url);
    await audio.play();
  }

  async function begin() {
    const who = name.trim();
    if (!who) { setMsg("Type the child's name first."); return; }
    setMsg("");
    setHeard("");
    setMarks([]);
    setAudioId(undefined);
    try {
      const id = `live-${Date.now().toString(36)}`;
      const session = await startLive(speak, (words) => {
        setHeard((text) => `${text} ${words.map((word) => word.text).join(" ")}`.trim());
      }, id, (parts) => setHeard(parts.join(" ")));
      live.current = session;
      setOn(true);
      meter.current = window.setInterval(() => setLevel(session.level()), 200);
    } catch {
      setMsg("The microphone did not start. Use Chrome or Edge. Tap the lock icon in the address bar, set Microphone to Allow, then press Record again.");
    }
  }

  async function end() {
    const session = live.current;
    if (!session) return;
    window.clearInterval(meter.current);
    setOn(false);
    const result = await session.stop();
    live.current = null;
    const who = name.trim() || "child";
    const said = result.words.map((word) => word.text).join(" ").trim();
    setHeard(said);
    const text = target || said || "(no speech heard)";
    const passageId = `live-p-${Date.now().toString(36)}`;
    const passage: Passage = { id: passageId, lang: speak, level: "sentences", title: `Live ${who}`, text, custom: true };
    const score = scoreReading({ passage, words: result.words, variants: db.variants });
    setMarks(said ? score.alignment : []);
    const savedName = fileName(who);
    let where: Dir | undefined = folder;
    if (!where) {
      try {
        where = await pickFolder();
        await rememberFolder(where);
        setStack([where]);
      } catch {
        where = undefined;
      }
    }
    const blob = result.blob ?? new Blob([], { type: "audio/webm" });
    let savedAs = "";
    if (diskPath) {
      try {
        const res = await fetch(`/api/save-recording?dir=${encodeURIComponent(diskPath)}&name=${encodeURIComponent(savedName)}`, { method: "POST", body: blob });
        const data = await res.json().catch(() => ({})) as { path?: string };
        if (res.ok && data.path) {
          savedAs = data.path;
          await loadDisk(diskPath);
        }
      } catch {
        savedAs = "";
      }
    }
    if (!savedAs && where) {
      try {
        await writeFile(where, savedName, blob);
        await show(where);
        savedAs = `${path || where.name} / ${savedName}`;
      } catch {
        where = undefined;
      }
    }
    if (!savedAs) {
      try {
        savedAs = await saveAs(savedName, blob);
      } catch {
        savedAs = "";
      }
    }
    update((current) => {
      const next = addStudent(current, who, speak);
      const student = next.students.find((item) => item.name === who) ?? next.students[next.students.length - 1];
      const attempt = {
        ...toAttempt(score, {
          id: `live-${Date.now().toString(36)}`,
          studentId: student.id,
          passageId,
          at: new Date().toISOString(),
          words: result.words,
          audioId: result.audioId,
        }),
        source: "check" as const,
      };
      return { ...next, passages: [...next.passages, passage], attempts: [...next.attempts, attempt] };
    });
    setAudioId(result.audioId);
    const place = savedAs || "this browser only";
    setMsg(said ? `Saved ${place}` : `No words heard. The recording was still saved: ${place}`);
  }

  function nextChild() {
    const heardIds = new Set(takes.map((a) => a.studentId));
    const next = db.students.find((student) => !heardIds.has(student.id) && student.name !== name.trim());
    setName(next?.name ?? "");
    setLine("");
    setHeard("");
    setMarks([]);
    setAudioId(undefined);
    setMsg(next ? `Next: ${next.name}` : "Type the next name.");
  }

  if (db.meta?.locked) {
    return (
      <main className="p-4 pl-14">
        <p className="text-[22px] font-semibold">This class is locked.</p>
        <button type="button" className="tap mt-4 rounded-[10px] bg-indigo px-4 text-[18px] font-semibold text-chalk" onClick={() => go("#/adopt")}>Admin desk</button>
      </main>
    );
  }
  if (!db.demoMode && !db.meta?.consentAt) {
    return (
      <main className="p-4 pl-14">
        <p className="text-[22px] font-semibold">Before the microphone</p>
        <p className="mt-2 text-[18px]">{consentLine("en")}</p>
        {speak !== "en" ? <p className="mt-2 text-[18px]">{consentLine(speak)}</p> : null}
        <button type="button" className="tap mt-4 rounded-[10px] bg-indigo px-4 text-[18px] font-semibold text-chalk" onClick={() => update((current) => ({ ...current, meta: { school: "", className: "", grade: 3, teacher: "", ...current.meta, consentAt: new Date().toISOString() } }))}>
          I agree. Keep audio on this phone.
        </button>
      </main>
    );
  }

  return (
    <main className="grid gap-3 py-4 pl-14 pr-4" data-testid="live-class">
      <header className="flex items-center justify-between gap-3">
        <button type="button" className="text-[16px] font-semibold text-indigo underline" onClick={() => go("#/class")}>Class</button>
        <h1 className="text-[26px] font-bold text-indigo">Live class</h1>
      </header>

      <label className="text-[16px] font-semibold">
        Language of this recording
        <select data-testid="live-lang" className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={speak} disabled={on} onChange={(event) => { setSpeak(event.target.value as Lang); setLine(""); setMarks([]); setHeard(""); }}>
          {SPEAK.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
      </label>
      <details className="rounded-[10px] border border-indigo p-3" data-testid="folder-picker">
        <summary className="tap cursor-pointer text-[18px] font-semibold text-indigo">Save folder{path ? `: ${path}` : " (optional)"}</summary>
        <div className="mt-2 grid gap-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-[18px] font-semibold">Save folder</h2>
          <button type="button" className="tap rounded-[10px] bg-indigo px-3 text-[16px] font-semibold text-chalk disabled:opacity-60" disabled={picking} onClick={() => void chooseFolder()}>{picking ? "Opening…" : "Save folder"}</button>
        </div>
        <p className="break-all text-[16px]" data-testid="save-path">{path ? `Saving into: ${path}` : "No save folder yet. Pick one and the path shows here."}</p>
        <p className="text-[14px]">Save folder opens the large File Explorer window. Press Save here. Recordings are written into that folder.</p>
        <div className="flex h-[min(70vh,32rem)] flex-col overflow-hidden rounded-[8px] border border-rule bg-white">
          <div className="flex items-center gap-2 border-b border-rule bg-paper px-2 py-2">
            <button type="button" className="tap rounded-[8px] px-2 text-[16px] font-semibold text-indigo disabled:opacity-40" disabled={!diskPath && stack.length < 2} onClick={() => void up()}>Up</button>
            <span className="min-w-0 flex-1 truncate rounded-[6px] border border-rule bg-white px-2 py-1 text-[15px]">{path || "No folder open"}</span>
          </div>
          <div className="grid grid-cols-[minmax(0,1fr)_6.5rem] border-b border-rule bg-paper px-3 py-1 text-[13px] font-semibold">
            <span>Name</span>
            <span>Type</span>
          </div>
          <ul className="min-h-0 flex-1 overflow-y-auto text-[16px]">
            {rows.length ? rows.map((row) => (
              <li key={`${row.kind}-${row.name}`}>
                <button type="button" className="tap grid w-full grid-cols-[minmax(0,1fr)_6.5rem] items-center gap-2 px-3 py-1.5 text-left hover:bg-indigo/5" onClick={() => void enter(row)} disabled={row.kind !== "directory"}>
                  <span className="flex min-w-0 items-center gap-2">
                    <span aria-hidden>{row.kind === "directory" ? "📁" : "🎧"}</span>
                    <span className="truncate">{row.name}</span>
                  </span>
                  <span className="text-[14px]">{row.kind === "directory" ? "Folder" : "File"}</span>
                </button>
              </li>
            )) : <li className="px-3 py-6 text-[15px]">This folder is empty, or no folder is open.</li>}
          </ul>
        </div>
        </div>
      </details>

      <div className="flex flex-wrap gap-2">
        {db.students.slice(0, 12).map((student) => (
          <button key={student.id} type="button" className={`tap rounded-[10px] border px-3 text-[16px] font-semibold ${student.name === name ? "border-indigo bg-indigo text-chalk" : "border-indigo text-indigo"}`} onClick={() => { setName(student.name); setLine(""); setMarks([]); setHeard(""); }}>
            {student.name}
          </button>
        ))}
      </div>
      <label className="text-[16px] font-semibold">
        Student
        <input data-testid="live-name" className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[22px]" value={name} onChange={(event) => setName(event.target.value.slice(0, 40))} placeholder="Type the name" />
      </label>
      <label className="text-[16px] font-semibold">
        Line to read (optional)
        <textarea className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" rows={2} value={line} onChange={(event) => setLine(event.target.value.slice(0, 400))} placeholder="Leave blank to use the line below" />
      </label>
      <p className="rounded-[10px] border border-rule bg-white p-3 text-[24px]" lang={speak} data-testid="live-target">{target}</p>
      <div className="h-3 overflow-hidden rounded-[4px] bg-rule" aria-hidden>
        <div className="h-full bg-leaf" style={{ width: `${Math.min(100, Math.round(level * 400))}%` }} />
      </div>
      <p className="min-h-[3rem] text-[22px]" data-testid="live-heard">{heard || (on ? "Listening…" : "Not recording.")}</p>
      <div className="flex flex-wrap gap-2">
        {on ? (
          <button type="button" data-testid="live-stop" className="tap rounded-[10px] bg-redpen px-4 text-[22px] font-semibold text-chalk" onClick={() => void end()}>Stop and save</button>
        ) : (
          <button type="button" data-testid="live-start" className="tap rounded-[10px] bg-indigo px-4 text-[22px] font-semibold text-chalk" onClick={() => void begin()}>Record</button>
        )}
        <button type="button" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={nextChild}>Next child</button>
        {audioId ? <button type="button" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => void play(audioId)}>Play</button> : null}
      </div>
      {msg ? <p className="text-[16px]" data-testid="live-msg">{msg}</p> : null}
      {marks.length ? (
        <section className="grid gap-2 rounded-[10px] border border-indigo p-3" data-testid="live-marks">
          <div className="mx-auto grid h-28 w-28 place-items-center rounded-full" style={{ background: `conic-gradient(#1E7A48 ${(right / marks.length) * 360}deg, #b3261e 0)` }} role="img" aria-label={`${right} of ${marks.length} correct`}>
            <span className="grid h-20 w-20 place-items-center rounded-full bg-white text-[24px] font-bold text-indigo">{right}/{marks.length}</span>
          </div>
          <h2 className="text-[20px] font-bold text-indigo">Correct {right} of {marks.length}. Wrong or missed {marks.length - right}.</h2>
          <p className="flex flex-wrap gap-2 text-[22px]" lang={speak}>
            {marks.map((m, i) => m.status === "correct" || m.status === "selfCorrected"
              ? <span key={i} className="font-semibold text-leaf">✓ {m.word}</span>
              : <button key={i} type="button" className="tap font-semibold text-redpen underline decoration-dotted" onClick={() => void say(m.word, speak)}>✗ {m.word}{m.heard ? ` (heard: ${m.heard})` : " (missed)"} 🔊</button>)}
          </p>
        </section>
      ) : null}
      <section className="grid gap-1">
        <h2 className="text-[18px] font-semibold">Saved today ({takes.length})</h2>
        <ul className="grid gap-1 text-[16px]">
          {takes.slice(-8).reverse().map((attempt) => {
            const student = db.students.find((item) => item.id === attempt.studentId);
            const words = attempt.words.map((word) => word.text).join(" ");
            return (
              <li key={attempt.id} className="flex items-center justify-between gap-2">
                <span>{student?.name ?? "Child"} · {words ? `${Math.round(attempt.wcpm)} wpm · ${words.slice(0, 80)}` : "no speech, audio kept"}</span>
                {attempt.audioId ? <button type="button" className="text-indigo underline" onClick={() => void play(attempt.audioId!)}>Play</button> : null}
              </li>
            );
          })}
        </ul>
      </section>
    </main>
  );
}
