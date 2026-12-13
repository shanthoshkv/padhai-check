import { useState } from "react";
import { useT } from "./i18n";
import { parseTeacherCommand, type TeacherCommand } from "./score/commands";
import { commandLabel } from "./score/dispatch";
import { listenOnce } from "./speech/stt";
import { useStore } from "./store";
import { BigButton, WisprField } from "./ui";

/** Say-or-type teacher commands with a confirm card. Works with Wispr Flow dictation, typing, or browser speech. */
export function CommandBar({ onCommand }: { onCommand: (cmd: TeacherCommand, text: string) => void }) {
  const { db } = useStore();
  const { t } = useT();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [listening, setListening] = useState(false);
  const cmd = text.trim() ? parseTeacherCommand(text, db.students) : null;
  const [tpl, vars] = cmd ? commandLabel(cmd) : ["", {}];
  const close = () => {
    setText("");
    setOpen(false);
  };
  if (!open)
    return (
      <BigButton tone="paper" testId="command-open" onClick={() => setOpen(true)}>
        {t("Voice command")}
      </BigButton>
    );
  return (
    <section className="grid gap-3 rounded-[4px] border border-rule bg-white p-3" data-testid="command-bar">
      <WisprField value={text} onChange={setText} example="next child · mark Ravi absent · show weak readers" testId="teacher-command-field" autoFocus />
      <BigButton
        tone="paper"
        onClick={() => {
          setListening(true);
          void listenOnce("en", 6000).then((heard) => {
            setListening(false);
            if (heard) setText(heard);
          });
        }}
      >
        {listening ? t("Listening...") : t("Listen")}
      </BigButton>
      {cmd ? (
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
      ) : text.trim() ? (
        <p className="text-[16px]">{t("Did not understand. Try: next child, mark Ravi absent, show weak readers, who is below word level, make practice for ka sound, what should Ravi read next, open syllabus.")}</p>
      ) : null}
      <button type="button" className="text-left text-[16px] underline" onClick={close}>
        {t("Close")}
      </button>
    </section>
  );
}
