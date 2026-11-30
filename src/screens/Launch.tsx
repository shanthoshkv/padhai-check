import { go } from "../router";
import { indianEngineConfigured } from "../speech/stt";
import { useStore } from "../store";
import { BigButton, IconBook, IconHouse } from "../ui";

export function Launch() {
  const { db, update, reset } = useStore();
  return (
    <main className="flex min-h-screen flex-col px-4 py-8">
      <p className="text-[40px] font-bold leading-tight text-indigo" lang="kn">
        ಪಢಾಯಿ ಚೆಕ್
      </p>
      <h1 className="mt-1 text-[28px] font-semibold leading-tight">Padhai Check</h1>
      <p className="mt-3 max-w-[18ch] text-[20px] leading-snug">Listen for a minute. See who needs you, and why.</p>
      <div className="mt-8 grid gap-3">
        <BigButton testId="launch-teacher" onClick={() => go("#/class")}>
          <IconBook /> I'm the teacher
        </BigButton>
        <BigButton testId="launch-home" tone="marigold" onClick={() => go("#/home")}>
          <IconHouse /> Reading at home
        </BigButton>
      </div>
      <button
        type="button"
        data-testid="demo-toggle"
        className="tap mt-8 flex items-center justify-between rounded-2xl border-2 border-indigo px-4 text-[18px] font-semibold"
        onClick={() => update((current) => ({ ...current, demoMode: !current.demoMode }))}
      >
        <span>Demo mode</span>
        <span className={`rounded-full px-3 py-1 ${db.demoMode ? "bg-leaf text-chalk" : "bg-ink/10"}`}>{db.demoMode ? "On" : "Off"}</span>
      </button>
      <button type="button" className="tap mt-3 text-[18px] font-semibold text-indigo" onClick={reset}>
        Reset demo data
      </button>
      <section className="mt-6" data-testid="sample-lines">
        <p className="text-[16px] font-semibold text-indigo">Say one of these to start a check.</p>
        <ul className="mt-2 grid gap-2">
          <li lang="en" className="rounded-2xl bg-white px-3 py-3 text-[16px] leading-snug">
            class teen bee, Ravi ka story wala, start karo
          </li>
          <li lang="hi" className="rounded-2xl bg-white px-3 py-3 text-[16px] leading-snug">
            कक्षा 3B रवि का स्टोरी टेस्ट शुरू करो
          </li>
          <li lang="kn" className="rounded-2xl bg-white px-3 py-3 text-[16px] leading-snug">
            ರವಿ ಕಥೆ
          </li>
        </ul>
      </section>
      <p className="mt-6 text-[16px] leading-snug" data-testid="privacy">
        Recordings stay on this phone. Nothing is sent away.
      </p>
      <p className="mt-2 text-[16px] leading-snug">
        {db.demoMode
          ? "Demo readings are playing. Turn demo mode off to use the microphone."
          : indianEngineConfigured()
            ? "Child listening uses the Indian speech engine, with word times."
            : "Child listening uses this phone. Word timing is approximate until an Indian engine URL is set."}
      </p>
      <p className="mt-2 text-[16px] leading-snug">Add this page to the home screen to open it like an app.</p>
      <p className="mt-2 text-[16px] leading-snug" data-testid="limits">
        No login. A paid speech engine is optional.
      </p>
    </main>
  );
}
