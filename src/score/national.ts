import { aserLevel, nipunTarget } from "./aser";
import type { DB, Lang } from "../types";

/** Same shape as the demo block in gov.ts. Not a live UDISE extract. */
const SAMPLE_UDISE = Array.from({ length: 40 }, (_, i) => `291902${String(10001 + i * 7).padStart(5, "0")}`);

/** Summary store for one block's phone. Names and audio stay on the class record. */
export const NATIONAL_KIND = "padhai-national";
const KEY = "padhai-national-v1";
const SESSION = "padhai-admin";
const PERIOD = "padhai-period";
const KEEP_MS = 14 * 30 * 86400000;
const QUIET_MS = 21 * 86400000;

export const INDIA_STATES: { code: string; name: string; lang: Lang }[] = [
  { code: "AP", name: "Andhra Pradesh", lang: "te" },
  { code: "AS", name: "Assam", lang: "hi" },
  { code: "BR", name: "Bihar", lang: "hi" },
  { code: "CG", name: "Chhattisgarh", lang: "hi" },
  { code: "DL", name: "Delhi", lang: "hi" },
  { code: "GA", name: "Goa", lang: "en" },
  { code: "GJ", name: "Gujarat", lang: "hi" },
  { code: "HP", name: "Himachal Pradesh", lang: "hi" },
  { code: "HR", name: "Haryana", lang: "hi" },
  { code: "JH", name: "Jharkhand", lang: "hi" },
  { code: "KA", name: "Karnataka", lang: "kn" },
  { code: "KL", name: "Kerala", lang: "en" },
  { code: "MH", name: "Maharashtra", lang: "mr" },
  { code: "MP", name: "Madhya Pradesh", lang: "hi" },
  { code: "OD", name: "Odisha", lang: "hi" },
  { code: "PB", name: "Punjab", lang: "hi" },
  { code: "RJ", name: "Rajasthan", lang: "hi" },
  { code: "TN", name: "Tamil Nadu", lang: "ta" },
  { code: "TS", name: "Telangana", lang: "te" },
  { code: "UK", name: "Uttarakhand", lang: "hi" },
  { code: "UP", name: "Uttar Pradesh", lang: "hi" },
  { code: "WB", name: "West Bengal", lang: "hi" },
];

export type AdminRole = "national" | "state" | "district" | "block" | "cluster" | "hm" | "auditor";

export interface Provision {
  udise: string;
  state: string;
  district: string;
  block: string;
  cluster: string;
  name: string;
}

export interface WeekPacket {
  id: string;
  udise: string;
  schoolCode: string;
  state: string;
  district: string;
  block: string;
  cluster: string;
  school: string;
  className: string;
  grade: number;
  grade2: number;
  medium: string;
  homeLang: string;
  week: string;
  onRoll: number;
  assessed: number;
  absent: number;
  aser: number[];
  wcpmBand: string;
  atNipun: number;
  teacherReviewed: number;
  anomaly: boolean;
  submittedAt: string;
  appVersion: string;
}

export interface VisitNote {
  id: string;
  udise: string;
  at: string;
  text: string;
  by: string;
}

export interface AuditRow {
  at: string;
  action: string;
  role: string;
  scope: string;
  detail: string;
}

export interface GuestPin {
  pin: string;
  schoolCode: string;
  until: string;
}

export interface SignedChapter {
  state: string;
  signedBy: string;
  at: string;
}

export interface NationalDB {
  provisions: Provision[];
  packets: WeekPacket[];
  visits: VisitNote[];
  audit: AuditRow[];
  pins: GuestPin[];
  signed: SignedChapter[];
}

export interface AdminSession {
  role: AdminRole;
  scope: string;
  name: string;
  at: string;
}

