// Synthesized sound effects: plain WebAudio oscillators and filtered noise, no audio
// files, so the game stays offline and self-contained. Created lazily on the first
// user gesture; muted state is kept here and toggled with M.

export function createSound() {
  let context = null;
  let muted = false;

  function ensure() {
    if (context === null) {
      try {
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        context = new AudioContext();
      } catch {
        context = null;
      }
    }
    if (context !== null && context.state === 'suspended') void context.resume();
    return context;
  }

  function tone(freq, when, length, type, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    amp.gain.setValueAtTime(0, ctx.currentTime + when);
    amp.gain.linearRampToValueAtTime(gain, ctx.currentTime + when + 0.01);
    amp.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + when + length);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(ctx.currentTime + when);
    osc.stop(ctx.currentTime + when + length + 0.05);
  }

  function noise(when, length, gain) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const size = Math.floor(ctx.sampleRate * length);
    const buffer = ctx.createBuffer(1, size, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < size; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / size);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 1200;
    const amp = ctx.createGain();
    amp.gain.value = gain;
    source.connect(filter);
    filter.connect(amp);
    amp.connect(ctx.destination);
    source.start(ctx.currentTime + when);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    get muted() {
      return muted;
    },
    /** A soft thock as the trowel turns the soil. */
    till() {
      noise(0, 0.12, 0.25);
      tone(140, 0, 0.1, 'triangle', 0.12);
    },
    /** A seed dropped into the furrow. */
    plant() {
      tone(520, 0, 0.09, 'sine', 0.16);
      tone(780, 0.07, 0.12, 'sine', 0.14);
    },
    /** Water splashing from the can. */
    water() {
      noise(0, 0.35, 0.3);
      tone(300, 0.05, 0.2, 'sine', 0.05);
    },
    /** A happy little pluck when a crop is picked. */
    harvest() {
      tone(660, 0, 0.1, 'sine', 0.18);
      tone(880, 0.08, 0.12, 'sine', 0.18);
      tone(1320, 0.16, 0.16, 'sine', 0.12);
    },
    /** Coins landing in the purse. */
    coin() {
      tone(988, 0, 0.09, 'square', 0.07);
      tone(1319, 0.08, 0.18, 'square', 0.07);
    },
    /** A dull buzz when an action cannot be done. */
    error() {
      tone(160, 0, 0.16, 'sawtooth', 0.08);
    },
    /** Morning chime as a new day begins. */
    day() {
      tone(523, 0, 0.14, 'sine', 0.12);
      tone(659, 0.12, 0.14, 'sine', 0.12);
      tone(784, 0.24, 0.22, 'sine', 0.12);
    },
  };
}
