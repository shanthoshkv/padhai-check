import { useEffect, useState } from "react";
import { useT } from "../i18n";
import { EXAM_SECONDS } from "../prep/build";
import type { PrepItem } from "../prep/types";
import { go, queryOf } from "../router";
import { speak } from "../speech/tts";
import { useStore } from "../store";
import type { DB, Lang } from "../types";
import { BigButton, Top } from "../ui";
import { OmrSheet } from "./PrintSheets";

const EXAMS = [
  ["jnvst", "JNVST practice"],
  ["nmms", "NMMS practice"],
  ["aissee", "AISSEE practice"],
  ["kseat", "Karnataka scholarship practice"],
] as const;

const LOAD: Record<string, () => Promise<{ items: PrepItem[] }>> = {
  "jnvst-en": () => import("../prep/items/jnvst.en"),
  "jnvst-hi": () => import("../prep/items/jnvst.hi"),
  "jnvst-kn": () => import("../prep/items/jnvst.kn"),
  "nmms-en": () => import("../prep/items/nmms.en"),
  "nmms-hi": () => import("../prep/items/nmms.hi"),
  "nmms-kn": () => import("../prep/items/nmms.kn"),
  "aissee-en": () => import("../prep/items/aissee.en"),
  "aissee-hi": () => import("../prep/items/aissee.hi"),
  "aissee-kn": () => import("../prep/items/aissee.kn"),
  "kseat-en": () => import("../prep/items/kseat.en"),
  "kseat-hi": () => import("../prep/items/kseat.hi"),
  "kseat-kn": () => import("../prep/items/kseat.kn"),
};

const SKILLS = ["reading", "synonym", "analogy", "odd", "completion", "series", "coding", "verbal"];

function langOf(lang: Lang | undefined): "en" | "hi" | "kn" {
  return lang === "hi" || lang === "kn" ? lang : "en";
}

function queueOf(items: PrepItem[], db: DB, studentId: string, exam: string, weakest: boolean, mock: boolean): PrepItem[] {
  if (mock) return items;
  if (!weakest) return items.slice(0, 10);
  const logs = (db.prepLog ?? []).filter((row) => row.studentId === studentId && row.exam === exam);
  let skill = SKILLS[0];
  let worst = 2;
  for (const name of SKILLS) {
    const rows = logs.filter((row) => row.skill === name);
    const acc = rows.length ? rows.filter((row) => row.correct).length / rows.length : 0;
    if (acc < worst) {
      worst = acc;
      skill = name;
    }
  }
  const picked = items.filter((item) => item.skill === skill);
  return (picked.length ? picked : items).slice(0, 10);
}

