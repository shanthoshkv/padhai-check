import { useEffect, useRef, useState } from "react";
import { go } from "../router";
import { deleteClip, loadClip, saveClip } from "../speech/audioStore";
import type { ManchGoal, ManchStage, ManchVideo } from "../types";
import { Back } from "./bits";
import { Drill } from "./Drill";
import { Mentor, PracticeLog } from "./Mentor";
import { Panel } from "./Panel";
import { Progress } from "./Progress";
import { chooseFolder, folderPickerAvailable, forgetFolder, savedFolderName } from "./folder";
import { ladderIndex, LADDER } from "./score";
import { Skills } from "./Skills";
import { mid, useManch } from "./state";
import { mt } from "./strings";
import { Talk } from "./Talk";
import "./manch.css";

const STAGES: [ManchStage, string][] = [
  ["class11", "Class 11-12"],
  ["undergrad", "Undergraduate"],
  ["fresher", "Fresher / early job"],
];

const GOALS: [ManchGoal, string][] = [
  ["job", "Job or placement interview"],
  ["admission", "College admission interview"],
  ["civil", "Civil-services-style interview board"],
  ["pitch", "Startup pitch"],
  ["debate", "Debate or MUN"],
  ["seminar", "Seminar or conference talk"],
];

export function Manch({ rest }: { rest: string }) {
  const { m, ui } = useManch();
  const [head, id] = rest.split("/");
  let body = <Home />;
  if (!m.profile) body = <Profile />;
  else if (head === "drill") body = <Drill id={id} />;
  else if (head === "panel") body = <Panel id={id} />;
  else if (head === "talk") body = <Talk />;
  else if (head === "progress") body = <Progress />;
  else if (head === "mentor") body = <Mentor />;
  else if (head === "log") body = <PracticeLog />;
  else if (head === "skills") body = <Skills ui={ui} />;
  else if (head === "settings") body = <Settings />;
  else if (head === "camera") body = <Camera />;
  return (
    <div className="manch" data-testid="manch-root">
      <div className="m-wrap">{body}</div>
    </div>
  );
}

function Profile() {
  const { m, ui, save } = useManch();
  const tr = (key: string) => mt(ui, key);
  const [stage, setStage] = useState<ManchStage | null>(null);
  const [goal, setGoal] = useState<ManchGoal | null>(null);
  const title = !stage ? tr("Who is this for?") : !goal ? tr("What do you want to own?") : tr("Which language will you speak?");
  const options: [string, string][] = !stage
    ? STAGES
    : !goal
      ? GOALS
      : [["en", "English"], ["hi", "Hindi"]];
  return (
    <div className="m-grid" data-testid="manch-profile">
      <p className="m-kicker">{tr("Manch")}</p>
      <h1 className="text-[32px] font-bold">{tr("Own the room.")}</h1>
      <p>{tr("Manch measures how you speak, not what you think.")}</p>
      <h2 className="text-[22px] font-bold">{title}</h2>
      {options.map(([value, key]) => (
        <button
          key={value}
          type="button"
          className="m-btn"
          data-testid={`manch-pick-${value}`}
          onClick={() => {
            if (!stage) setStage(value as ManchStage);
            else if (!goal) setGoal(value as ManchGoal);
            else save({ ...m, reps: m.reps ?? [], sessions: m.sessions ?? [], mentors: m.mentors ?? [], profile: { stage: stage!, goal: goal!, lang: value === "hi" ? "hi" : "en" } });
          }}
        >
          {tr(key)}
        </button>
      ))}
    </div>
  );
}

function Home() {
  const { m, ui } = useManch();
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const room = LADDER[ladderIndex(m.reps)];
  const name = ui === "hi" ? room.hi : ui === "kn" ? room.kn : room.en;
  const links = [
    ["#/manch/skills", "Skills"],
    ["#/manch/drill", "Drills"],
    ["#/manch/panel", "The Panel"],
    ["#/manch/talk", "Talk rehearsal"],
    ["#/manch/progress", "Progress"],
    ["#/manch/mentor", "Mentor"],
    ["#/manch/settings", "Settings"],
  ] as const;
  return (
    <div className="m-grid" data-testid="manch-home">
      <p className="m-kicker">{tr("Manch")}</p>
      <h1 className="text-[34px] font-bold">{tr("Own the room.")}</h1>
      <p>{tr("Manch measures how you speak, not what you think.")}</p>
      <p>{tr("{n} day streak", { n: m.streak?.n ?? 0 })} · {name}</p>
      <div className="m-home">
        {links.map(([hash, key]) => (
          <button key={hash} type="button" className="m-card text-left text-[20px] font-bold" data-testid={`manch-go-${key}`} onClick={() => go(hash)}>{tr(key)}</button>
        ))}
      </div>
    </div>
  );
}

