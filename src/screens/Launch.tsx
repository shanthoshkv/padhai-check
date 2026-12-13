import { go } from "../router";
import { indianEngineConfigured } from "../speech/stt";
import { useStore } from "../store";
import { useT } from "../i18n";
import type { ClassMeta, Lang } from "../types";
import { BigButton, IconBook, IconHouse, LangSwitch } from "../ui";

const READ: Lang[] = ["kn", "hi", "en", "ta", "te", "mr"];

export function Launch() {
  const { db, update, reset } = useStore();
  const { t } = useT();
  const meta = db.meta ?? { school: "", className: "", grade: 3, teacher: "" };
  function setMeta(patch: Partial<ClassMeta>) {
    update((current) => ({
      ...current,
      meta: { school: "", className: "", grade: 3, teacher: "", ...current.meta, ...patch },
    }));
  }
  return (
    <main className="flex min-h-screen flex-col pl-14 pr-4 py-8">
      <p className="text-[40px] font-bold leading-tight text-indigo" lang="kn">
        ಪಢಾಯಿ ಚೆಕ್
      </p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight">Padhai Check</h1>
      <p className="mt-3 max-w-[22ch] text-[19px] leading-snug">{t("Listen for a minute. See who needs you, and why.")}</p>
      <div className="mt-4">
        <LangSwitch />
      </div>
      <form className="mt-4 grid gap-2" data-testid="class-setup" onSubmit={(event) => event.preventDefault()}>
        <label className="text-[16px] font-semibold">
          {t("Class name")}
          <input className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.className} onChange={(event) => setMeta({ className: event.target.value.slice(0, 20) })} />
        </label>
        <label className="text-[16px] font-semibold">
          {t("Grade")}
          <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.grade} onChange={(event) => setMeta({ grade: Number(event.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((grade) => <option key={grade} value={grade}>{t("Grade {g}", { g: grade })}</option>)}
          </select>
        </label>
        <label className="text-[16px] font-semibold">
          {t("Reading language")}
          <select className="mt-1 w-full rounded-[10px] border border-indigo px-3 text-[18px]" value={meta.readLang ?? "kn"} onChange={(event) => setMeta({ readLang: event.target.value as Lang })}>
            {READ.map((lang) => <option key={lang} value={lang}>{lang}</option>)}
          </select>
        </label>
      </form>
      <div className="mt-8 grid gap-3">
        <BigButton testId="launch-tour" tone="marigold" onClick={() => go("#/tour")}>
          {t("2-minute tour")}
        </BigButton>
        <BigButton testId="launch-teacher" onClick={() => go("#/class")}>
          <IconBook /> {t("I'm the teacher")}
        </BigButton>
        <BigButton testId="launch-home" tone="paper" onClick={() => go("#/home")}>
          <IconHouse /> {t("Reading at home")}
        </BigButton>
        <BigButton testId="launch-school" tone="paper" onClick={() => go("#/school")}>
          {t("I'm the head teacher")}
        </BigButton>
        <BigButton testId="launch-district" tone="paper" onClick={() => go("#/district")}>
          {t("Block / district office")}
        </BigButton>
        <BigButton testId="launch-india" tone="paper" onClick={() => go("#/india")}>
          {t("India view")}
        </BigButton>
        <BigButton testId="launch-self" tone="paper" onClick={() => go("#/self")}>
          {t("Check my own reading")}
        </BigButton>
        <BigButton testId="launch-numeracy" tone="paper" onClick={() => go("#/numeracy")}>
          {t("Numbers check")}
        </BigButton>
      </div>
      <button
        type="button"
        data-testid="demo-toggle"
        className="tap mt-8 flex items-center justify-between rounded-[10px] border-[1.5px] border-indigo px-4 text-[18px] font-semibold text-indigo"
        onClick={() => update((current) => ({ ...current, demoMode: !current.demoMode }))}
      >
        <span>{t("Demo mode")}</span>
        <span className={`rounded-[10px] px-3 py-0.5 ${db.demoMode ? "bg-leaf text-chalk" : "border border-ink/40 text-ink"}`}>{db.demoMode ? t("On") : t("Off")}</span>
      </button>
      <button type="button" className="tap mt-2 self-start text-[17px] font-semibold text-indigo underline" onClick={reset}>
        {t("Reset demo data")}
      </button>
      <section className="mt-6" data-testid="sample-lines">
        <p className="text-[17px] font-semibold text-indigo">{t("Say one of these to start a check")}</p>
        <ul className="mt-1">
          <li lang="en" className="row flex items-center py-2 text-[17px] leading-snug">
            class teen bee, Ravi ka story wala, start karo
          </li>
          <li lang="hi" className="row flex items-center py-2 text-[17px] leading-snug">
            कक्षा 3B रवि का स्टोरी टेस्ट शुरू करो
          </li>
          <li lang="kn" className="row flex items-center py-2 text-[17px] leading-snug">
            ರವಿ ಕಥೆ
          </li>
        </ul>
      </section>
      <div className="mt-6 grid gap-2 text-[16px] leading-snug">
        <p data-testid="privacy">
          {t("Class records stay on this phone. Live mode uses the browser's speech service unless your school sets its own engine.")}
        </p>
        <p>
          {db.demoMode
            ? t("Demo readings are playing. Turn demo mode off to use the microphone.")
            : indianEngineConfigured()
              ? t("Child listening uses the Indian speech engine, with word times.")
              : t("Word timing is approximate until an Indian engine URL is set.")}
        </p>
        <p data-testid="limits">{t("No login. Add this page to the home screen to open it like an app.")}</p>
      </div>
    </main>
  );
}
