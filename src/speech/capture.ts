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

export function fundamentalHz(buf: Float32Array, sampleRate: number): number | null {
  if (buf.length < 200) return null;
  const minLag = Math.floor(sampleRate / 400);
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

export async function sampleNoise(ms = 2000): Promise<number> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
  });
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

export interface LiveEar {
  stream: MediaStream;
  frames: { t: number; rms: number }[];
  pitches: number[];
  stop: () => void;
}

export async function openEar(): Promise<LiveEar> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
  });
  const context = new AudioContext();
  const source = context.createMediaStreamSource(stream);
  const analyser = context.createAnalyser();
  analyser.fftSize = 2048;
  source.connect(analyser);
  const buf = new Float32Array(analyser.fftSize);
  const frames: { t: number; rms: number }[] = [];
  const pitches: number[] = [];
  const started = performance.now();
  const timer = window.setInterval(() => {
    analyser.getFloatTimeDomainData(buf);
    const level = rms(buf);
    const t = (performance.now() - started) / 1000;
    frames.push({ t, rms: level });
    if (level >= VOICED) {
      const hz = fundamentalHz(buf, context.sampleRate);
      if (hz) pitches.push(hz);
    }
  }, 50);
  return {
    stream,
    frames,
    pitches,
    stop() {
      window.clearInterval(timer);
      source.disconnect();
      void context.close();
      stream.getTracks().forEach((track) => track.stop());
    },
  };
}
