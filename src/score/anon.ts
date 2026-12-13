import type { DB } from "../types";

function fnv(s: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(16).padStart(8, "0");
}

/** Anonymised CSV: salted hash key, no names/ids/audio, month only. ponytail: FNV is non-reversible in practice, not cryptographic; use SHA-256 for public release. */
export function anonCsv(db: DB, salt = Math.random().toString(36).slice(2)): string {
  const rows = ["student_key,lang,grade,level,wcpm,accuracy,aser_level,month"];
  for (const a of db.attempts) {
    if (a.source === "practice" || a.unclear) continue;
    const s = db.students.find((x) => x.id === a.studentId);
    const p = db.passages.find((x) => x.id === a.passageId);
    rows.push([fnv(salt + a.studentId), p?.lang ?? s?.lang ?? "", p?.grade ?? db.meta?.grade ?? "", p?.level ?? "", a.wcpm.toFixed(1), a.accuracy.toFixed(3), a.levelAssigned, a.at.slice(0, 7)].join(","));
  }
  return rows.join("\n");
}
