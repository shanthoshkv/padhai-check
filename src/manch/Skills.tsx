import { useEffect } from "react";
import { go } from "../router";
import { speak, speakWithGaps, stopSpeaking } from "../speech/tts";
import { Back } from "./bits";
import { SKILLS, type SkillExample } from "./skillList";
import { mt } from "./strings";

function lineLang(ui: string): "en" | "hi" | "kn" {
  return ui === "hi" || ui === "kn" ? ui : "en";
}

function hear(line: string, lang: string) {
  const bits = line.split(" / ").map((bit) => bit.trim()).filter(Boolean);
  if (bits.length > 1) {
    void speakWithGaps(bits.map((text, index) => ({ text, gap: index < bits.length - 1 ? 700 : 0 })), lang);
    return;
  }
  void speak(line, lang);
}

export function Skills({ ui }: { ui: string }) {
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const lang = lineLang(ui);
  const count = SKILLS.reduce((sum, skill) => sum + skill.examples.length, 0);
  useEffect(() => () => stopSpeaking(), []);
  return (
    <div className="m-grid" data-testid="manch-skills">
      <Back hash="#/manch" label={tr("Back")} />
      <p className="m-kicker">{tr("Skills")}</p>
      <h1 className="text-[32px] font-bold">{tr("How you speak")}</h1>
      <p>{tr("Manch measures how you speak, not what you think.")}</p>
      <p className="m-muted">{tr("These are the skills. The numbers below a take only describe the sound.")}</p>
      <p>{tr("Say the line, then make it yours. A slash is a short silence.")}</p>
      <p data-testid="manch-example-count">{tr("{n} lines to say", { n: count })}</p>
      <nav className="m-jumps" data-testid="manch-skill-jump" aria-label={tr("Jump to a skill")}>
        {SKILLS.map((skill) => (
          <button
            key={skill.id}
            type="button"
            className="m-link"
            onClick={() => {
              const motion = window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth";
              document.getElementById(`skill-${skill.id}`)?.scrollIntoView({ behavior: motion, block: "start" });
            }}
          >
            {tr(skill.title)}
          </button>
        ))}
      </nav>
      {SKILLS.map((skill) => (
        <article key={skill.id} id={`skill-${skill.id}`} className="m-card m-grid" data-testid={`manch-skill-${skill.id}`}>
          <h2 className="text-[22px] font-bold">{tr(skill.title)}</h2>
          <p>{tr(skill.body)}</p>
          <p>{tr(skill.how)}</p>
          <p className="m-kicker">{tr("Examples")}</p>
          <ul className="m-examples">
            {skill.examples.map((example, index) => (
              <Example key={`${skill.id}-${index}`} example={example} lang={lang} hearLabel={tr("Hear it")} testId={`manch-example-${skill.id}-${index}`} />
            ))}
          </ul>
          <button type="button" className="m-link" onClick={() => go(skill.practise)}>{tr("Practise this")}</button>
        </article>
      ))}
    </div>
  );
}

function Example({ example, lang, hearLabel, testId }: { example: SkillExample; lang: "en" | "hi" | "kn"; hearLabel: string; testId: string }) {
  const line = example[lang];
  return (
    <li className="m-example" data-testid={testId}>
      <p className="m-kicker">{example.tag[lang]}</p>
      <p className="m-say">{line}</p>
      <button type="button" className="m-link" onClick={() => hear(line, lang)}>{hearLabel}</button>
    </li>
  );
}
