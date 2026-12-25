// Short synthesized sounds, so there are no audio files to load.
let context = null;
let muted = false;

function tone(frequency, start, length, type = "sine", volume = 0.12) {
  const oscillator = context.createOscillator();
  const gain = context.createGain();
  const at = context.currentTime + start;
  oscillator.type = type;
  oscillator.frequency.value = frequency;
  gain.gain.setValueAtTime(volume, at);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
  oscillator.connect(gain).connect(context.destination);
  oscillator.start(at);
  oscillator.stop(at + length);
}

const SOUNDS = {
  lights: () => tone(880, 0, 0.12, "triangle"),
  dark: () => tone(160, 0, 0.28, "triangle", 0.2),
  mark: () => tone(520, 0, 0.06, "square", 0.05),
  hit: () => { tone(660, 0, 0.12); tone(880, 0.08, 0.16); },
  perfect: () => { tone(660, 0, 0.1); tone(990, 0.07, 0.1); tone(1320, 0.14, 0.24); },
  miss: () => tone(200, 0, 0.22, "sawtooth", 0.05),
  end: () => [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.1, 0.3)),
};

export const Sound = {
  /** Browsers allow sound only after a click, so call this from one. */
  unlock() {
    try {
      context ??= new AudioContext();
      context.resume();
    } catch {
      context = null;
    }
  },
  play(name) {
    if (context && !muted) SOUNDS[name]();
  },
  toggle() {
    muted = !muted;
    return muted;
  },
};
