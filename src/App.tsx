import { lazy, Suspense, useEffect, useState } from "react";
import { ReadAloud } from "./readaloud";
import { parseHash, go, type Route } from "./router";
import { Assess } from "./screens/Assess";
import { Dashboard } from "./screens/Dashboard";
import { Launch } from "./screens/Launch";
import { useT } from "./i18n";
import { StatusBadge } from "./status";
import { IconBook, IconHare, IconHouse } from "./ui";

// Launch, Dashboard and Assess stay eager. Every other screen is a lazy chunk so the main file stays within 360 kB.
const Home = lazy(() => import("./screens/Home").then((m) => ({ default: m.Home })));
const HomeStudent = lazy(() => import("./screens/Home").then((m) => ({ default: m.HomeStudent })));
const PassageScreen = lazy(() => import("./screens/Passage").then((m) => ({ default: m.PassageScreen })));
const VariantsScreen = lazy(() => import("./screens/Passage").then((m) => ({ default: m.VariantsScreen })));
const ReportScreen = lazy(() => import("./screens/Report").then((m) => ({ default: m.ReportScreen })));
const Practice = lazy(() => import("./screens/Practice").then((m) => ({ default: m.Practice })));
const Student = lazy(() => import("./screens/Student").then((m) => ({ default: m.Student })));
const TeacherCard = lazy(() => import("./screens/TeacherCard").then((m) => ({ default: m.TeacherCard })));
const School = lazy(() => import("./screens/School").then((m) => ({ default: m.School })));
const District = lazy(() => import("./screens/District").then((m) => ({ default: m.District })));
const Content = lazy(() => import("./screens/Content").then((m) => ({ default: m.Content })));
const Curriculum = lazy(() => import("./screens/Curriculum").then((m) => ({ default: m.Curriculum })));
const Benchmark = lazy(() => import("./screens/Benchmark").then((m) => ({ default: m.Benchmark })));
const Parent = lazy(() => import("./screens/Parent").then((m) => ({ default: m.Parent })));
const India = lazy(() => import("./screens/India").then((m) => ({ default: m.India })));
const Mela = lazy(() => import("./screens/Mela").then((m) => ({ default: m.Mela })));
const Self = lazy(() => import("./screens/Self").then((m) => ({ default: m.Self })));
const Numeracy = lazy(() => import("./screens/Numeracy").then((m) => ({ default: m.Numeracy })));
const Prep = lazy(() => import("./screens/Prep").then((m) => ({ default: m.Prep })));
const Speak = lazy(() => import("./screens/Speak").then((m) => ({ default: m.Speak })));
const Tour = lazy(() => import("./tour").then((m) => ({ default: m.Tour })));
const Listen = lazy(() => import("./screens/Listen").then((m) => ({ default: m.Listen })));
const Mats = lazy(() => import("./screens/Mats").then((m) => ({ default: m.Mats })));
const News = lazy(() => import("./screens/News").then((m) => ({ default: m.News })));
const Friday = lazy(() => import("./screens/Friday").then((m) => ({ default: m.Friday })));
const Adopt = lazy(() => import("./screens/Adopt").then((m) => ({ default: m.Adopt })));
const LiveClass = lazy(() => import("./screens/LiveClass").then((m) => ({ default: m.LiveClass })));
const Progress = lazy(() => import("./screens/Progress").then((m) => ({ default: m.Progress })));
const NationalDb = lazy(() => import("./screens/NationalDb").then((m) => ({ default: m.NationalDb })));
const Manch = lazy(() => import("./manch/Manch").then((m) => ({ default: m.Manch })));

/** Office screens are used on a laptop or tablet, so they get a wide page and no phone nav. */
const WIDE: Route["name"][] = ["school", "district", "curriculum", "benchmark", "india", "mela", "adopt", "nationaldb"];

function useRoute(): { route: Route; generation: number } {
  const [route, setRoute] = useState<Route>(() => parseHash(location.hash));
  const [generation, setGeneration] = useState(0);
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(location.hash));
      setGeneration((count) => count + 1);
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  return { route, generation };
}

