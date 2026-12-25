const KEY = 'chinaso.sound';
let context: AudioContext | undefined;

export function isSoundOn() {
  try {
    return localStorage.getItem(KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? 'on' : 'off');
  } catch {
    // stays as it was
  }
}

/** Phones only allow sound after a tap, so this prepares it at the first one. */
export function unlockAudio() {
  if (typeof AudioContext === 'undefined') return;
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume().catch(() => {});
}

const canPlay = () => isSoundOn() && context?.state === 'running';

function tone(frequency: number, after: number, length: number, loud = 0.2, type: OscillatorType = 'sine') {
  const start = context!.currentTime + after;
  const source = context!.createOscillator();
  const volume = context!.createGain();
  source.type = type;
  source.frequency.value = frequency;
  volume.gain.setValueAtTime(0.0001, start);
  volume.gain.exponentialRampToValueAtTime(loud, start + 0.02);
  volume.gain.exponentialRampToValueAtTime(0.0001, start + length - 0.03);
  source.connect(volume).connect(context!.destination);
  source.start(start);
  source.stop(start + length);
}

/** Paper: a short breath of noise, brighter or darker. */
function rustle(after: number, length: number, pitch: number, loud: number) {
  const { sampleRate, currentTime, destination } = context!;
  const buffer = context!.createBuffer(1, Math.ceil(sampleRate * length), sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length) ** 2;
  const source = context!.createBufferSource();
  const filter = context!.createBiquadFilter();
  const volume = context!.createGain();
  source.buffer = buffer;
  filter.type = 'bandpass';
  filter.frequency.value = pitch;
  volume.gain.value = loud;
  source.connect(filter).connect(volume).connect(destination);
  source.start(currentTime + after);
}

/** Two short notes, and a buzz where phones can. */
export function playYourTurn() {
  if (!isSoundOn()) return;
  navigator.vibrate?.(80);
  if (canPlay()) [660, 880].forEach((frequency, i) => tone(frequency, i * 0.13, 0.25));
}
/** A card lands on the table. */
export function playCardSound() {
  if (canPlay()) rustle(0.18, 0.09, 1_800, 0.7);
}
export function playSweepSound() {
  if (canPlay()) rustle(0, 0.32, 900, 0.5);
}
export function playDealSound(cards: number) {
  if (canPlay()) for (let i = 0; i < Math.min(cards, 17); i++) rustle(i * 0.045, 0.06, 2_600, 0.35);
}
/** For a kot, a sur, or the end of a game. */
export function playFanfare() {
  if (canPlay()) [523, 659, 784, 1047].forEach((frequency, i) => tone(frequency, i * 0.12, i === 3 ? 0.7 : 0.2, 0.16, 'triangle'));
}