const CHAPTERS: Record<string, { title: string; needsSign: boolean }> = {
  AP: { title: "SCERT Andhra Pradesh, Grade 3, Chapter 1", needsSign: true },
  AS: { title: "SCERT Assam, Grade 3, Our school", needsSign: false },
  BR: { title: "SCERT Bihar, Grade 3, Our school", needsSign: false },
  CG: { title: "SCERT Chhattisgarh, Grade 3, Our school", needsSign: false },
  DL: { title: "SCERT Delhi, Grade 3, Our school", needsSign: false },
  GA: { title: "SCERT Goa, Grade 3, Our school", needsSign: false },
  GJ: { title: "SCERT Gujarat, Grade 3, Our school", needsSign: false },
  HP: { title: "SCERT Himachal Pradesh, Grade 3, Our school", needsSign: false },
  HR: { title: "SCERT Haryana, Grade 3, Our school", needsSign: false },
  JH: { title: "SCERT Jharkhand, Grade 3, Our school", needsSign: false },
  KA: { title: "DSERT Karnataka, Grade 3, Our school", needsSign: false },
  KL: { title: "SCERT Kerala, Grade 3, Our school", needsSign: false },
  MH: { title: "SCERT Maharashtra, Grade 3, Chapter 1", needsSign: true },
  MP: { title: "SCERT Madhya Pradesh, Grade 3, Our school", needsSign: false },
  OD: { title: "SCERT Odisha, Grade 3, Our school", needsSign: false },
  PB: { title: "SCERT Punjab, Grade 3, Our school", needsSign: false },
  RJ: { title: "SCERT Rajasthan, Grade 3, Our school", needsSign: false },
  TN: { title: "SCERT Tamil Nadu, Grade 3, Chapter 1", needsSign: true },
  TS: { title: "SCERT Telangana, Grade 3, Chapter 1", needsSign: true },
  UK: { title: "SCERT Uttarakhand, Grade 3, Our school", needsSign: false },
  UP: { title: "SCERT Uttar Pradesh, Grade 3, Our school", needsSign: false },
  WB: { title: "SCERT West Bengal, Grade 3, Our school", needsSign: false },
};

const CONSENT: Record<string, string> = {
  en: "The recording stays on this phone. The week summary that leaves is counts only. You can delete the class on this phone.",
  hi: "रिकॉर्डिंग इसी फ़ोन में रहती है. जो हफ़्ता बाहर जाता है उसमें सिर्फ़ गिनती होती है. कक्षा को इसी फ़ोन से मिटा सकते हैं.",
  kn: "ರೆಕಾರ್ಡಿಂಗ್ ಈ ಫೋನ್‌ನಲ್ಲೇ ಇರುತ್ತದೆ. ಹೊರಗೆ ಹೋಗುವ ವಾರದ ಸಾರಾಂಶದಲ್ಲಿ ಕೇವಲ ಎಣಿಕೆಗಳು ಇರುತ್ತವೆ. ತರಗತಿಯನ್ನು ಈ ಫೋನ್‌ನಿಂದ ಅಳಿಸಬಹುದು.",
  ta: "பதிவு இந்த தொலைபேசியிலேயே இருக்கும். வெளியே செல்லும் வாரச் சுருக்கத்தில் எண்ணிக்கைகள் மட்டும் இருக்கும். வகுப்பை இந்த தொலைபேசியில் அழிக்கலாம்.",
  te: "రికార్డింగ్ ఈ ఫోన్‌లోనే ఉంటుంది. బయటికి వెళ్ళే వారపు సారాంశంలో లెక్కలు మాత్రమే ఉంటాయి. తరగతిని ఈ ఫోన్‌లో తొలగించవచ్చు.",
  mr: "रेकॉर्डिंग या फोनवरच राहते. आठवड्याचा सारांश फक्त मोजणी घेऊन जातो. वर्ग या फोनवरून मिटवता येतो.",
};

const NATIONAL_HOLIDAYS = ["01-26", "08-15", "10-02", "10-20", "11-08"];
const STATE_HOLIDAYS: Record<string, string[]> = { KA: ["11-01"], TN: ["01-15"], KL: ["08-26"] };

export function emptyStore(): NationalDB {
  return { provisions: [], packets: [], visits: [], audit: [], pins: [], signed: [] };
}

export function schoolCodeOf(udise: string): string {
  return udise.replace(/\D/g, "").slice(-6);
}

export function academicYear(date: Date): string {
  const start = date.getMonth() >= 5 ? date.getFullYear() : date.getFullYear() - 1;
  return `${start}-${String(start + 1).slice(2)}`;
}