export function App() {
  const { route, generation } = useRoute();
  const { t, lang } = useT();
  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);
  const childPractice = location.hash.includes("child=1");
  const [hub, setHub] = useState<null | "teacher" | "child" | "school">(null);
  const wide = WIDE.includes(route.name);
  const hideNav =
    wide || route.name === "launch" || route.name === "test" || route.name === "home" || route.name === "homeStudent" || route.name === "parent" || route.name === "self" || route.name === "numeracy" || route.name === "speak" || route.name === "manch" || childPractice;

  let screen = <Launch />;
  if (route.name === "class") screen = <Dashboard />;
  else if (route.name === "test") screen = <Assess />;
  else if (route.name === "result") screen = <TeacherCard id={route.id} />;
  else if (route.name === "student") screen = <Student id={route.id} />;
  else if (route.name === "practice") screen = <Practice id={route.id} />;
  else if (route.name === "home") screen = <Home />;
  else if (route.name === "homeStudent") screen = <HomeStudent id={route.id} />;
  else if (route.name === "passage") screen = <PassageScreen />;
  else if (route.name === "variants") screen = <VariantsScreen />;
  else if (route.name === "report") screen = <ReportScreen />;
  else if (route.name === "school") screen = <School />;
  else if (route.name === "district") screen = <District />;
  else if (route.name === "content") screen = <Content />;
  else if (route.name === "curriculum") screen = <Curriculum />;
  else if (route.name === "benchmark") screen = <Benchmark />;
  else if (route.name === "parent") screen = <Parent />;
  else if (route.name === "india") screen = <India />;
  else if (route.name === "adopt") screen = <Adopt />;
  else if (route.name === "live") screen = <LiveClass />;
  else if (route.name === "mela") screen = <Mela />;
  else if (route.name === "self") screen = <Self />;
  else if (route.name === "numeracy") screen = <Numeracy />;
  else if (route.name === "prep") screen = <Prep />;
  else if (route.name === "speak") screen = <Speak />;
  else if (route.name === "listen") screen = <Listen />;
  else if (route.name === "mats") screen = <Mats />;
  else if (route.name === "news") screen = <News />;
  else if (route.name === "friday") screen = <Friday />;
  else if (route.name === "progress") screen = <Progress />;
  else if (route.name === "nationaldb") screen = <NationalDb />;
  else if (route.name === "manch") screen = <Manch rest={route.rest} />;

  return (
    <div className="min-h-screen bg-paper text-ink" lang={lang}>
      <StatusBadge />
      <ReadAloud raised={!hideNav} />
      <Suspense fallback={null}><Tour route={route} /></Suspense>
      <div key={generation} className={`mx-auto min-h-screen w-full border-x border-rule notebook ${hideNav ? "pb-16" : "pb-40"}`}>
        <Suspense fallback={<p className="p-6 text-[18px]">…</p>}>{screen}</Suspense>
      </div>
      {hideNav ? null : (
        <>
          {hub ? (
            <div className="no-print fixed bottom-16 left-1/2 z-40 grid max-h-[50vh] w-full -translate-x-1/2 gap-2 overflow-y-auto bg-paper p-3">
              {HUBS[hub].map(([hash, label]) => (
                <button key={hash} type="button" className="tap rounded-[10px] border-[1.5px] border-indigo px-3 text-left text-[18px] font-semibold text-indigo" onClick={() => { setHub(null); go(hash); }}>
                  {t(label)}
                </button>
              ))}
            </div>
          ) : null}
          <nav className="no-print fixed bottom-0 left-1/2 grid w-full -translate-x-1/2 grid-cols-3 bg-slate text-chalk">
            <NavButton on={hub === "teacher"} label={t("Teacher")} onClick={() => setHub(hub === "teacher" ? null : "teacher")}>
              <IconHouse />
            </NavButton>
            <NavButton on={hub === "child"} label={t("Child and parent")} onClick={() => setHub(hub === "child" ? null : "child")}>
              <IconBook />
            </NavButton>
            <NavButton on={hub === "school"} label={t("School and district")} onClick={() => setHub(hub === "school" ? null : "school")}>
              <IconHare />
            </NavButton>
          </nav>
        </>
      )}
    </div>
  );
}

const HUBS = {
  teacher: [["#/class", "Class"], ["#/progress", "Show progress"], ["#/live", "Live class"], ["#/test", "Check"], ["#/practice", "Practice"], ["#/report", "Report"], ["#/content", "Passages"], ["#/curriculum", "Curriculum"], ["#/benchmark", "Accuracy check"], ["#/prep", "Exam practice"]],
  child: [["#/home", "Home"], ["#/self", "Check my own reading"], ["#/numeracy", "Numbers"], ["#/practice", "Practice"], ["#/speak", "Speak"]],
  school: [["#/school", "I'm the head teacher"], ["#/district", "Block / district office"], ["#/india", "India"], ["#/adopt", "Admin desk"], ["#/mela", "Mela"]],
} as const;

function NavButton({ on, label, onClick, children }: { on: boolean; label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" className="tap flex flex-col items-center justify-center gap-1 pb-1 text-[14px] font-semibold" onClick={onClick} aria-current={on ? "page" : undefined}>
      {children}
      <span className={`border-b-2 ${on ? "border-chalk" : "border-transparent"}`}>{label}</span>
    </button>
  );
}
