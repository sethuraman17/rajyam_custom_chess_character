function writeString(view: DataView, offset: number, value: string) {
  for (let index = 0; index < value.length; index += 1) view.setUint8(offset + index, value.charCodeAt(index));
}

export function encodeWav(samples: Float32Array, sampleRate = 22050): string {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  writeString(view, 0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  writeString(view, 8, "WAVE");
  writeString(view, 12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  writeString(view, 36, "data");
  view.setUint32(40, samples.length * 2, true);
  for (let index = 0; index < samples.length; index += 1) {
    const clamped = Math.max(-1, Math.min(1, samples[index]));
    view.setInt16(44 + index * 2, clamped * 0x7fff, true);
  }
  const bytes = new Uint8Array(buffer);
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < bytes.length; index += chunk) {
    binary += String.fromCharCode(...bytes.subarray(index, index + chunk));
  }
  return `data:audio/wav;base64,${btoa(binary)}`;
}

export function tone(options: {
  frequency: number;
  duration: number;
  type?: "sine" | "square" | "triangle";
  volume?: number;
  slide?: number;
  sampleRate?: number;
}): string {
  const sampleRate = options.sampleRate ?? 22050;
  const length = Math.floor(sampleRate * options.duration);
  const samples = new Float32Array(length);
  const volume = options.volume ?? 0.2;
  for (let index = 0; index < length; index += 1) {
    const t = index / sampleRate;
    const progress = index / length;
    const frequency = options.frequency + (options.slide ?? 0) * progress;
    const envelope = Math.sin(Math.PI * Math.min(1, progress * 1.2)) * Math.pow(1 - progress, 1.4);
    const phase = 2 * Math.PI * frequency * t;
    let wave = Math.sin(phase);
    if (options.type === "square") wave = Math.sign(wave);
    if (options.type === "triangle") wave = (2 / Math.PI) * Math.asin(Math.sin(phase));
    samples[index] = wave * envelope * volume;
  }
  return encodeWav(samples, sampleRate);
}

export function noiseBurst(duration = 0.18, volume = 0.12): string {
  const sampleRate = 22050;
  const length = Math.floor(sampleRate * duration);
  const samples = new Float32Array(length);
  let brown = 0;
  for (let index = 0; index < length; index += 1) {
    brown = brown * 0.96 + (Math.random() * 2 - 1) * 0.04;
    const progress = index / length;
    samples[index] = brown * Math.pow(1 - progress, 1.6) * volume * 8;
  }
  return encodeWav(samples, sampleRate);
}

export function ambienceLoop(): string {
  const sampleRate = 22050;
  const duration = 4;
  const length = sampleRate * duration;
  const samples = new Float32Array(length);
  for (let index = 0; index < length; index += 1) {
    const t = index / sampleRate;
    const pad =
      Math.sin(2 * Math.PI * 110 * t) * 0.08 +
      Math.sin(2 * Math.PI * 164.8 * t) * 0.05 +
      Math.sin(2 * Math.PI * 220 * t) * 0.03;
    const breath = 0.65 + 0.35 * Math.sin(2 * Math.PI * 0.25 * t);
    samples[index] = pad * breath;
  }
  return encodeWav(samples, sampleRate);
}
