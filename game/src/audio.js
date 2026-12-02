// Sound, synthesized live with WebAudio: no audio files, no network.
// Every effect is a short oscillator/noise envelope; a quiet pentatonic bass
// line ticks along underneath while playing. The context only starts after a
// user gesture, so headless screenshots stay silent and error-free.

const MUSIC_NOTES = [110, 130.81, 146.83, 164.81, 196, 220, 261.63, 293.66];
const MUSIC_STEP = 0.22;

export function createAudio() {
  let context = null;
  let master = null;
  let musicGain = null;
  let muted = false;
  let musicTimer = 0;
  let musicIndex = 0;
  let musicOn = false;

  function ensure() {
    if (context) {
      if (context.state === 'suspended') context.resume().catch(() => {});
      return true;
    }
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return false;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.5;
      master.connect(context.destination);
      musicGain = context.createGain();
      musicGain.gain.value = 0.1;
      musicGain.connect(master);
      return true;
    } catch {
      return false;
    }
  }

  /** A single oscillator blip: frequency slides from `from` to `to` over `seconds`. */
  function blip(from, to, seconds, type, volume, when = 0) {
    if (!context || muted) return;
    try {
      const start = context.currentTime + when;
      const osc = context.createOscillator();
      const gain = context.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(from, start);
      osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), start + seconds);
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      osc.connect(gain);
      gain.connect(master);
      osc.start(start);
      osc.stop(start + seconds + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  /** A burst of filtered noise, for explosions and hits. */
  function noise(seconds, volume, lowpass) {
    if (!context || muted) return;
    try {
      const start = context.currentTime;
      const length = Math.max(1, Math.floor(context.sampleRate * seconds));
      const buffer = context.createBuffer(1, length, context.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
      const source = context.createBufferSource();
      source.buffer = buffer;
      const filter = context.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = lowpass;
      const gain = context.createGain();
      gain.gain.setValueAtTime(volume, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      source.start(start);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  return {
    /** Call from any user gesture; safe to call any time. */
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
    shoot() {
      blip(880, 320, 0.09, 'square', 0.08);
    },
    foeDown() {
      blip(320, 90, 0.16, 'sawtooth', 0.14);
      noise(0.12, 0.1, 2400);
    },
    mote() {
      blip(1320, 1760, 0.08, 'sine', 0.12);
    },
    powerup() {
      blip(523, 523, 0.1, 'triangle', 0.14);
      blip(659, 659, 0.1, 'triangle', 0.14, 0.09);
      blip(784, 784, 0.16, 'triangle', 0.14, 0.18);
    },
    playerHit() {
      blip(220, 40, 0.4, 'sawtooth', 0.22);
      noise(0.3, 0.2, 1200);
    },
    waveClear() {
      blip(523, 523, 0.12, 'triangle', 0.14);
      blip(659, 659, 0.12, 'triangle', 0.14, 0.11);
      blip(784, 784, 0.12, 'triangle', 0.14, 0.22);
      blip(1047, 1047, 0.24, 'triangle', 0.16, 0.33);
    },
    gameOver() {
      blip(392, 392, 0.22, 'triangle', 0.16);
      blip(311, 311, 0.22, 'triangle', 0.16, 0.2);
      blip(233, 110, 0.5, 'triangle', 0.16, 0.4);
    },
    bossRoar() {
      blip(90, 45, 0.6, 'sawtooth', 0.2);
      noise(0.5, 0.14, 700);
    },
    /** Advance the bass line; call once a frame with the frame's dt while playing. */
    music(dt) {
      if (!musicOn || !context || muted) return;
      musicTimer -= dt;
      if (musicTimer > 0) return;
      musicTimer += MUSIC_STEP;
      musicIndex += 1;
      const note = MUSIC_NOTES[(musicIndex * 5 + 3) % MUSIC_NOTES.length];
      blip(note, note * 0.995, MUSIC_STEP * 0.9, 'triangle', 0.5);
    },
    startMusic() {
      musicOn = true;
      musicTimer = 0;
    },
    stopMusic() {
      musicOn = false;
    },
  };
}
