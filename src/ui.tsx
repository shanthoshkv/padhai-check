import { useEffect, useRef, useState, type ReactNode } from "react";
import { alignReading, tokenizePassage } from "./score/align";
import { UI_LANGS, useT } from "./i18n";
import { holdTalk } from "./speech/stt";
import { useStore } from "./store";
import type { AlignedToken, Lang, VariantPair, Word } from "./types";

export function Icon({ d, children }: { d?: string; children?: ReactNode }) {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
      {d ? <path d={d} strokeLinejoin="round" strokeLinecap="round" /> : children}
    </svg>
  );
}

export function IconBook() {
  return (
    <Icon>
      <path d="M6 6h8a4 4 0 0 1 4 4v16H10a4 4 0 0 0-4 4V6z" />
      <path d="M26 6h-8a4 4 0 0 0-4 4v16h8a4 4 0 0 1 4 4V6z" />
    </Icon>
  );
}

export function IconHouse() {
  return <Icon d="M4 14 L16 5 L28 14 V27 H20 V18 H12 V27 H4 Z" />;
}

export function IconMic() {
  return (
    <Icon>
      <rect x="11" y="4" width="10" height="16" rx="5" />
      <path d="M8 15a8 8 0 0 0 16 0M16 23v5M11 28h10" />
    </Icon>
  );
}

export function IconEar() {
  return <Icon d="M20 8a6 6 0 0 0-9 5c0 3 2 4 2 7a3 3 0 0 0 6 0v-2c2 0 4-2 4-5a6 6 0 0 0-3-5z" />;
}

export function IconHare() {
  return (
    <Icon>
      <path d="M11 14c0-6 2-9 3-9s2 3 2 7" />
      <path d="M18 13c1-6 3-8 4-8s2 3 1 8" />
      <ellipse cx="15" cy="20" rx="7" ry="5" />
    </Icon>
  );
}

export function IconSign() {
  return (
    <Icon>
      <path d="M16 28V8" />
      <path d="M16 8h10l-2 4 2 4H16" />
    </Icon>
  );
}

export function IconAsk() {
  return (
    <Icon>
      <circle cx="16" cy="16" r="11" />
      <path d="M12 13a4 4 0 1 1 6 3c-1 1-2 2-2 3M16 23h.1" />
    </Icon>
  );
}

export function IconSpeaker() {
  return <Icon d="M6 12h5l7-5v18l-7-5H6zM22 12a6 6 0 0 1 0 8" />;
}

export function Top({ title, onBack }: { title: string; onBack?: () => void }) {
  const { t } = useT();
  return (
    <header className="flex items-center gap-2 bg-slate px-3 py-2 text-chalk">
      {onBack ? (
        <button type="button" className="tap grid place-items-center rounded-[10px] px-3 text-[26px]" onClick={onBack} aria-label={t("Back")}>
          ←
        </button>
      ) : null}
      <h1 className="text-[22px] font-bold leading-none">{t(title)}</h1>
    </header>
  );
}

export function BigButton({
  children,
  onClick,
  tone = "indigo",
  testId,
}: {
  children: ReactNode;
  onClick?: () => void;
  tone?: "indigo" | "marigold" | "paper" | "leaf" | "red";
  testId?: string;
}) {
  const { t } = useT();
  const tones = {
    indigo: "bg-indigo text-chalk",
    marigold: "border-[1.5px] border-indigo bg-transparent text-indigo",
    paper: "border-[1.5px] border-indigo bg-transparent text-indigo",
    leaf: "bg-leaf text-chalk",
    red: "border-[1.5px] border-redpen bg-transparent text-redpen",
  };
  return (
    <button
      type="button"
      data-testid={testId}
      onClick={onClick}
      className={`tap flex w-full items-center justify-center gap-3 rounded-[10px] px-4 text-left text-[19px] font-semibold ${tones[tone]}`}
    >
      {typeof children === "string" ? t(children) : children}
    </button>
  );
}

type FlowApi = { begin: () => void; end: () => void };
const flowOwners: FlowApi[] = [];
let flowKeys = false;
let spaceDown = false;

function bindFlowKeys() {
  if (flowKeys || typeof window === "undefined") return;
  flowKeys = true;
  window.addEventListener("keydown", (event) => {
    if (event.code !== "Space" || event.repeat || spaceDown) return;
    const el = event.target as HTMLElement | null;
    if (el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.isContentEditable)) return;
    const top = flowOwners[flowOwners.length - 1];
    if (!top) return;
    event.preventDefault();
    spaceDown = true;
    top.begin();
  });
  window.addEventListener("keyup", (event) => {
    if (event.code !== "Space" || !spaceDown) return;
    spaceDown = false;
    flowOwners[flowOwners.length - 1]?.end();
  });
}

