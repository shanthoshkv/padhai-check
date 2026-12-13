import { loadClip } from "../speech/audioStore";

interface Writable {
  write(data: Blob): Promise<void>;
  close(): Promise<void>;
}

interface DirHandle {
  name: string;
  queryPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  requestPermission(options: { mode: "readwrite" }): Promise<PermissionState>;
  getFileHandle(name: string, options: { create: boolean }): Promise<{ createWritable(): Promise<Writable> }>;
}

const DB_NAME = "padhai-manch";
const KEY = "dir";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, 1);
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains("kv")) request.result.createObjectStore("kv");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function readHandle(): Promise<DirHandle | undefined> {
  const db = await openDb();
  const handle = await new Promise<DirHandle | undefined>((resolve, reject) => {
    const tx = db.transaction("kv", "readonly");
    const request = tx.objectStore("kv").get(KEY);
    request.onsuccess = () => resolve(request.result as DirHandle | undefined);
    request.onerror = () => reject(request.error);
  });
  db.close();
  return handle;
}

async function writeHandle(handle: DirHandle | undefined): Promise<void> {
  const db = await openDb();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction("kv", "readwrite");
    const store = tx.objectStore("kv");
    if (handle) store.put(handle, KEY);
    else store.delete(KEY);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  db.close();
}

function picker(): ((options: { mode: "readwrite" }) => Promise<DirHandle>) | undefined {
  return (window as unknown as { showDirectoryPicker?: (options: { mode: "readwrite" }) => Promise<DirHandle> }).showDirectoryPicker;
}

export function folderPickerAvailable(): boolean {
  return typeof window !== "undefined" && typeof picker() === "function";
}

export async function savedFolderName(): Promise<string | null> {
  const handle = await readHandle();
  return handle?.name ?? null;
}

export async function chooseFolder(): Promise<string | null> {
  const open = picker();
  if (!open) throw new Error("unavailable");
  const handle = await open({ mode: "readwrite" });
  await writeHandle(handle);
  return handle.name;
}

export async function forgetFolder(): Promise<void> {
  await writeHandle(undefined);
}

export type CopyResult = "copied" | "none" | "failed" | "needs-gesture";

async function allowed(handle: DirHandle, ask: boolean): Promise<boolean | "prompt"> {
  const have = await handle.queryPermission({ mode: "readwrite" });
  if (have === "granted") return true;
  if (!ask) return "prompt";
  return (await handle.requestPermission({ mode: "readwrite" })) === "granted";
}

/** Copy a kept clip into the chosen folder. Does nothing when no folder is set. */
export async function copyClip(id: string, ask = false): Promise<CopyResult> {
  const handle = await readHandle();
  if (!handle) return "none";
  const ok = await allowed(handle, ask);
  if (ok === "prompt") return "needs-gesture";
  if (!ok) return "failed";
  const blob = await loadClip(id);
  if (!blob) return "failed";
  try {
    const file = await handle.getFileHandle(`manch-${id}.webm`, { create: true });
    const stream = await file.createWritable();
    await stream.write(blob);
    await stream.close();
    return "copied";
  } catch {
    return "failed";
  }
}
