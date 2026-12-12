// Procedural sound, no audio files: every effect is a short WebAudio oscillator phrase,
// created on the first user gesture so the browser's autoplay rules are satisfied.

export function createAudio() {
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

  function tone(freq, start, duration, type, volume) {
    const ctx = ensure();
    if (ctx === null || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(0, ctx.currentTime + start);
    gain.gain.linearRampToValueAtTime(volume, ctx.currentTime + start + 0.01);
    gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(ctx.currentTime + start);
    osc.stop(ctx.currentTime + start + duration + 0.05);
  }

  return {
    unlock() {
      ensure();
    },
    toggleMute() {
      muted = !muted;
      return muted;
    },
    isMuted() {
      return muted;
    },
    ember() {
      tone(660, 0, 0.16, 'sine', 0.16);
      tone(990, 0.07, 0.22, 'sine', 0.14);
    },
    gate() {
      tone(523, 0, 0.14, 'triangle', 0.16);
      tone(659, 0.09, 0.14, 'triangle', 0.16);
      tone(784, 0.18, 0.26, 'triangle', 0.18);
    },
    bump() {
      tone(110, 0, 0.09, 'square', 0.07);
    },
    wisp() {
      tone(220, 0, 0.28, 'sawtooth', 0.1);
      tone(207, 0.05, 0.3, 'sawtooth', 0.09);
    },
    level() {
      tone(392, 0, 0.14, 'triangle', 0.16);
      tone(523, 0.1, 0.14, 'triangle', 0.16);
      tone(659, 0.2, 0.3, 'triangle', 0.18);
    },
    win() {
      const notes = [523, 659, 784, 1047, 784, 1047];
      notes.forEach((freq, i) => tone(freq, i * 0.12, 0.3, 'triangle', 0.17));
    },
    click() {
      tone(440, 0, 0.06, 'sine', 0.08);
    },
  };
}
