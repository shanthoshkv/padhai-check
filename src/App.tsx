import { lazy, Suspense, useEffect, useState } from "react";
import { parseHash, go, type Route } from "./router";
import { Assess } from "./screens/Assess";
import { Dashboard } from "./screens/Dashboard";
import { Home, HomeStudent } from "./screens/Home";
import { Launch } from "./screens/Launch";
import { PassageScreen, VariantsScreen } from "./screens/Passage";
import { ReportScreen } from "./screens/Report";
import { Practice } from "./screens/Practice";
import { Student } from "./screens/Student";
import { TeacherCard } from "./screens/TeacherCard";
import { useT } from "./i18n";
import { StatusBadge } from "./status";
import { Tour } from "./tour";
import { IconBook, IconHare, IconHouse } from "./ui";

// Office/secondary screens load on demand; Launch, Dashboard and Assess stay eager for offline-first teacher flow.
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

/** Office screens are used on a laptop or tablet, so they get a wide page and no phone nav. */
const WIDE: Route["name"][] = ["school", "district", "curriculum", "benchmark", "india", "mela"];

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
  const wide = WIDE.includes(route.name);
  const hideNav =
    wide || route.name === "launch" || route.name === "test" || route.name === "home" || route.name === "homeStudent" || route.name === "parent" || route.name === "self" || route.name === "numeracy" || childPractice;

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
  else if (route.name === "mela") screen = <Mela />;
  else if (route.name === "self") screen = <Self />;
  else if (route.name === "numeracy") screen = <Numeracy />;

  return (
    <div className="min-h-screen bg-paper text-ink" lang={lang}>
      <StatusBadge />
      <Tour route={route} />
      <div key={generation} className={`mx-auto min-h-screen w-full border-x border-rule notebook ${hideNav ? "" : "pb-24"}`}>
        <Suspense fallback={<p className="p-6 text-[18px]">…</p>}>{screen}</Suspense>
      </div>
      {hideNav ? null : (
        <nav className="no-print fixed bottom-0 left-1/2 grid w-full -translate-x-1/2 grid-cols-3 bg-slate text-chalk">
          <NavButton hash="#/class" label={t("Class")}>
            <IconHouse />
          </NavButton>
          <NavButton hash="#/test" label={t("Check")}>
            <IconBook />
          </NavButton>
          <NavButton hash="#/practice" label={t("Practice")}>
            <IconHare />
          </NavButton>
        </nav>
      )}
    </div>
  );
}

function NavButton({ hash, label, children }: { hash: string; label: string; children: React.ReactNode }) {
  const on = location.hash.startsWith(hash);
  return (
    <button type="button" className="tap flex flex-col items-center justify-center gap-1 pb-1 text-[14px] font-semibold" onClick={() => go(hash)} aria-current={on ? "page" : undefined}>
      {children}
      <span className={`border-b-2 ${on ? "border-chalk" : "border-transparent"}`}>{label}</span>
    </button>
  );
}
