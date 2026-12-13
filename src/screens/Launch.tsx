import { useState, type ReactNode } from "react";
import { READ_LANGS } from "../langs";
import { go } from "../router";
import { indianEngineConfigured } from "../speech/stt";
import { useStore } from "../store";
import { useT } from "../i18n";
import { academicYear, INDIA_STATES, schoolCodeOf } from "../score/national";
import type { ClassMeta, Lang } from "../types";
import { TryIt } from "../tryit";
import { BigButton, IconBook, IconHare, IconHouse, IconMic, LangSwitch } from "../ui";

const CLASS_KEY = "padhai-class-set";

const HUBS = {
  teacher: [
    ["#/class", "Class", "launch-teacher"],
    ["#/progress", "Show progress", "launch-progress"],
    ["#/live", "Live class", "launch-live"],
    ["#/test", "Check", ""],
    ["#/report", "Report", ""],
    ["#/curriculum", "Curriculum", ""],
    ["#/content", "Passages", ""],
    ["#/benchmark", "Accuracy check", ""],
  ],
  child: [
    ["#/home", "Reading at home", "launch-home"],
    ["#/self", "Check my own reading", "launch-self"],
    ["#/numeracy", "Numbers check", "launch-numeracy"],
    ["#/practice", "Word practice", ""],
    ["#/prep", "Exam practice", ""],
    ["#/speak", "Speak", "launch-speak"],
  ],
  school: [
    ["#/school", "I'm the head teacher", "launch-school"],
    ["#/district", "Block / district office", "launch-district"],
    ["#/india", "India view", "launch-india"],
  ],
} as const;

