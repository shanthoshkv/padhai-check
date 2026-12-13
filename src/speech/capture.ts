export const LOUD_RMS = 0.08;
const VOICED = 0.02;

export function rms(buf: Float32Array): number {
  if (!buf.length) return 0;
  let sum = 0;
  for (let i = 0; i < buf.length; i++) sum += buf[i] * buf[i];
  return Math.sqrt(sum / buf.length);
}

export function voicedBursts(frames: { t: number; rms: number }[], threshold = VOICED): { start: number; end: number }[] {
  const bursts: { start: number; end: number }[] = [];
  let open: { start: number; end: number } | null = null;
  for (const frame of frames) {
    if (frame.rms >= threshold) {
      if (!open) open = { start: frame.t, end: frame.t + 0.05 };
      else open.end = frame.t + 0.05;
    } else if (open) {
      bursts.push(open);
      open = null;
    }
  }
  if (open) bursts.push(open);
  return bursts;
}

export function pitchRose(samples: number[]): boolean {
  const usable = samples.filter((sample) => sample > 0);
  if (usable.length < 6) return false;
  const third = Math.max(1, Math.floor(usable.length / 3));
  const avg = (values: number[]) => values.reduce((sum, value) => sum + value, 0) / values.length;
  return avg(usable.slice(-third)) > avg(usable.slice(0, third)) * 1.15;
}

const F0_MAX_HZ = 600;

export function fundamentalHz(buf: Float32Array, sampleRate: number): number | null {
  if (buf.length < 200) return null;
  // Children's speech often sits at 250–450 Hz and can pass 400. Cap at 600 Hz.
  const minLag = Math.floor(sampleRate / F0_MAX_HZ);
  const maxLag = Math.min(Math.floor(sampleRate / 80), buf.length - 2);
  let best = 0;
  let bestLag = 0;
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const limit = buf.length - lag;
    for (let i = 0; i < limit; i += 2) sum += buf[i] * buf[i + lag];
    if (sum > best) {
      best = sum;
      bestLag = lag;
    }
  }
  if (!bestLag || best < 0.01) return null;
  return sampleRate / bestLag;
}

// AGC flattens loudness, so volume scoring uses the same constraints as the scoring stream.
const SCORE_AUDIO = { noiseSuppression: true, echoCancellation: true, autoGainControl: false };

export async function sampleNoise(ms = 2000): Promise<number> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: SCORE_AUDIO });
  try {
    const context = new AudioContext();
    const source = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 2048;
    source.connect(analyser);
    const buf = new Float32Array(analyser.fftSize);
    const levels: number[] = [];
    const start = performance.now();
    while (performance.now() - start < ms) {
      analyser.getFloatTimeDomainData(buf);
      levels.push(rms(buf));
      await new Promise((resolve) => window.setTimeout(resolve, 50));
    }
    await context.close();
    levels.sort((a, b) => a - b);
    return levels[Math.floor(levels.length / 2)] ?? 0;
  } finally {
    stream.getTracks().forEach((track) => track.stop());
  }
}

export interface EarFrame {
  t: number;
  rms: number;
  f0: number | null;
}

export interface LiveEar {
  stream: MediaStream;
  frames: EarFrame[];
  stop: () => void;
}

export async function openEar(): Promise<LiveEar> {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: SCORE_AUDIO });
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const frames: EarFrame[] = [];
  const started = performance.now();
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    const level = rms(buf);
    const t = (performance.now() - started) / 1000;
    const f0 = level >= VOICED ? fundamentalHz(buf, context.sampleRate) : null;
    frames.push({ t, rms: level, f0 });
  }, 50);
  return {
    stream,
    frames,
    stop() {
      window.clearInterval(timer);
      source.disconnect();
      void context.close();
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}