export function WisprField({
  value,
  onChange,
  example,
  testId = "wispr-field",
  autoFocus = false,
  choose,
  speech,
}: {
  /** Recognition language, when it should differ from the UI language. */
  speech?: string;
  value: string;
  onChange: (value: string) => void;
  example?: string;
  testId?: string;
  autoFocus?: boolean;
  /** Picks among the speech engine's guesses. */
  choose?: (guesses: string[]) => string;
}) {
  const { t, lang } = useT();
  const ref = useRef<HTMLTextAreaElement>(null);
  const valueRef = useRef(value);
  valueRef.current = value;
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;
  const session = useRef<Awaited<ReturnType<typeof holdTalk>> | null>(null);
  const [failed, setFailed] = useState("");
  const pending = useRef<Promise<unknown> | null>(null);
  const bars = useRef<number[]>(Array(28).fill(0));
  const [live, setLive] = useState(false);
  const [hint, setHint] = useState(() => localStorage.getItem("padhai-flow-hint") !== "1");
  const [, paint] = useState(0);

  async function finish() {
    const talk = session.current;
    session.current = null;
    setLive(false);
    if (!talk) return;
    const heard = await talk.stop();
    setFailed(heard ? "" : talk.error() || "no-speech");
    if (!heard) return;
    const prev = valueRef.current.trim();
    onChangeRef.current(prev ? `${prev} ${heard}` : heard);
    localStorage.setItem("padhai-flow-hint", "1");
    setHint(false);
  }

  function begin() {
    if (session.current || pending.current) return;
    setLive(true);
    const job = holdTalk(speech ?? lang, (level) => {
      bars.current = [...bars.current.slice(1), level];
      paint((n) => n + 1);
    }, choose).then((talk) => {
      session.current = talk;
    }).catch(() => setLive(false));
    pending.current = job.finally(() => {
      pending.current = null;
    });
  }

  function end() {
    const job = pending.current;
    if (job) void job.then(() => finish());
    else void finish();
  }

  const api = useRef<FlowApi>({ begin, end });
  api.current.begin = begin;
  api.current.end = end;

  useEffect(() => {
    if (autoFocus) ref.current?.focus({ preventScroll: true });
  }, [autoFocus]);
  useEffect(() => {
    bindFlowKeys();
    const mine = api.current;
    flowOwners.push(mine);
    return () => {
      const index = flowOwners.indexOf(mine);
      if (index >= 0) flowOwners.splice(index, 1);
    };
  }, []);

  return (
    <label className="block">
      <span className="flex items-center gap-2 text-[16px] font-semibold text-indigo">
        <button
          type="button"
          className="tap inline-flex h-16 w-16 items-center justify-center rounded-full bg-indigo text-chalk"
          aria-label={t("Hold to talk")}
          data-testid={`${testId}-mic`}
          onPointerDown={(event) => {
            event.preventDefault();
            event.currentTarget.setPointerCapture(event.pointerId);
            begin();
          }}
          onPointerUp={end}
          onPointerCancel={end}
        >
          <span className="h-5 w-5 [&>svg]:h-5 [&>svg]:w-5">
            <IconMic />
          </span>
        </button>
        {t("Say or type it")}
      </span>
      {failed ? <p className="text-[15px] text-redpen" role="alert" data-testid="mic-error">🎤 ✗ {failed}</p> : null}
      {hint ? (
        <button
          type="button"
          className="mt-1 text-left text-[15px] text-indigo underline"
          onClick={() => {
            localStorage.setItem("padhai-flow-hint", "1");
            setHint(false);
            ref.current?.focus();
          }}
        >
          {t("Use Wispr Flow: click here, hold your hotkey, speak")}
        </button>
      ) : null}
      <textarea
        ref={ref}
        data-testid={testId}
        value={value}
        rows={3}
        placeholder={example ? (example.startsWith("Try:") ? example : `Try: ${example}`) : undefined}
        onChange={(event) => onChange(event.target.value)}
        className="mt-1 w-full resize-y rounded-[10px] border-[1.5px] border-indigo bg-white px-3 py-2 text-[19px] leading-snug text-ink placeholder:text-ink/60"
      />
      {live ? (
        <div className="fixed bottom-24 left-1/2 z-50 flex -translate-x-1/2 items-end gap-0.5 rounded-full bg-indigo px-4 py-3" data-testid="flow-pill" aria-hidden="true">
          {bars.current.map((level, index) => (
            <span key={index} className="w-1 rounded-full bg-chalk" style={{ height: `${6 + Math.min(28, level * 180)}px` }} />
          ))}
        </div>
      ) : null}
    </label>
  );
}

