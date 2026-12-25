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

/** Filtered noise that swells and fades, for the clouds. */
function wind(length = 0.55, volume = 0.2) {
  const frames = Math.floor(context.sampleRate * length);
  const buffer = context.createBuffer(1, frames, context.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < frames; i++) data[i] = Math.random() * 2 - 1;
  const source = context.createBufferSource();
  const filter = context.createBiquadFilter();
  const gain = context.createGain();
  const now = context.currentTime;
  filter.type = "lowpass";
  filter.frequency.setValueAtTime(250, now);
  filter.frequency.linearRampToValueAtTime(1300, now + length * 0.45);
  filter.frequency.linearRampToValueAtTime(250, now + length);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(volume, now + length * 0.4);
  gain.gain.linearRampToValueAtTime(0.0001, now + length);
  source.buffer = buffer;
  source.connect(filter).connect(gain).connect(context.destination);
  source.start(now);
}

const SOUNDS = {
  spot: () => { tone(740, 0, 0.09, "triangle"); tone(1110, 0.07, 0.14, "triangle"); },
  clouds: () => wind(),
  mark: () => tone(520, 0, 0.06, "square", 0.05),
  hit: () => { tone(660, 0, 0.12); tone(880, 0.08, 0.16); },
  perfect: () => { tone(660, 0, 0.1); tone(990, 0.07, 0.1); tone(1320, 0.14, 0.24); },
  miss: () => tone(200, 0, 0.22, "sawtooth", 0.05),
  streak: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, i * 0.05, 0.12, "triangle", 0.08)),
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
