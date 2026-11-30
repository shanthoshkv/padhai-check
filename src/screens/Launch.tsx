import { go } from "../router";
import { indianEngineConfigured } from "../speech/stt";
import { useStore } from "../store";
import { BigButton, IconBook, IconHouse } from "../ui";

export function Launch() {
  const { db, update, reset } = useStore();
  return (
    <main className="flex min-h-screen flex-col pl-14 pr-4 py-8">
      <p className="text-[40px] font-bold leading-tight text-indigo" lang="kn">
        ಪಢಾಯಿ ಚೆಕ್
      </p>
      <h1 className="mt-1 text-[26px] font-semibold leading-tight">Padhai Check</h1>
      <p className="mt-3 max-w-[22ch] text-[19px] leading-snug">Listen for a minute. See who needs you, and why.</p>
      <div className="mt-8 grid gap-3">
        <BigButton testId="launch-teacher" onClick={() => go("#/class")}>
          <IconBook /> I'm the teacher
        </BigButton>
        <BigButton testId="launch-home" tone="paper" onClick={() => go("#/home")}>
          <IconHouse /> Reading at home
        </BigButton>
      </div>
      <button
        type="button"
        data-testid="demo-toggle"
        className="tap mt-8 flex items-center justify-between rounded-[10px] border-[1.5px] border-indigo px-4 text-[18px] font-semibold text-indigo"
        onClick={() => update((current) => ({ ...current, demoMode: !current.demoMode }))}
      >
        <span>Demo mode</span>
        <span className={`rounded-[10px] px-3 py-0.5 ${db.demoMode ? "bg-leaf text-chalk" : "border border-ink/40 text-ink"}`}>{db.demoMode ? "On" : "Off"}</span>
      </button>
      <button type="button" className="tap mt-2 self-start text-[17px] font-semibold text-indigo underline" onClick={reset}>
        Reset demo data
      </button>
      <section className="mt-6" data-testid="sample-lines">
        <p className="text-[17px] font-semibold text-indigo">Say one of these to start a check</p>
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
          Class records stay on this phone. Live mode uses the browser's speech service unless your school sets its own engine.
        </p>
        <p>
          {db.demoMode
            ? "Demo readings are playing. Turn demo mode off to use the microphone."
            : indianEngineConfigured()
              ? "Child listening uses the Indian speech engine, with word times."
              : "Word timing is approximate until an Indian engine URL is set."}
        </p>
        <p data-testid="limits">No login. Add this page to the home screen to open it like an app.</p>
      </div>
    </main>
  );
}