export function SpeakerButton({ onClick, label = "Hear it" }: { onClick: () => void; label?: string }) {
  const { t } = useT();
  return (
    <button type="button" onClick={onClick} className="tap inline-flex items-center gap-2 rounded-[10px] border-[1.5px] border-indigo px-4 text-[18px] font-semibold text-indigo">
      <IconSpeaker /> {t(label)}
    </button>
  );
}

/** One language button. The list opens under it. Saves to db.uiLang. */
export function LangSwitch() {
  const { update } = useStore();
  const { t, lang } = useT();
  const current = UI_LANGS.find((item) => item.id === lang) ?? UI_LANGS[0];
  return (
    <details className="relative z-20 shrink-0 self-start justify-self-end" dir="ltr" data-testid="lang-switch">
      <summary className="tap cursor-pointer list-none rounded-[10px] border-[1.5px] border-indigo px-3 text-[16px] font-semibold text-indigo [&::-webkit-details-marker]:hidden" aria-label={t("Language")}>
        {current.label}
      </summary>
      <div className="absolute right-0 z-50 mt-1 grid max-h-64 w-44 max-w-[calc(100vw-1.5rem)] gap-1 overflow-y-auto rounded-[10px] border-[1.5px] border-indigo bg-paper p-2" role="listbox" aria-label={t("Language")}>
        {UI_LANGS.map((item) => (
          <button
            key={item.id}
            type="button"
            lang={item.id}
            dir="auto"
            role="option"
            aria-selected={lang === item.id}
            className={`tap rounded-[10px] px-2 text-start text-[16px] font-semibold ${lang === item.id ? "bg-indigo text-chalk" : "text-indigo"}`}
            onClick={(event) => {
              update((d) => ({ ...d, uiLang: item.id }));
              event.currentTarget.closest("details")?.removeAttribute("open");
            }}
          >
            {item.label}
          </button>
        ))}
      </div>
    </details>
  );
}

export function Stars({ count }: { count: number }) {
  return (
    <span className="inline-flex gap-1 text-leaf" aria-label={`${count} of 3 stars`}>
      {[0, 1, 2].map((index) => (
        <svg key={index} viewBox="0 0 24 24" className="h-8 w-8">
          <path
            d="M12 3l2.4 5.6L20 9.3l-4 4.2.9 6.1L12 16.8 7.1 19.6 8 13.5 4 9.3l5.6-.7L12 3z"
            fill={index < count ? "currentColor" : "none"}
            stroke="currentColor"
            strokeWidth="1.4"
          />
        </svg>
      ))}
    </span>
  );
}

export function starCount(ratio: number): number {
  if (ratio >= 0.8) return 3;
  if (ratio >= 0.5) return 2;
  return 1;
}

export function MicRing({
  elapsed,
  total = 60,
  running,
  onPress,
}: {
  elapsed: number;
  total?: number;
  running: boolean;
  onPress: () => void;
}) {
  const radius = 42;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference * (1 - Math.min(1, elapsed / total));
  const left = Math.max(0, Math.ceil(total - elapsed));
  return (
    <div className="flex flex-col items-center gap-2">
      <button type="button" onClick={onPress} className="relative grid h-28 w-28 place-items-center" aria-label="Stop listening" data-testid="mic">
        <svg viewBox="0 0 100 100" className="absolute h-28 w-28 -rotate-90">
          <circle cx="50" cy="50" r={radius} stroke="#CBD8EF" strokeWidth="8" fill="none" />
          <circle
            cx="50"
            cy="50"
            r={radius}
            stroke="#1F2F8F"
            strokeWidth="8"
            fill="none"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className={`grid h-[72px] w-[72px] place-items-center rounded-full bg-indigo text-chalk ${running ? "mic-pulse" : ""}`}>
          <IconMic />
        </span>
      </button>
      <span className="text-[18px] font-semibold">{left}s</span>
    </div>
  );
}