export function Launch() {
  const { db, update, reset } = useStore();
  const { t } = useT();
  const [role, setRole] = useState<keyof typeof HUBS | null>(null);
  const [editing, setEditing] = useState(() => localStorage.getItem(CLASS_KEY) !== "1");
  const meta = db.meta ?? { school: "", className: "", grade: 3, teacher: "" };
  function setMeta(patch: Partial<ClassMeta>) {
    update((current) => ({
      ...current,
      meta: { school: "", className: "", grade: 3, teacher: "", ...current.meta, ...patch },
    }));
  }
  function openTeacher() {
    setRole("teacher");
  }
  return (
    <main className="flex min-h-screen flex-col pl-14 pr-4 py-4">
      <header className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h1 className="text-[26px] font-bold leading-tight text-indigo">Padhai Check</h1>
        </div>
        <LangSwitch />
      </header>
      <p className="mt-2 text-[15px] leading-snug">{t("Listen for a minute. See who needs you, and why.")}</p>
      <h2 className="mt-4 text-[18px] font-semibold">{t("Who are you?")}</h2>
      <div className="mt-2 grid grid-cols-1 gap-2 md:grid-cols-3">
        <RoleCard testId="launch-role-teacher" icon={<IconBook />} big title={t("Teacher")} line={t("Check reading. See who needs help.")} on={role === "teacher"} onClick={openTeacher} />
        <RoleCard testId="launch-role-child" icon={<IconHouse />} title={t("Child and parent")} line={t("Read, speak and practise at home.")} on={role === "child"} onClick={() => setRole("child")} />
        <RoleCard testId="launch-role-school" icon={<IconHare />} title={t("School and district")} line={t("Compare classes and schools.")} on={role === "school"} onClick={() => setRole("school")} />
        <RoleCard testId="launch-manch" icon={<IconMic />} title={manchCardTitle(db.uiLang)} line={manchCardLine(db.uiLang)} on={false} onClick={() => go("#/manch")} />
      </div>
      {role === null ? <TryIt /> : null}
      {role === "teacher" && editing ? (
        <form className="mt-2 grid gap-2" data-testid="class-setup" onSubmit={(event) => { event.preventDefault(); localStorage.setItem(CLASS_KEY, "1"); setEditing(false); }}>
          <label className="text-[15px] font-semibold">
            {t("Class name")}
            <input className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.className} onChange={(event) => setMeta({ className: event.target.value.slice(0, 20) })} />
          </label>
          <label className="text-[15px] font-semibold">
            {t("Grade")}
            <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.grade} onChange={(event) => setMeta({ grade: Number(event.target.value) })}>
              {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((grade) => <option key={grade} value={grade}>{t("Grade {g}", { g: grade })}</option>)}
            </select>
          </label>
          <label className="text-[15px] font-semibold">
            State
            <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" data-testid="class-state" value={meta.state ?? "KA"} onChange={(event) => {
              const state = INDIA_STATES.find((item) => item.code === event.target.value);
              setMeta({ state: event.target.value, medium: state?.lang, readLang: state?.lang, year: meta.year || academicYear(new Date()) });
            }}>
              {INDIA_STATES.map((state) => <option key={state.code} value={state.code}>{state.name}</option>)}
            </select>
          </label>
          <label className="text-[15px] font-semibold">
            Academic year
            <input className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" data-testid="class-year" value={meta.year || academicYear(new Date())} onChange={(event) => setMeta({ year: event.target.value.slice(0, 9) })} />
          </label>
          <label className="text-[15px] font-semibold">
            UDISE code
            <input className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" inputMode="numeric" data-testid="class-udise" value={meta.udise ?? ""} onChange={(event) => {
              const udise = event.target.value.replace(/\D/g, "").slice(0, 11);
              setMeta({ udise, schoolCode: udise.length === 11 ? schoolCodeOf(udise) : meta.schoolCode });
            }} />
          </label>
          <label className="text-[15px] font-semibold">
            School code
            <input className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" inputMode="numeric" data-testid="class-code" value={meta.schoolCode ?? ""} onChange={(event) => setMeta({ schoolCode: event.target.value.replace(/\D/g, "").slice(0, 6) })} />
          </label>
          <label className="text-[15px] font-semibold">
            Home language
            <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.homeLang ?? meta.readLang ?? "kn"} onChange={(event) => setMeta({ homeLang: event.target.value as Lang })}>
              {READ_LANGS.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select>
          </label>
          <label className="text-[15px] font-semibold">
            Second grade, if this room has two
            <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.grade2 ?? 0} onChange={(event) => setMeta({ grade2: Number(event.target.value) })}>
              <option value={0}>One grade</option>
              {[1, 2, 3, 4, 5, 6, 7, 8].map((grade) => <option key={grade} value={grade}>{grade}</option>)}
            </select>
          </label>
          <label className="text-[15px] font-semibold">
            {t("Reading language")}
            <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.readLang ?? "kn"} onChange={(event) => setMeta({ readLang: event.target.value as Lang })}>
              {READ_LANGS.map((lang) => <option key={lang.id} value={lang.id}>{lang.label}</option>)}
            </select>
          </label>
          <button type="submit" data-testid="save-class" className="tap rounded-[10px] bg-indigo px-4 text-[18px] font-semibold text-chalk">{t("Save class")}</button>
        </form>
      ) : null}
      {role === "teacher" && !editing ? (
        <button type="button" className="tap mt-2 self-start text-[16px] font-semibold text-indigo underline" onClick={() => setEditing(true)}>{t("Edit class")}</button>
      ) : null}
      {role === "teacher" || role === "school" ? (
        <button type="button" data-testid="launch-adopt" className="tap mt-2 rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => go("#/adopt")}>
          Admin desk
        </button>
      ) : null}
      {role ? (
        <div className="mt-2 grid gap-2">
          {HUBS[role].map(([hash, label, id]) => (
            <button key={hash} type="button" data-testid={id || undefined} className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => go(hash)}>
              {t(label)}
            </button>
          ))}
        </div>
      ) : null}
      <div className="mt-4">
        <BigButton testId="launch-tour" onClick={() => go("#/tour")}>{t("2-minute tour")}</BigButton>
      </div>
      <details className="mt-4">
        <summary className="tap cursor-pointer text-[16px] font-semibold text-indigo">{t("Settings")}</summary>
        <button
          type="button"
          data-testid="demo-toggle"
          className="tap mt-2 flex w-full items-center justify-between rounded-[10px] border-[1.5px] border-indigo px-4 text-[18px] font-semibold text-indigo"
          onClick={() => update((current) => ({ ...current, demoMode: !current.demoMode }))}
        >
          <span>{t("Demo mode")}</span>
          <span className={`rounded-[10px] px-3 py-0.5 ${db.demoMode ? "bg-leaf text-chalk" : "border border-ink/40 text-ink"}`}>{db.demoMode ? t("On") : t("Off")}</span>
        </button>
        <button
          type="button"
          className="tap mt-2 self-start text-[16px] font-semibold text-indigo underline"
          onClick={() => { if (window.confirm(t("Are you sure you want to reset the demo class?"))) reset(); }}
        >
          {t("Reset demo data")}
        </button>
        <div className="mt-2 grid gap-2 text-[15px] leading-snug">
          <p data-testid="privacy">{t("Class records stay on this phone. Live mode uses the browser's speech service unless your school sets its own engine.")}</p>
          <p>
            {db.demoMode
              ? t("Demo readings are playing. Turn demo mode off to use the microphone.")
              : indianEngineConfigured()
                ? t("Child listening uses the Indian speech engine, with word times.")
                : t("Word timing is approximate until an Indian engine URL is set.")}
          </p>
          <p data-testid="limits">{t("No login. Add this page to the home screen to open it like an app.")}</p>
        </div>
      </details>
    </main>
  );
}

function manchCardTitle(lang?: string) {
  if (lang === "hi") return "प्रो की तरह बोलें: कक्षा 11 और ऊपर";
  if (lang === "kn") return "ಪ್ರೊನಂತೆ ಮಾತನಾಡಿ: ತರಗತಿ 11 ಮತ್ತು ಮೇಲೆ";
  return "Speak like a pro: Class 11 and up";
}

function manchCardLine(lang?: string) {
  if (lang === "hi") return "साक्षात्कार, पिच और मंच.";
  if (lang === "kn") return "ಸಂದರ್ಶನ, ಪಿಚ್ ಮತ್ತು ವೇದಿಕೆ.";
  return "Interviews, pitches and the stage.";
}

function RoleCard({ big, testId, icon, title, line, on, onClick }: { big?: boolean; testId: string; icon: ReactNode; title: string; line: string; on: boolean; onClick: () => void }) {
  return (
    <button type="button" data-testid={testId} aria-pressed={on} onClick={onClick} className={`tap flex items-start gap-2 rounded-[10px] border-[1.5px] text-left ${big ? "py-6 px-3 md:col-span-3" : "p-2"} ${on ? "border-indigo bg-indigo/5" : "border-indigo"}`}>
      <span className="text-indigo">{icon}</span>
      <span>
        <span className={`block font-semibold text-indigo ${big ? "text-[28px]" : "text-[18px]"}`}>{title}</span>
        <span className="block text-[15px] leading-snug">{line}</span>
      </span>
    </button>
  );
}
