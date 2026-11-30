import { useEffect, useState } from "react";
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
import { IconBook, IconHare, IconHouse } from "./ui";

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
  const childPractice = location.hash.includes("child=1");
  const hideNav = route.name === "launch" || route.name === "test" || route.name === "home" || route.name === "homeStudent" || childPractice;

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

  return (
    <div className="min-h-screen bg-paper text-ink">
      <div key={generation} className={`mx-auto min-h-screen w-full max-w-[640px] border-x border-rule notebook ${hideNav ? "" : "pb-24"}`}>
        {screen}
      </div>
      {hideNav ? null : (
        <nav className="no-print fixed bottom-0 left-1/2 grid w-full max-w-[640px] -translate-x-1/2 grid-cols-3 bg-slate text-chalk">
          <NavButton hash="#/class" label="Class">
            <IconHouse />
          </NavButton>
          <NavButton hash="#/test" label="Check">
            <IconBook />
          </NavButton>
          <NavButton hash="#/practice" label="Practice">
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
