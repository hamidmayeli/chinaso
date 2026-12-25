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

/** Two short notes, and a buzz where phones can. */
export function playYourTurn() {
  if (!isSoundOn()) return;
  navigator.vibrate?.(80);
  if (context?.state !== 'running') return;
  [660, 880].forEach((frequency, i) => {
    const start = context!.currentTime + i * 0.13;
    const tone = context!.createOscillator();
    const volume = context!.createGain();
    tone.frequency.value = frequency;
    volume.gain.setValueAtTime(0.0001, start);
    volume.gain.exponentialRampToValueAtTime(0.2, start + 0.02);
    volume.gain.exponentialRampToValueAtTime(0.0001, start + 0.22);
    tone.connect(volume).connect(context!.destination);
    tone.start(start);
    tone.stop(start + 0.25);
  });
}
