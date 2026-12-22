import { getData } from "./store";

/** All sounds are synthesised on the fly: no audio files, works offline. */
let ctx: AudioContext | null = null;

function audio(): AudioContext | null {
  try {
    ctx ??= new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)();
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(freq: number, at = 0, length = 0.12, type: OscillatorType = "sine", volume = 0.06) {
  const a = audio();
  if (!a) return;
  const t = a.currentTime + at;
  const osc = a.createOscillator();
  const gain = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t);
  gain.gain.setValueAtTime(0.0001, t);
  gain.gain.exponentialRampToValueAtTime(volume, t + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + length);
  osc.connect(gain).connect(a.destination);
  osc.start(t);
  osc.stop(t + length + 0.02);
}

const play = (fn: () => void) => () => {
  if (getData().settings.sound) fn();
};

export const sfx = {
  tap: play(() => tone(660, 0, 0.06, "triangle", 0.04)),
  commit: play(() => [523.25, 783.99].forEach((f, i) => tone(f, i * 0.06, 0.18, "sine", 0.07))),
  success: play(() => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.085, 0.45, "triangle", 0.055))),
  stop: play(() => [233, 196, 155].forEach((f, i) => tone(f, i * 0.17, 0.28, "sawtooth", 0.05))),
  card: play(() => [1318.5, 1760, 2093, 2637].forEach((f, i) => tone(f, i * 0.055, 0.3, "sine", 0.035))),
  breath: play(() => tone(392, 0, 0.9, "sine", 0.03)),
};

/** A slow ocean-like bed for breathing. `breathe(0..1)` swells it with your breath. */
export function startAmbient() {
  const a = audio();
  if (!a) return { breathe: (_: number) => {}, stop: () => {} };

  const buffer = a.createBuffer(1, a.sampleRate * 3, a.sampleRate);
  const data = buffer.getChannelData(0);
  let last = 0;
  for (let i = 0; i < data.length; i++) {
    last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02;
    data[i] = last * 3.2;
  }
  const noise = a.createBufferSource();
  noise.buffer = buffer;
  noise.loop = true;

  const filter = a.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 300;
  const master = a.createGain();
  master.gain.value = 0.0001;
  master.gain.exponentialRampToValueAtTime(0.14, a.currentTime + 1.5);
  noise.connect(filter).connect(master).connect(a.destination);

  const drones = [110, 164.81, 220.6].map((f) => {
    const o = a.createOscillator();
    const g = a.createGain();
    o.frequency.value = f;
    g.gain.value = 0.09;
    o.connect(g).connect(master);
    o.start();
    return o;
  });
  noise.start();

  return {
    breathe(level: number) {
      filter.frequency.setTargetAtTime(220 + level * 900, a.currentTime, 0.9);
      master.gain.setTargetAtTime(0.07 + level * 0.13, a.currentTime, 0.9);
    },
    stop() {
      master.gain.cancelScheduledValues(a.currentTime);
      master.gain.setTargetAtTime(0.0001, a.currentTime, 0.15);
      setTimeout(() => {
        noise.stop();
        drones.forEach((o) => o.stop());
        master.disconnect();
      }, 700);
    },
  };
}