function Settings() {
  const { m, ui, save } = useManch();
  const tr = (key: string) => mt(ui, key);
  const [gone, setGone] = useState(false);
  return (
    <div className="m-grid" data-testid="manch-settings">
      <Back hash="#/manch" label={tr("Back")} />
      <h1 className="text-[28px] font-bold">{tr("Settings")}</h1>
      <p>{tr("Stage")}: {tr(STAGES.find((item) => item[0] === m.profile?.stage)?.[1] ?? "Class 11-12")}</p>
      <p>{tr("Goal")}: {tr(GOALS.find((item) => item[0] === m.profile?.goal)?.[1] ?? "Job or placement interview")}</p>
      <p>{tr("Language")}: {tr(m.profile?.lang === "hi" ? "Hindi" : "English")}</p>
      <button type="button" className="m-ghost" onClick={() => save({ ...m, profile: undefined })}>{tr("Change stage and goal")}</button>
      <button type="button" className="m-ghost" onClick={() => go("#/manch/camera")}>{tr("Camera rehearsal")}</button>
      <FolderPick ui={ui} />
      <div className="m-card m-grid">
        <p>{tr("What we keep")}</p>
        <p>{tr("The audio clip and the scores, on this device only.")}</p>
        <p>{tr("Where it stays")}</p>
        <p>{tr("In this browser: localStorage for scores, IndexedDB for audio and video.")}</p>
        <p>{tr("Browser speech recognition may send audio to the browser vendor.")}</p>
      </div>
      <button
        type="button"
        className="m-btn"
        data-testid="manch-wipe"
        onClick={() => {
          if (!window.confirm(tr("Delete all my Manch data"))) return;
          const ids = [
            ...m.reps.map((rep) => rep.clipId),
            ...m.sessions.flatMap((session) => session.answers.map((answer) => answer.clipId)),
            ...(m.videos ?? []).map((video) => video.id),
          ].filter((id): id is string => Boolean(id));
          ids.forEach((id) => void deleteClip(id));
          save(undefined);
          setGone(true);
        }}
      >
        {tr("Delete all my Manch data")}
      </button>
      {gone ? <p>{tr("Deleted.")}</p> : null}
    </div>
  );
}

function FolderPick({ ui }: { ui: string }) {
  const tr = (key: string, vars?: Record<string, string | number>) => mt(ui, key, vars);
  const [name, setName] = useState<string | null>(null);
  const [note, setNote] = useState("");
  useEffect(() => {
    void savedFolderName().then(setName).catch(() => setName(null));
  }, []);
  if (!folderPickerAvailable()) return <p>{tr("This browser cannot pick a folder. Chrome or Edge can.")}</p>;
  return (
    <div className="m-card m-grid" data-testid="manch-folder">
      <p className="font-bold">{tr("Save folder")}</p>
      <p>{name ? tr("Folder: {name}", { name }) : tr("No folder yet. Kept recordings stay in this browser.")}</p>
      <button
        type="button"
        className="m-btn"
        data-testid="manch-choose-folder"
        onClick={() => {
          void chooseFolder().then((picked) => {
            setName(picked);
            setNote("");
          }).catch((error: unknown) => {
            if (cancelled(error)) return;
            if (error instanceof Error && error.message === "unavailable") {
              setNote(tr("This browser cannot pick a folder. Chrome or Edge can."));
              return;
            }
            setNote(tr("Could not write to the folder."));
          });
        }}
      >
        {tr("Choose a folder")}
      </button>
      {name ? (
        <button type="button" className="m-ghost" onClick={() => { void forgetFolder().then(() => { setName(null); setNote(""); }); }}>
          {tr("Forget the folder")}
        </button>
      ) : null}
      {note ? <p>{note}</p> : null}
    </div>
  );
}

function cancelled(error: unknown): boolean {
  return typeof error === "object" && error !== null && "name" in error && (error as { name: string }).name === "AbortError";
}

