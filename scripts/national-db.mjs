// Mimic national database: one SQLite file on this laptop (data/national.db). All data is synthetic.
// It takes its states, districts and figures from the app's India map, so the two agree.
// Rebuild: node scripts/national-db.mjs
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { DatabaseSync } from "node:sqlite";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
export const DB_FILE = path.join(ROOT, "data", "national.db");

const FIRST = ["Aarav", "Aditi", "Ananya", "Arjun", "Divya", "Farhan", "Fatima", "Gauri", "Harish", "Imran", "Isha", "Kabir", "Kavya", "Kiran", "Lakshmi", "Manju", "Meera", "Naveen", "Nisha", "Pooja", "Priya", "Rahul", "Ravi", "Rohan", "Sana", "Sandeep", "Seema", "Sneha", "Suma", "Tanvi", "Uday", "Vinay", "Yash", "Zoya"];
const LAST = ["K", "S", "M", "R", "N", "P", "B", "D", "G", "H"];
const CODE = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const GRADES = [2, 3, 4];
// union territories and states the app's class-setup list does not carry
const MORE = { AN: "Andaman and Nicobar Islands", AR: "Arunachal Pradesh", CH: "Chandigarh", DD: "Dadra and Nagar Haveli and Daman and Diu", DL: "Delhi", GA: "Goa", HP: "Himachal Pradesh", JK: "Jammu and Kashmir", LA: "Ladakh", LD: "Lakshadweep", ML: "Meghalaya", MN: "Manipur", MZ: "Mizoram", NL: "Nagaland", PY: "Puducherry", SK: "Sikkim", TR: "Tripura", UK: "Uttarakhand" };
const DATES = ["2026-08-18", "2026-10-15", "2026-12-07"];

/** Load the app's own TypeScript (map figures and demo classes) through Vite. */
async function loadApp() {
  const { createServer } = await import("vite");
  const vite = await createServer({ root: ROOT, configFile: false, logLevel: "error", appType: "custom", server: { middlewareMode: true, hmr: false, watch: null }, optimizeDeps: { noDiscovery: true } });
  try {
    const load = (file) => vite.ssrLoadModule(`/src/${file}`);
    const [gov, districts, national, synth, seed, aser] = await Promise.all(["score/gov.ts", "score/districtIndex.ts", "score/national.ts", "synth.ts", "seed.ts", "score/aser.ts"].map(load));
    const passages = seed.buildPassages();
    return {
      gov,
      DISTRICTS: districts.DISTRICTS,
      states: national.INDIA_STATES,
      target: aser.nipunTarget,
      // the exact demo classes behind the map's Bengaluru Urban figure
      shownAtHome: gov.districtStats(gov.DEMO_DISTRICT.id, gov.DEMO_DISTRICT.state).pctAtNipun,
      home: synth.SYNTH_SPECS.map((spec) => ({ spec, data: seed.classDB(spec, Date.now(), passages) })),
    };
  } finally {
    await vite.close();
  }
}

