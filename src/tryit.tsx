import { useState } from "react";
import { wordsMatch } from "./score/normalize";
import { listenOnce } from "./speech/stt";
import { BigButton, markClass } from "./ui";

const LINE = "The red kite flew over the school.".split(" ");

/** Ten-second taste on the first screen: read one line, see the red pen mark it. Nothing is saved. */
export function TryIt() {
  const [heard, setHeard] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <section className="mt-4 grid gap-2" data-testid="try-it" lang="en">
      <p className="flex flex-wrap gap-x-1 text-[24px]">
        {LINE.map((word, i) => (
          <span key={i} className={`w ${heard?.length ? markClass(heard.some((said) => wordsMatch(said, word.replace(".", ""))) ? "correct" : "skipped") : ""}`}>{word}</span>
        ))}
      </p>
      <BigButton tone="paper" onClick={() => {
        if (busy) return;
        setBusy(true);
        setHeard(null);
        void listenOnce("en", 6000).then((text) => {
          setHeard(text.split(/\s+/).filter(Boolean));
          setBusy(false);
        });
      }}>
        {busy ? "Listening…" : "Try it: read this line aloud"}
      </BigButton>
      {heard && !heard.length ? <p className="text-[15px] text-redpen" role="alert">No words heard. Use Chrome, allow the mic, and try again.</p> : null}
    </section>
  );
}
