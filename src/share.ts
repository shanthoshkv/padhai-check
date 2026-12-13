export interface ShareCardData {
  title: string;
  subtitle: string;
  big: string;
  bigLabel: string;
  rows: [string, string][];
  footer?: string;
  fileName: string;
}

// Colours from tailwind.config.js
const C = { ink: "#1A1F2E", paper: "#F7F9FD", indigo: "#1F2F8F", rule: "#CBD8EF", redpen: "#C8323A" };

export async function shareCard(card: ShareCardData): Promise<void> {
  const S = 1080;
  const cv = document.createElement("canvas");
  cv.width = cv.height = S;
  const g = cv.getContext("2d")!;
  const font = (px: number, w = 400) => `${w} ${px}px ${getComputedStyle(document.body).fontFamily || "sans-serif"}`;
  g.fillStyle = C.paper;
  g.fillRect(0, 0, S, S);
  g.strokeStyle = C.rule;
  g.lineWidth = 2;
  for (let y = 120; y < S; y += 60) {
    g.beginPath();
    g.moveTo(0, y);
    g.lineTo(S, y);
    g.stroke();
  }
  g.strokeStyle = C.redpen;
  g.lineWidth = 3;
  g.beginPath();
  g.moveTo(110, 0);
  g.lineTo(110, S);
  g.stroke();
  g.textBaseline = "alphabetic";
  const fit = (s: string, px: number, w: number, max: number) => {
    g.font = font(px, w);
    while (g.measureText(s).width > max && px > 20) g.font = font((px -= 2), w);
  };
  g.fillStyle = C.indigo;
  fit(card.title, 64, 700, 880);
  g.fillText(card.title, 150, 100);
  g.fillStyle = C.ink;
  fit(card.subtitle, 34, 400, 880);
  g.fillText(card.subtitle, 150, 160);
  g.fillStyle = C.redpen;
  fit(card.big, 220, 700, 880);
  g.fillText(card.big, 150, 420);
  g.fillStyle = C.ink;
  fit(card.bigLabel, 38, 600, 880);
  g.fillText(card.bigLabel, 150, 480);
  card.rows.slice(0, 7).forEach(([k, v], i) => {
    const y = 580 + i * 60;
    g.fillStyle = C.ink;
    g.font = font(34, 400);
    g.fillText(k, 150, y);
    g.font = font(34, 700);
    g.fillStyle = C.indigo;
    g.textAlign = "right";
    g.fillText(v, 1020, y);
    g.textAlign = "left";
  });
  g.fillStyle = C.ink;
  fit(card.footer ?? "Padhai Check", 28, 400, 880);
  g.fillText(card.footer ?? "Padhai Check", 150, 1040);
  const blob = await new Promise<Blob | null>((r) => cv.toBlob(r, "image/png"));
  if (!blob) return;
  const file = new File([blob], card.fileName, { type: "image/png" });
  if (navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file], title: card.title }).catch(() => {});
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = card.fileName;
  a.click();
  URL.revokeObjectURL(url);
}