export function Prep() {
  const { db, update } = useStore();
  const { t } = useT();
  const student = db.students.find((item) => item.id === queryOf(location.hash).get("student")) ?? db.students[0];
  const [exam, setExam] = useState<string | null>(null);
  const [mode, setMode] = useState<"practice" | "timed" | "mock" | null>(null);
  const [weakest, setWeakest] = useState(false);
  const [items, setItems] = useState<PrepItem[]>([]);
  const [cursor, setCursor] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const [left, setLeft] = useState(60);
  const [omr, setOmr] = useState(false);
  const lang = langOf(student?.lang);

  useEffect(() => {
    if (!exam) return;
    let stop = false;
    void (LOAD[`${exam}-${lang}`] ?? LOAD[`${exam}-en`])().then((mod) => {
      if (!stop) setItems(mod.items);
    });
    return () => {
      stop = true;
    };
  }, [exam, lang]);

  const queue = exam && student ? queueOf(items, db, student.id, exam, weakest, mode === "mock") : [];
  const item = queue[cursor];
  const seconds = EXAM_SECONDS[exam ?? "kseat"] ?? 60;

  useEffect(() => {
    if (mode !== "timed" || picked != null || !item) return;
    setLeft(seconds);
    const id = window.setInterval(() => {
      setLeft((value) => (value <= 1 ? 0 : value - 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [mode, cursor, seconds, item?.id, picked]);

  useEffect(() => {
    if (mode === "timed" && left === 0 && picked == null && item) choose(-1);
    // choose is stable enough for the timeout.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [left, mode, picked, item?.id]);

  function choose(index: number) {
    if (!student || !exam || !item || picked != null) return;
    const correct = index === item.answer;
    update((current) => ({
      ...current,
      prepLog: [...(current.prepLog ?? []), { id: `prep-${student.id}-${Date.now()}`, studentId: student.id, itemId: item.id, exam, skill: item.skill, correct, ms: Math.max(0, seconds - left) * 1000, at: new Date().toISOString() }],
    }));
    setPicked(index);
  }

  if (omr && exam) return <OmrSheet title={t("Exam practice")} count={queue.length || 40} />;

  return (
    <main data-testid="prep">
      <Top title={t("Exam practice")} onBack={() => go(student ? `#/student/${student.id}` : "#/class")} />
      <div className="grid gap-3 pl-14 pr-4 py-4">
        <p className="text-[18px]">{t("This is practice, not a selection test.")}</p>
        {!exam ? (
          EXAMS.map(([id, label]) => (
            <BigButton key={id} tone="paper" onClick={() => setExam(id)}>{t(label)}</BigButton>
          ))
        ) : !mode ? (
          <>
            <BigButton onClick={() => setMode("practice")}>{t("Practice set")}</BigButton>
            <BigButton tone="paper" onClick={() => setMode("timed")}>{t("Timed set")}</BigButton>
            <BigButton tone="paper" onClick={() => setMode("mock")}>{t("Mock")}</BigButton>
            <BigButton tone="paper" onClick={() => { setWeakest(true); setMode("practice"); }}>{t("Weakest skill")}</BigButton>
            <SkillHeat db={db} exam={exam} />
          </>
        ) : !item ? (
          <p className="text-[20px]">{t("Words mastered: {n}", { n: 0 })}</p>
        ) : (
          <section className="grid gap-3">
            {mode === "timed" ? <p className="text-[18px] font-semibold">{left}s</p> : null}
            <p className="text-[22px] font-bold leading-snug" lang={lang}>{item.stem}</p>
            <BigButton tone="paper" onClick={() => void speak(`${item.stem}. ${item.options.join(". ")}`, lang)}>{t("Read the question to me")}</BigButton>
            {item.options.map((option, index) => (
              <BigButton key={option} tone={picked == null ? "paper" : index === item.answer ? "marigold" : "paper"} onClick={() => choose(index)}>{option}</BigButton>
            ))}
            {picked != null ? <p className="text-[18px]">{item.explanation}</p> : null}
            {picked != null && cursor + 1 < queue.length ? (
              <BigButton onClick={() => { setCursor((value) => value + 1); setPicked(null); }}>{t("Next step")}</BigButton>
            ) : null}
            {mode === "mock" ? <BigButton tone="paper" onClick={() => { setOmr(true); window.setTimeout(() => window.print(), 300); }}>{t("Print OMR")}</BigButton> : null}
          </section>
        )}
      </div>
    </main>
  );
}

function SkillHeat({ db, exam }: { db: DB; exam: string }) {
  return (
    <div className="grid grid-cols-8 gap-1" data-testid="prep-heat" aria-label="practice">
      {db.students.slice(0, 8).flatMap((student) => SKILLS.map((skill) => {
        const rows = (db.prepLog ?? []).filter((row) => row.studentId === student.id && row.exam === exam && row.skill === skill);
        const acc = rows.length ? rows.filter((row) => row.correct).length / rows.length : 0;
        return <div key={`${student.id}-${skill}`} title={`${student.name} ${skill}`} className="h-8 rounded-[4px]" style={{ background: `rgba(31,47,143,${rows.length ? 0.25 + acc * 0.75 : 0.08})` }} />;
      }))}
    </div>
  );
}
