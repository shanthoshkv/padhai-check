import { useEffect, useRef, useState } from "react";
import { useT } from "./i18n";
import { SPEECH_TAG } from "./langs";
import { speak } from "./speech/tts";
import { correctNames, parseTeacherCommand, type TeacherCommand } from "./score/commands";
import { commandLabel } from "./score/dispatch";
import { useStore } from "./store";
import { BigButton, WisprField } from "./ui";

const SAFE = new Set<TeacherCommand["kind"]>(["open", "filter", "next", "weak"]);

/** Say-or-type teacher commands. Open and filter run at once (Undo). Data changes wait for ✓. */
export function CommandBar({ onCommand, onUndo }: { onCommand: (cmd: TeacherCommand, text: string) => void; onUndo?: () => void }) {
  const { db } = useStore();
  const { t, lang } = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [undo, setUndo] = useState<{ kind: TeacherCommand["kind"]; tpl: string; vars: Record<string, string> } | null>(null);
  const ran = useRef("");
  const onCommandRef = useRef(onCommand);
  onCommandRef.current = onCommand;
  const cmd = text.trim() ? parseTeacherCommand(text, db.students) : null;
  const [tpl, vars] = cmd ? commandLabel(cmd) : ["", {}];
  const close = () => {
    setText("");
    setOpen(false);
  };
  useEffect(() => {
    if (!cmd || !SAFE.has(cmd.kind) || ran.current === text) return;
    ran.current = text;
    const label = commandLabel(cmd);
    onCommandRef.current(cmd, text);
    if (lang in SPEECH_TAG) void speak(t(label[0], label[1]), lang);
    setUndo({ kind: cmd.kind, tpl: label[0], vars: label[1] });
    setText("");
  }, [cmd, text, lang, t]);
  if (!open)
    return (
      <div className="grid gap-2">
        <BigButton tone="paper" testId="command-open" onClick={() => setOpen(true)}>
          {t("Voice command")}
        </BigButton>
        {undo ? <UndoBar tpl={undo.tpl} vars={undo.vars} onUndo={() => { if (undo.kind === "filter" || undo.kind === "weak") onUndo?.(); else history.back(); setUndo(null); }} /> : null}
      </div>
    );
  return (
    <section className="grid gap-3 rounded-[4px] border border-rule bg-white p-3" data-testid="command-bar">
      <WisprField
        value={text}
        onChange={(next) => setText(correctNames(next, db.students))}
        example="next child · mark Ravi absent · show weak readers"
        testId="teacher-command-field"
        autoFocus
      />
      {cmd && !SAFE.has(cmd.kind) ? (
        <div className="grid gap-2" data-testid="command-confirm">
          <p className="text-[20px] font-semibold">{t(tpl, vars)}</p>
          <div className="grid grid-cols-2 gap-3">
            <button type="button" data-testid="command-yes" className="tap rounded-[10px] bg-leaf text-[32px] text-chalk" aria-label={t("Yes, start")} onClick={() => { onCommand(cmd, text); close(); }}>
              ✓
            </button>
            <button type="button" className="tap rounded-[10px] bg-indigo text-[32px] text-chalk" aria-label={t("No, clear")} onClick={() => setText("")}>
              ✗
            </button>
          </div>
        </div>
      ) : text.trim() && !cmd ? (
        <p className="text-[16px]">{t("Did not understand. Try: next child, mark Ravi absent, show weak readers, who is below word level, make practice for ka sound, what should Ravi read next, open syllabus.")}</p>
      ) : null}
      {undo ? <UndoBar tpl={undo.tpl} vars={undo.vars} onUndo={() => { if (undo.kind === "filter" || undo.kind === "weak") onUndo?.(); else history.back(); setUndo(null); }} /> : null}
      <button type="button" className="text-left text-[16px] underline" onClick={close}>
        {t("Close")}
      </button>
    </section>
  );
}

function UndoBar({ tpl, vars, onUndo }: { tpl: string; vars: Record<string, string>; onUndo: () => void }) {
  const { t } = useT();
  return (
    <div className="flex items-center justify-between gap-3 rounded-[10px] bg-indigo px-3 py-2 text-chalk" data-testid="flow-undo">
      <span className="text-[16px]">{t(tpl, vars)}</span>
      <button type="button" className="tap rounded-[10px] bg-chalk px-3 text-[16px] font-semibold text-indigo" onClick={onUndo}>
        {t("Undo")}
      </button>
    </div>
  );
}
