import { useEffect, useState } from "react";
import { go } from "../router";
import { aserLevel } from "../score/aser";
import {
  addProvision,
  addVisit,
  canSee,
  chapterFor,
  fridayOf,
  isHoliday,
  issuePin,
  loadSampleBlock,
  loadSession,
  loadStore,
  markQuiet,
  noteExport,
  packetsCsv,
  parseStore,
  periodLeft,
  isoWeek,
  pinOk,
  saveSession,
  saveStore,
  schoolCodeOf,
  signChapter,
  signIn,
  startPeriod,
  submitWeek,
  wall,
  type AdminRole,
  type AdminSession,
  type NationalDB,
} from "../score/national";
import { useStore } from "../store";

const ROLES: AdminRole[] = ["national", "state", "district", "block", "cluster", "hm", "auditor"];

function download(name: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: "text/plain" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  URL.revokeObjectURL(url);
}

function clock(ms: number): string {
  const s = Math.ceil(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
}

export function Adopt() {
  const { db, update } = useStore();
  const [store, setStore] = useState<NationalDB>(loadStore);
  const [session, setSession] = useState<AdminSession | null>(loadSession);
  const [role, setRole] = useState<AdminRole>("block");
  const [scope, setScope] = useState("Yelahanka");
  const [name, setName] = useState("");
  const [msg, setMsg] = useState("");
  const [visitFor, setVisitFor] = useState("");
  const [visitText, setVisitText] = useState("");
  const [pin, setPin] = useState("");
  const [udise, setUdise] = useState("");
  const [left, setLeft] = useState(periodLeft);
  const code = db.meta?.udise ? schoolCodeOf(db.meta.udise) : db.meta?.schoolCode ?? "";
  const chapter = chapterFor(store, db.meta?.state ?? "KA");
  const numbers = wall(store.packets, code);
  const friday = fridayOf(new Date());
  const holiday = isHoliday(db.meta?.state ?? "KA", friday);

  useEffect(() => {
    const id = window.setInterval(() => setLeft(periodLeft()), 1000);
    return () => window.clearInterval(id);
  }, []);

  function commit(next: NationalDB) {
    saveStore(next);
    setStore(next);
  }
  function enter(next: AdminSession | null) {
    saveSession(next);
    setSession(next);
  }

  const visible = session ? store.packets.filter((p) => canSee(session, p)) : [];
  const quiet = session
    ? store.provisions.filter((p) => canSee(session, p) && markQuiet(p.state, store.packets.filter((x) => x.udise === p.udise).map((x) => x.submittedAt).sort().at(-1), new Date()))
    : [];
  const week = isoWeek(new Date());
  const rows = db.students.map((student) => {
    const check = [...db.attempts].reverse().find((a) => a.studentId === student.id && a.source !== "practice" && isoWeek(new Date(a.at)) === week);
    const absent = db.absences.some((a) => a.studentId === student.id && isoWeek(new Date(a.at)) === week);
    return { name: student.name, status: absent && !check ? "Absent" : check ? "Heard" : "Not heard", level: check ? aserLevel(check.levelAssigned, check.accuracy) : "", wcpm: check ? Math.round(check.wcpm) : "" };
  });

  return (
    <main className="grid gap-4 py-4 pl-14 pr-4" data-testid="adopt">
      <header className="flex items-center justify-between gap-3">
        <button type="button" className="text-[16px] font-semibold text-indigo underline" onClick={() => go("#/")}>Back</button>
        <h1 className="text-[26px] font-bold text-indigo">Admin desk</h1>
      </header>
      <button type="button" data-testid="open-nationaldb" className="tap rounded-[10px] bg-indigo px-3 text-[18px] font-semibold text-chalk" onClick={() => go("#/nationaldb")}>
        National database
      </button>
      <p className="text-[16px]">Names and recordings stay on this phone. Admins read class counts for their own posting. A demo class cannot be submitted.</p>

      <section className="grid gap-2 rounded-[10px] border border-indigo p-3">
        <h2 className="text-[20px] font-semibold">This class</h2>
        <p className="text-[18px]">{db.meta?.school || "School"} · {db.meta?.className || "Class"} · {db.meta?.state || "KA"} · {db.meta?.year || ""}</p>
        <p className="text-[16px]">School code {code || "—"} · UDISE {db.meta?.udise || "not set"} · {db.demoMode ? "Demo on" : "Live class"}</p>
        {db.meta?.grade2 ? <p className="text-[16px]">Multi-grade {db.meta.grade} and {db.meta.grade2}</p> : null}
        <p className="text-[18px]" data-testid="wall-numbers">Heard this month: {numbers.heard}. Still at letter or word level: {numbers.early}. Classes submitted: {numbers.classes}.</p>
        <p className="text-[16px]">Chapter: {chapter.title}. {chapter.signed ? `Signed by ${chapter.signedBy}.` : "Waiting for a state reviewer."}</p>
        {holiday ? <p className="text-[16px]">This Friday is a holiday. A quiet school is not marked late.</p> : null}
        <p className="text-[16px]">{left > 0 ? `Period ${clock(left)} left.` : "No period running."}</p>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-testid="submit-week" className="tap rounded-[10px] bg-indigo px-3 text-[18px] font-semibold text-chalk" onClick={() => {
            const done = submitWeek(store, db);
            commit(done.store);
            setMsg(done.error ?? `Submitted ${done.packet?.week}. Counts only.`);
          }}>Send this week</button>
          <button type="button" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => { startPeriod(); setLeft(periodLeft()); }}>Start 40-minute period</button>
          <button type="button" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => update((c) => ({ ...c, meta: { school: "", className: "", grade: 3, teacher: "", ...c.meta, locked: true } }))}>Lock this phone</button>
        </div>
        <form className="flex flex-wrap items-center gap-2" onSubmit={(event) => {
          event.preventDefault();
          if (!pinOk(store, code, pin)) { setMsg("That PIN is not valid today."); return; }
          update((c) => ({ ...c, meta: { school: "", className: "", grade: 3, teacher: "", ...c.meta, locked: false } }));
          setMsg("Class unlocked for today.");
        }}>
          <input className="rounded-[10px] border border-indigo px-3 text-[18px]" inputMode="numeric" placeholder="Guest PIN" value={pin} onChange={(event) => setPin(event.target.value.slice(0, 4))} />
          <button type="submit" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo">Unlock</button>
        </form>
        {msg ? <p className="text-[16px]" data-testid="adopt-msg">{msg}</p> : null}
      </section>

      <section className="inspect grid gap-2">
        <h2 className="text-[20px] font-semibold">Inspection page</h2>
        <p className="text-[16px]">Teacher {db.meta?.teacher || "—"} · Week {week} · Medium {db.meta?.medium || db.meta?.readLang || "—"} · Home language {db.meta?.homeLang || "—"}</p>
        <table className="w-full text-left text-[16px]">
          <thead><tr><th>Child</th><th>This week</th><th>Level</th><th>WCPM</th></tr></thead>
          <tbody>
            {rows.map((row) => <tr key={row.name}><td>{row.name}</td><td>{row.status}</td><td>{row.level}</td><td>{row.wcpm}</td></tr>)}
          </tbody>
        </table>
        <p className="text-[16px]">Teacher signature _______________ &nbsp; Date _______________</p>
        <button type="button" className="no-print tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => window.print()}>Print</button>
      </section>

      <section className="no-print grid gap-2 rounded-[10px] border border-indigo p-3">
        <h2 className="text-[20px] font-semibold">Admin sign-in</h2>
        <p className="text-[16px]">Read-only on scores. A block officer sees that block. The national desk sees every summary and cannot open a child.</p>
        {session ? (
          <p className="text-[18px]" data-testid="admin-session">{session.role} · {session.scope} · {session.name}</p>
        ) : null}
        <div className="grid gap-2 md:grid-cols-3">
          <select className="rounded-[10px] border border-indigo px-3 text-[18px]" value={role} onChange={(event) => setRole(event.target.value as AdminRole)}>
            {ROLES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <input className="rounded-[10px] border border-indigo px-3 text-[18px]" placeholder="Posting" value={scope} onChange={(event) => setScope(event.target.value)} />
          <input className="rounded-[10px] border border-indigo px-3 text-[18px]" placeholder="Your name" value={name} onChange={(event) => setName(event.target.value)} />
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" data-testid="admin-signin" className="tap rounded-[10px] bg-indigo px-3 text-[18px] font-semibold text-chalk" onClick={() => {
            const done = signIn(store, role, scope, name);
            commit(done.store);
            enter(done.session);
          }}>Sign in</button>
          <button type="button" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => enter(null)}>Sign out</button>
        </div>
        {session?.role === "hm" ? (
          <button type="button" className="tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => {
            const done = issuePin(store, session, session.scope);
            commit(done.store);
            setMsg(done.error ?? `Today's guest PIN is ${done.pin}. It dies at midnight.`);
          }}>Issue today's guest PIN</button>
        ) : null}
        {session?.role === "state" || session?.role === "national" ? (
          <div className="grid gap-2">
            <button type="button" className="tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => {
              const done = loadSampleBlock(store, session);
              commit(done.store);
              setMsg(done.error ?? "Sample Yelahanka list loaded. Demo scores still cannot be sent.");
            }}>Load sample UDISE list</button>
            <form className="flex flex-wrap gap-2" onSubmit={(event) => {
              event.preventDefault();
              const done = addProvision(store, session, { udise, state: scope.length === 2 ? scope : "KA", district: "District", block: "Block", cluster: "Cluster", name: `School ${udise.slice(-4)}` });
              commit(done.store);
              setMsg(done.error ?? `Added ${udise}.`);
            }}>
              <input className="rounded-[10px] border border-indigo px-3 text-[18px]" inputMode="numeric" placeholder="11-digit UDISE" value={udise} onChange={(event) => setUdise(event.target.value.replace(/\D/g, "").slice(0, 11))} />
              <button type="submit" className="tap rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo">Add school</button>
            </form>
            <button type="button" className="tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => {
              const state = session.role === "state" ? session.scope : db.meta?.state ?? "TN";
              const done = signChapter(store, session, state, name || session.name);
              commit(done.store);
              setMsg(done.error ?? `Signed the ${state} chapter pack.`);
            }}>Sign this state's chapter pack</button>
          </div>
        ) : null}
        {session?.role === "cluster" ? (
          <form className="grid gap-2" onSubmit={(event) => {
            event.preventDefault();
            const done = addVisit(store, session, visitFor, visitText);
            commit(done.store);
            setMsg(done.error ?? "Visit note saved. Scores were not changed.");
          }}>
            <input className="rounded-[10px] border border-indigo px-3 text-[18px]" placeholder="UDISE" value={visitFor} onChange={(event) => setVisitFor(event.target.value.replace(/\D/g, "").slice(0, 11))} />
            <input className="rounded-[10px] border border-indigo px-3 text-[18px]" placeholder="Visit note" value={visitText} onChange={(event) => setVisitText(event.target.value)} />
            <button type="submit" className="tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo">Save visit note</button>
          </form>
        ) : null}
      </section>

      {session?.role === "auditor" ? (
        <section className="grid gap-2">
          <h2 className="text-[20px] font-semibold">Access log</h2>
          <ul className="grid gap-1 text-[16px]">
            {store.audit.slice(-30).reverse().map((row, i) => <li key={`${row.at}-${i}`}>{row.at.slice(0, 16)} · {row.action} · {row.role} · {row.scope} · {row.detail}</li>)}
          </ul>
        </section>
      ) : session ? (
        <section className="grid gap-2">
          <h2 className="text-[20px] font-semibold">Weeks in this posting</h2>
          <p className="text-[16px]">{visible.length} submitted. {quiet.length} schools quiet for 21 days.</p>
          <ul className="grid gap-1 text-[16px]">
            {quiet.slice(0, 12).map((p) => <li key={p.udise}>{p.name} · {p.udise} · {p.block}</li>)}
          </ul>
          <table className="w-full text-left text-[16px]">
            <thead><tr><th>School</th><th>Class</th><th>Week</th><th>Heard</th><th>NIPUN</th><th>Flag</th></tr></thead>
            <tbody>
              {visible.slice(-20).reverse().map((p) => (
                <tr key={p.id}><td>{p.school}</td><td>{p.className}</td><td>{p.week}</td><td>{p.assessed}/{p.onRoll}</td><td>{p.atNipun}</td><td>{p.anomaly ? "Hear again" : ""}</td></tr>
              ))}
            </tbody>
          </table>
          <button type="button" className="tap self-start rounded-[10px] border border-indigo px-3 text-[18px] font-semibold text-indigo" onClick={() => {
            commit(noteExport(store, session, "weeks"));
            download(`padhai-weeks-${session.scope}.csv`, packetsCsv(visible));
          }}>Export counts</button>
        </section>
      ) : null}

      <section className="no-print flex flex-wrap gap-2 text-[16px]">
        <button type="button" className="underline" onClick={() => download("padhai-national.json", JSON.stringify({ kind: "padhai-national", version: 1, ...store }))}>Save national file</button>
        <label className="underline">
          Open national file
          <input type="file" accept="application/json" className="sr-only" onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void file.text().then((raw) => {
              const next = parseStore(raw);
              setMsg(next ? "National file opened on this phone." : "That file is not a Padhai national file.");
              if (next) commit(next);
            });
          }} />
        </label>
      </section>
    </main>
  );
}