export async function buildNationalDb(file = DB_FILE) {
  const app = await loadApp();
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.rmSync(tmp, { force: true });
  const db = new DatabaseSync(tmp);
  db.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE school (udise TEXT PRIMARY KEY CHECK (length(udise) = 11), name TEXT NOT NULL, state TEXT NOT NULL, district TEXT NOT NULL);
    CREATE TABLE student (code TEXT PRIMARY KEY, udise TEXT NOT NULL REFERENCES school, name TEXT NOT NULL, grade INTEGER NOT NULL, lang TEXT NOT NULL, wcpm INTEGER, accuracy INTEGER, at_nipun INTEGER);
    CREATE TABLE reading (id INTEGER PRIMARY KEY, student_code TEXT NOT NULL REFERENCES student ON DELETE CASCADE, at TEXT NOT NULL, wcpm INTEGER NOT NULL, accuracy INTEGER NOT NULL);
  `);
  let seed = 7;
  const rand = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const addSchool = db.prepare("INSERT INTO school VALUES (?, ?, ?, ?)");
  const addStudent = db.prepare("INSERT OR IGNORE INTO student VALUES (?, ?, ?, ?, ?, ?, ?, ?)");
  const addReading = db.prepare("INSERT INTO reading (student_code, at, wcpm, accuracy) VALUES (?, ?, ?, ?)");

  /** readings: [date, wcpm, accuracy%], oldest first */
  function add(udise, name, grade, lang, readings, latest) {
    const last = readings.at(-1);
    // demo classes: judge the latest check exactly as the map does (unrounded, skipped if the audio was unclear)
    const onTarget = latest ? (latest.unclear ? null : Number(latest.wcpm >= app.target(grade))) : last ? Number(last[1] >= app.target(grade)) : null;
    let code;
    do code = `PC-${udise}-${Array.from({ length: 6 }, () => pick(CODE)).join("")}`;
    while (addStudent.run(code, udise, name, grade, lang, last?.[1] ?? null, last?.[2] ?? null, onTarget).changes === 0);
    for (const r of readings) addReading.run(code, ...r);
  }

  db.exec("BEGIN");
  const stateList = app.states;
  for (const [index, district] of app.DISTRICTS.entries()) {
    const stateNo = stateList.findIndex((s) => s.code === district.state);
    const state = stateList[stateNo] ?? { name: app.gov.STATES.find((x) => x[0] === district.state)?.[1] ?? MORE[district.state] ?? district.state, lang: "hi" };
    const isHome = district.id === app.gov.DEMO_DISTRICT.id && district.state === app.gov.DEMO_DISTRICT.state;
    if (isHome) {
      const seen = new Set();
      for (const { spec, data } of app.home) {
        const udise = app.gov.SAMPLE_UDISE[spec.schoolIdx];
        if (!seen.has(udise)) addSchool.run(udise, spec.school, state.name, district.name);
        seen.add(udise);
        for (const s of data.students) {
          const all = data.attempts.filter((a) => a.studentId === s.id && a.source !== "practice").sort((a, b) => +new Date(a.at) - +new Date(b.at));
          add(udise, s.name, spec.grade, s.lang, all.filter((a) => !a.unclear).map((a) => [a.at.slice(0, 10), Math.round(a.wcpm), Math.round(a.accuracy * 100)]), all.at(-1));
        }
      }
      continue;
    }
    // share of children at NIPUN = the figure the map shows for this state
    const shown = app.gov.districtStats(district.id, district.state).pctAtNipun;
    const share = Number.isFinite(shown) ? shown / 100 : 0.2;
    for (let n = 1; n <= 2; n++) {
      const udise = `${String(stateNo + 1).padStart(2, "0")}${String(index).padStart(4, "0")}${String(n).padStart(5, "0")}`;
      addSchool.run(udise, `${n === 1 ? "Government Higher Primary School" : "Government Lower Primary School"}, ${district.name}`, state.name, district.name);
      for (const grade of GRADES) {
        const children = 10 + Math.floor(rand() * 6);
        const target = app.target(grade);
        for (let i = 0; i < children; i++) {
          // carry the fraction from school to school so each district lands on its share
          const onTarget = rand() < share;
          const now = Math.round(onTarget ? target + rand() * 20 : Math.max(5, target - 3 - rand() * (target * 0.6)));
          const accuracy = Math.round(onTarget ? 90 + rand() * 9 : 65 + rand() * 25);
          add(udise, `${pick(FIRST)} ${pick(LAST)}`, grade, state.lang, DATES.map((at, k) => [at, Math.max(3, now - (2 - k) * (3 + Math.floor(rand() * 4))), accuracy - (2 - k) * 2]));
        }
      }
    }
  }
  db.exec("CREATE INDEX school_place ON school (state, district); CREATE INDEX student_school ON student (udise); CREATE INDEX reading_student ON reading (student_code, at); COMMIT");
  db.close();
  fs.renameSync(tmp, file);
  return { mapShowsBengaluruUrban: app.shownAtHome };
}

const AVG = "COUNT(*) AS students, ROUND(100.0 * SUM(st.at_nipun) / COUNT(st.at_nipun), 1) AS nipun, ROUND(AVG(st.wcpm)) AS wcpm";
const FROM = "FROM school sc JOIN student st USING (udise)";
const STUDENT = "SELECT st.code, st.name, st.grade, st.lang, sc.name AS school, st.wcpm, st.accuracy FROM student st JOIN school sc USING (udise)";

let building;

/** Read-only queries behind the viewer. Every value is a bound parameter. */
export async function queryNationalDb(params, file = DB_FILE) {
  if (!fs.existsSync(file)) await (building ??= buildNationalDb(file).finally(() => (building = undefined)));
  const db = new DatabaseSync(file, { readOnly: true });
  const all = (sql, ...args) => db.prepare(sql).all(...args);
  try {
    const [state, district, school, student, search] = ["state", "district", "school", "student", "search"].map((k) => params.get(k));
    const totals = db.prepare("SELECT (SELECT COUNT(DISTINCT state) FROM school) AS states, (SELECT COUNT(*) FROM (SELECT DISTINCT state, district FROM school)) AS districts, (SELECT COUNT(*) FROM school) AS schools, (SELECT COUNT(*) FROM student) AS students, (SELECT COUNT(*) FROM reading) AS readings").get();
    let rows;
    if (search) {
      const like = `%${search.slice(0, 60)}%`;
      rows = all(`${STUDENT} WHERE st.code LIKE ? OR st.name LIKE ? OR st.udise LIKE ? ORDER BY st.name LIMIT 100`, like, like, like);
    } else if (student) rows = all("SELECT at, wcpm, accuracy FROM reading WHERE student_code = ? ORDER BY at", student);
    else if (school) rows = all(`${STUDENT} WHERE st.udise = ? ORDER BY st.grade, st.name`, school);
    else if (state && district) rows = all(`SELECT sc.udise, sc.name, ${AVG} ${FROM} WHERE sc.state = ? AND sc.district = ? GROUP BY sc.udise ORDER BY sc.name`, state, district);
    else if (state) rows = all(`SELECT sc.district, COUNT(DISTINCT sc.udise) AS schools, ${AVG} ${FROM} WHERE sc.state = ? GROUP BY sc.district ORDER BY sc.district`, state);
    else rows = all(`SELECT sc.state, COUNT(DISTINCT sc.district) AS districts, COUNT(DISTINCT sc.udise) AS schools, ${AVG} ${FROM} GROUP BY sc.state ORDER BY sc.state`);
    return { totals, rows };
  } finally {
    db.close();
  }
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log(await buildNationalDb());
  console.log((await queryNationalDb(new URLSearchParams())).totals);
}