export function isoWeek(date: Date): string {
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((utc.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${utc.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export function wcpmBand(median: number): string {
  if (median < 30) return "under 30";
  if (median < 60) return "30 to 59";
  if (median < 90) return "60 to 89";
  return "90 and above";
}

function monthDay(date: Date): string {
  return `${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function isHoliday(state: string, date: Date): boolean {
  const key = monthDay(date);
  return NATIONAL_HOLIDAYS.includes(key) || (STATE_HOLIDAYS[state] ?? []).includes(key);
}

export function fridayOf(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 7 - 5) % 7));
  return d;
}

/** A holiday Friday is not a missed week. */
export function markQuiet(state: string, lastAt: string | undefined, now: Date): boolean {
  if (isHoliday(state, fridayOf(now))) return false;
  if (!lastAt) return true;
  return now.getTime() - new Date(lastAt).getTime() > QUIET_MS;
}

export function consentLine(lang: string): string {
  return CONSENT[lang] ?? CONSENT.en;
}

export function chapterFor(store: NationalDB, state: string): { title: string; signed: boolean; signedBy: string } {
  const row = CHAPTERS[state] ?? { title: "State chapter pack", needsSign: true };
  const sign = store.signed.find((s) => s.state === state);
  if (sign) return { title: row.title, signed: true, signedBy: sign.signedBy };
  if (!row.needsSign) return { title: row.title, signed: true, signedBy: "State council reviewer" };
  return { title: row.title, signed: false, signedBy: "" };
}

export function sampleBlock(): Provision[] {
  return SAMPLE_UDISE.map((udise, i) => ({
    udise,
    state: "KA",
    district: "Bengaluru North",
    block: "Yelahanka",
    cluster: i < 20 ? "Yelahanka-1" : "Yelahanka-2",
    name: `Government school ${udise.slice(-4)}`,
  }));
}

function withAudit(store: NationalDB, row: AuditRow): NationalDB {
  return { ...store, audit: [...store.audit, row].slice(-200) };
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

export function submitWeek(store: NationalDB, db: DB, now = new Date()): { store: NationalDB; error?: string; packet?: WeekPacket } {
  if (db.demoMode) return { store, error: "A demo class cannot be submitted." };
  const meta = db.meta;
  const udise = meta?.udise ?? "";
  if (!/^\d{11}$/.test(udise)) return { store, error: "Enter the 11-digit UDISE code." };
  const prov = store.provisions.find((p) => p.udise === udise);
  if (!prov) return { store, error: "This UDISE code is not on the state list." };
  const code = schoolCodeOf(udise);
  if (meta?.schoolCode && meta.schoolCode !== code) return { store, error: "School code does not match this UDISE." };
  const week = isoWeek(now);
  const checks = db.attempts.filter((a) => a.source !== "practice" && !a.unclear && isoWeek(new Date(a.at)) === week);
  const latest = new Map<string, (typeof checks)[number]>();
  for (const attempt of checks) latest.set(attempt.studentId, attempt);
  const heard = [...latest.values()];
  const absentIds = new Set(db.absences.filter((a) => isoWeek(new Date(a.at)) === week).map((a) => a.studentId));
  const aser = [0, 0, 0, 0, 0];
  let atNipun = 0;
  let reviewed = 0;
  for (const attempt of heard) {
    const level = aserLevel(attempt.levelAssigned, attempt.accuracy);
    aser[["Beginner", "Letter", "Word", "Paragraph", "Story"].indexOf(level)]++;
    if (attempt.wcpm >= nipunTarget(meta?.grade)) atNipun++;
    if (attempt.reviewed) reviewed++;
  }
  const prev = store.packets
    .filter((p) => p.udise === udise && p.className === (meta?.className ?? "") && p.week < week)
    .sort((a, b) => (a.week < b.week ? 1 : -1))[0];
  const prevPct = prev && prev.assessed ? prev.atNipun / prev.assessed : 0;
  const nextPct = heard.length ? atNipun / heard.length : 0;
  const anomaly = heard.length > (meta ? db.students.length : 0) || (!!prev && nextPct - prevPct >= 0.4);
  const packet: WeekPacket = {
    id: `${udise}|${meta?.className ?? ""}|${week}`,
    udise,
    schoolCode: code,
    state: prov.state,
    district: prov.district,
    block: prov.block,
    cluster: prov.cluster,
    school: meta?.school || prov.name,
    className: meta?.className ?? "",
    grade: meta?.grade ?? 3,
    grade2: meta?.grade2 ?? 0,
    medium: meta?.medium ?? meta?.readLang ?? "kn",
    homeLang: meta?.homeLang ?? "",
    week,
    onRoll: db.students.length,
    assessed: heard.length,
    absent: [...absentIds].filter((id) => !latest.has(id)).length,
    aser,
    wcpmBand: wcpmBand(median(heard.map((a) => a.wcpm))),
    atNipun,
    teacherReviewed: heard.length ? Math.round((reviewed / heard.length) * 100) / 100 : 0,
    anomaly,
    submittedAt: now.toISOString(),
    appVersion: "1.0.0",
  };
  const cutoff = now.getTime() - KEEP_MS;
  const packets = store.packets.filter((p) => p.id !== packet.id && new Date(p.submittedAt).getTime() >= cutoff);
  const next = withAudit(
    { ...store, packets: [...packets, packet] },
    { at: packet.submittedAt, action: "submit-week", role: "teacher", scope: code, detail: packet.id },
  );
  return { store: next, packet };
}

export function canSee(session: AdminSession, row: { state: string; district: string; block: string; cluster: string; schoolCode?: string; udise?: string }): boolean {
  if (session.role === "auditor") return false;
  if (session.role === "national") return true;
  if (session.role === "state") return row.state === session.scope;
  if (session.role === "district") return row.district === session.scope;
  if (session.role === "block") return row.block === session.scope;
  if (session.role === "cluster") return row.cluster === session.scope;
  if (session.role === "hm") return (row.schoolCode ?? schoolCodeOf(row.udise ?? "")) === session.scope;
  return false;
}

export function signIn(store: NationalDB, role: AdminRole, scope: string, name: string, now = new Date()): { store: NationalDB; session: AdminSession } {
  const session: AdminSession = { role, scope: scope.trim() || "*", name: name.trim() || role, at: now.toISOString() };
  return {
    session,
    store: withAudit(store, { at: session.at, action: "sign-in", role, scope: session.scope, detail: session.name }),
  };
}

export function addProvision(store: NationalDB, session: AdminSession, row: Provision, now = new Date()): { store: NationalDB; error?: string } {
  if (session.role !== "state" && session.role !== "national") return { store, error: "Only a state or national admin can add a school." };
  if (!/^\d{11}$/.test(row.udise)) return { store, error: "UDISE must be 11 digits." };
  const provisions = [...store.provisions.filter((p) => p.udise !== row.udise), row];
  return {
    store: withAudit({ ...store, provisions }, { at: now.toISOString(), action: "provision", role: session.role, scope: session.scope, detail: row.udise }),
  };
}

export function loadSampleBlock(store: NationalDB, session: AdminSession, now = new Date()): { store: NationalDB; error?: string } {
  if (session.role !== "state" && session.role !== "national") return { store, error: "Only a state or national admin can load the school list." };
  const have = new Set(store.provisions.map((p) => p.udise));
  const provisions = [...store.provisions, ...sampleBlock().filter((p) => !have.has(p.udise))];
  return {
    store: withAudit({ ...store, provisions }, { at: now.toISOString(), action: "provision-sample", role: session.role, scope: session.scope, detail: "Yelahanka" }),
  };
}

export function addVisit(store: NationalDB, session: AdminSession, udise: string, text: string, now = new Date()): { store: NationalDB; error?: string } {
  if (session.role !== "cluster") return { store, error: "Only a cluster coordinator can write a visit note." };
  const school = store.provisions.find((p) => p.udise === udise);
  if (!school || school.cluster !== session.scope) return { store, error: "That school is outside this cluster." };
  const note: VisitNote = { id: `${udise}-${now.getTime()}`, udise, at: now.toISOString(), text: text.slice(0, 240), by: session.name };
  return {
    store: withAudit({ ...store, visits: [...store.visits, note] }, { at: note.at, action: "visit", role: session.role, scope: session.scope, detail: udise }),
  };
}

export function signChapter(store: NationalDB, session: AdminSession, state: string, signedBy: string, now = new Date()): { store: NationalDB; error?: string } {
  if (session.role !== "state" && session.role !== "national") return { store, error: "Only a state admin can sign a chapter pack." };
  if (session.role === "state" && session.scope !== state) return { store, error: "Sign the pack for your own state." };
  const row: SignedChapter = { state, signedBy: signedBy.slice(0, 80) || session.name, at: now.toISOString() };
  return {
    store: withAudit(
      { ...store, signed: [...store.signed.filter((s) => s.state !== state), row] },
      { at: row.at, action: "sign-chapter", role: session.role, scope: session.scope, detail: state },
    ),
  };
}

export function issuePin(store: NationalDB, session: AdminSession, schoolCode: string, now = new Date()): { store: NationalDB; pin?: string; error?: string } {
  if (session.role !== "hm" || session.scope !== schoolCode) return { store, error: "Only this school's head teacher can issue a PIN." };
  const pin = String(1000 + (now.getTime() % 9000));
  const until = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59).toISOString();
  const pins = [...store.pins.filter((p) => p.schoolCode !== schoolCode), { pin, schoolCode, until }];
  return {
    pin,
    store: withAudit({ ...store, pins }, { at: now.toISOString(), action: "guest-pin", role: session.role, scope: session.scope, detail: schoolCode }),
  };
}

export function pinOk(store: NationalDB, schoolCode: string, pin: string, now = new Date()): boolean {
  return store.pins.some((p) => p.schoolCode === schoolCode && p.pin === pin && new Date(p.until).getTime() >= now.getTime());
}

export function noteExport(store: NationalDB, session: AdminSession, detail: string, now = new Date()): NationalDB {
  return withAudit(store, { at: now.toISOString(), action: "export", role: session.role, scope: session.scope, detail });
}

export function wall(packets: WeekPacket[], schoolCode: string, now = new Date()): { classes: number; heard: number; early: number } {
  const month = now.toISOString().slice(0, 7);
  const latest = new Map<string, WeekPacket>();
  for (const packet of packets) {
    if (packet.schoolCode !== schoolCode || !packet.submittedAt.startsWith(month)) continue;
    const cur = latest.get(packet.className);
    if (!cur || packet.submittedAt > cur.submittedAt) latest.set(packet.className, packet);
  }
  const rows = [...latest.values()];
  return {
    classes: rows.length,
    heard: rows.reduce((sum, p) => sum + p.assessed, 0),
    early: rows.reduce((sum, p) => sum + p.aser[0] + p.aser[1] + p.aser[2], 0),
  };
}

export function packetsCsv(rows: WeekPacket[]): string {
  const head = ["udise", "school_code", "state", "district", "block", "cluster", "grade", "medium", "week", "on_roll", "assessed", "absent", "at_nipun", "wcpm_band", "teacher_reviewed", "anomaly", "beginner", "letter", "word", "paragraph", "story"];
  const body = rows.map((p) => [p.udise, p.schoolCode, p.state, p.district, p.block, p.cluster, p.grade, p.medium, p.week, p.onRoll, p.assessed, p.absent, p.atNipun, p.wcpmBand, p.teacherReviewed, p.anomaly ? 1 : 0, ...p.aser].join(","));
  return [head.join(","), ...body].join("\n");
}

export function loadStore(): NationalDB {
  try {
    const raw = globalThis.localStorage?.getItem(KEY);
    if (!raw) return emptyStore();
    const parsed = JSON.parse(raw) as Partial<NationalDB> & { kind?: string };
    if (parsed.kind !== NATIONAL_KIND) return emptyStore();
    return { ...emptyStore(), ...parsed, provisions: parsed.provisions ?? [], packets: parsed.packets ?? [], visits: parsed.visits ?? [], audit: parsed.audit ?? [], pins: parsed.pins ?? [], signed: parsed.signed ?? [] };
  } catch {
    return emptyStore();
  }
}

export function saveStore(store: NationalDB) {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify({ kind: NATIONAL_KIND, version: 1, ...store }));
  } catch {
    /* the desk still works for this visit */
  }
}

export function parseStore(raw: string): NationalDB | null {
  try {
    const parsed = JSON.parse(raw) as Partial<NationalDB> & { kind?: string };
    if (parsed.kind !== NATIONAL_KIND) return null;
    return { ...emptyStore(), ...parsed };
  } catch {
    return null;
  }
}

export function loadSession(): AdminSession | null {
  try {
    const raw = globalThis.sessionStorage?.getItem(SESSION);
    return raw ? (JSON.parse(raw) as AdminSession) : null;
  } catch {
    return null;
  }
}

export function saveSession(session: AdminSession | null) {
  try {
    if (!session) globalThis.sessionStorage?.removeItem(SESSION);
    else globalThis.sessionStorage?.setItem(SESSION, JSON.stringify(session));
  } catch {
    /* session ends with the tab */
  }
}

export function startPeriod(now = Date.now()) {
  try {
    globalThis.sessionStorage?.setItem(PERIOD, String(now + 40 * 60 * 1000));
  } catch {
    /* timer is optional */
  }
}

export function periodLeft(now = Date.now()): number {
  try {
    const end = Number(globalThis.sessionStorage?.getItem(PERIOD) || 0);
    return Math.max(0, end - now);
  } catch {
    return 0;
  }
}