function Camera() {
  const { m, ui, save } = useManch();
  const tr = (key: string) => mt(ui, key);
  const video = useRef<HTMLVideoElement>(null);
  const stream = useRef<MediaStream | null>(null);
  const [recOn, setRecOn] = useState(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const [err, setErr] = useState("");
  const [play, setPlay] = useState("");
  const videos = m.videos ?? [];
  const needsAsk = m.profile?.stage === "class11" && !m.cameraConsent;

  useEffect(() => () => {
    stream.current?.getTracks().forEach((track) => track.stop());
  }, []);

  async function enable() {
    if (needsAsk) return;
    try {
      const media = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
      stream.current = media;
      if (video.current) video.current.srcObject = media;
      save({ ...m, cameraOn: true });
    } catch {
      setErr(tr("Microphone blocked. You can type the words."));
    }
  }

  function record() {
    if (recOn) {
      recorderRef.current?.stop();
      return;
    }
    const media = stream.current;
    if (!media) return;
    const chunks: Blob[] = [];
    const recorder = new MediaRecorder(media);
    recorderRef.current = recorder;
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onstop = () => {
      setRecOn(false);
      const blob = new Blob(chunks, { type: recorder.mimeType || "video/webm" });
      const id = `manchv-${mid()}`;
      void saveClip(id, blob).then(async () => {
        const next: ManchVideo[] = [...(m.videos ?? []), { id, at: new Date().toISOString(), lookedUp: false, hands: false, smiled: false }];
        while (next.length > 3) {
          const old = next.shift();
          if (old) await deleteClip(old.id);
        }
        save({ ...m, videos: next, cameraOn: true });
      });
    };
    recorder.start();
    setRecOn(true);
    window.setTimeout(() => {
      if (recorder.state !== "inactive") recorder.stop();
    }, 45000);
  }

  function patch(id: string, partial: Partial<ManchVideo>) {
    save({ ...m, videos: videos.map((item) => item.id === id ? { ...item, ...partial } : item) });
  }

  return (
    <div className="m-grid" data-testid="manch-camera">
      <Back hash="#/manch/settings" label={tr("Back")} />
      <h1 className="text-[26px] font-bold">{tr("Camera rehearsal")}</h1>
      <p>{tr("Watch yourself. Manch does not judge your face.")}</p>
      <p className="m-muted">{tr("Videos stay on this device. Only the last 3 are kept.")}</p>
      {needsAsk ? (
        <div className="m-card m-grid">
          <p>{tr("Ask a parent or teacher before the camera goes on.")}</p>
          <button type="button" className="m-btn" onClick={() => save({ ...m, cameraConsent: true })}>{tr("I have asked")}</button>
        </div>
      ) : null}
      {!m.cameraOn ? (
        <button type="button" className="m-btn" disabled={needsAsk} onClick={() => void enable()}>{tr("Turn camera on")}</button>
      ) : (
        <button type="button" className="m-ghost" onClick={() => { stream.current?.getTracks().forEach((track) => track.stop()); save({ ...m, cameraOn: false }); }}>{tr("Turn camera off")}</button>
      )}
      <video ref={video} className="m-card" autoPlay muted playsInline data-testid="manch-preview" />
      {m.cameraOn ? <button type="button" className="m-btn" onClick={record}>{recOn ? tr("Stop") : tr("Record")}</button> : null}
      {err ? <p role="alert">{err}</p> : null}
      <p className="font-bold">{tr("Self-check, not a score")}</p>
      {videos.map((item) => (
        <div key={item.id} className="m-card m-grid">
          <button type="button" className="m-ghost" onClick={() => {
            void loadClip(item.id).then((blob) => {
              if (!blob) return;
              setPlay(URL.createObjectURL(blob));
            });
          }}>{tr("Watch yourself. Manch does not judge your face.")}</button>
          <label><input type="checkbox" checked={item.lookedUp} onChange={(event) => patch(item.id, { lookedUp: event.target.checked })} /> {tr("Looked up")}</label>
          <label><input type="checkbox" checked={item.hands} onChange={(event) => patch(item.id, { hands: event.target.checked })} /> {tr("Hands visible")}</label>
          <label><input type="checkbox" checked={item.smiled} onChange={(event) => patch(item.id, { smiled: event.target.checked })} /> {tr("Smiled at the start")}</label>
        </div>
      ))}
      {play ? <video className="m-card" src={play} controls /> : null}
      <button type="button" className="m-ghost" onClick={() => {
        videos.forEach((item) => void deleteClip(item.id));
        save({ ...m, videos: [] });
        setPlay("");
      }}>{tr("Delete all videos")}</button>
    </div>
  );
}