export function Plant({ stage }: { stage: number }) {
  const grow = Math.min(3, Math.max(0, stage));
  return (
    <svg viewBox="0 0 120 140" className="mx-auto h-40 w-36" aria-hidden="true">
      <ellipse cx="60" cy="124" rx="28" ry="8" fill="#CBD8EF" />
      {grow >= 1 ? <path d="M60 120 C58 90 58 70 60 48" stroke="#1E7A48" strokeWidth="4" fill="none" /> : null}
      {grow >= 1 ? <ellipse cx="60" cy="112" rx="7" ry="5" fill="#C48A2A" /> : <ellipse cx="60" cy="118" rx="6" ry="4" fill="#C48A2A" />}
      {grow >= 2 ? <path d="M60 78 C40 70 36 52 48 48 C44 66 54 74 60 78" fill="#1E7A48" /> : null}
      {grow >= 2 ? <path d="M60 70 C82 60 88 44 74 40 C78 58 68 66 60 70" fill="#1E7A48" /> : null}
      {grow >= 3 ? <circle cx="60" cy="36" r="12" fill="#C8323A" /> : null}
      {grow >= 3 ? <circle cx="60" cy="36" r="5" fill="#F7F9FD" /> : null}
    </svg>
  );
}

export function linesOf(tokens: { word: string; punct: string }[]): { word: string; punct: string }[][] {
  const lines: { word: string; punct: string }[][] = [];
  let current: { word: string; punct: string }[] = [];
  for (const token of tokens) {
    current.push(token);
    if (token.punct === "." || token.punct === "?" || token.punct === "!") {
      lines.push(current);
      current = [];
    }
  }
  if (current.length) lines.push(current);
  return lines;
}

export function ReadingPane({
  text,
  lang,
  words,
  variants,
  nudgeText,
}: {
  text: string;
  lang: Lang;
  words: Word[];
  variants: VariantPair[];
  nudgeText?: string;
}) {
  const tokens = tokenizePassage(text);
  const aligned = alignReading(
    tokens,
    words.filter((word) => word.confidence >= 0.5 && word.text),
    variants,
  );
  const lines = groupAligned(aligned);
  const current = Math.max(0, lines.findIndex((line) => line.some((token) => token.status === "unread")));
  const lineRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    lineRef.current?.scrollIntoView({ block: "nearest" });
  }, [current]);
  return (
    <div data-testid="reading" lang={lang}>
      {nudgeText ? (
        <p data-testid="nudge" className="mb-3 rounded-[4px] border-l-4 border-marigold bg-white px-3 py-2 text-[19px] font-semibold leading-snug">
          {nudgeText}
        </p>
      ) : null}
      <div className="page text-left text-[28px]">
        {lines.map((line, lineIndex) => (
          <p key={lineIndex} ref={lineIndex === current ? lineRef : undefined} className={lineIndex === current ? "bg-indigo/5" : ""}>
            {line.map((token, index) => (
              <span key={index}>
                {/* live alignment is noisy mid-read: only mark what was heard; red pen waits for the teacher card */}
                <span className={`w ${token.status === "correct" || token.status === "selfCorrected" ? markClass(token.status) : ""}`}>
                  {token.word}
                  {token.punct}
                </span>
                {index < line.length - 1 ? " " : ""}
              </span>
            ))}
          </p>
        ))}
      </div>
    </div>
  );
}

export function markClass(status: AlignedToken["status"]): string {
  if (status === "correct") return "mk-ok";
  if (status === "substituted") return "mk-sub";
  if (status === "skipped") return "mk-skip";
  if (status === "selfCorrected") return "mk-self";
  return "";
}

function groupAligned(tokens: AlignedToken[]): AlignedToken[][] {
  const lines: AlignedToken[][] = [];
  let current: AlignedToken[] = [];
  for (const token of tokens) {
    current.push(token);
    if (token.punct === "." || token.punct === "?" || token.punct === "!") {
      lines.push(current);
      current = [];
    }
  }
  if (current.length) lines.push(current);
  return lines.length ? lines : [tokens];
}

export function DiagnosisIcon({ name }: { name: string }) {
  if (name === "decoding") return <IconEar />;
  if (name === "speed") return <IconHare />;
  if (name === "phrasing") return <IconSign />;
  return <IconAsk />;
}

export function Mark({ kind }: { kind: "ok" | "no" | "open" }) {
  const color = kind === "ok" ? "#1E7A48" : "#C8323A";
  return (
    <svg viewBox="0 0 20 20" className="h-5 w-5" fill="none" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {kind === "ok" ? <path d="M4 11l4 4 8-9" /> : kind === "no" ? <path d="M5 5l10 10M15 5L5 15" /> : <circle cx="10" cy="10" r="6" />}
    </svg>
  );
}
