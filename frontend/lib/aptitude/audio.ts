let sharedAudioContext: AudioContext | null = null;

function resolveAudioContextCtor(): (new () => AudioContext) | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as {
    AudioContext?: new () => AudioContext;
    webkitAudioContext?: new () => AudioContext;
  };
  return win.AudioContext || win.webkitAudioContext || null;
}

export function getQuizAudioContext(): AudioContext | null {
  try {
    if (sharedAudioContext && sharedAudioContext.state !== "closed") {
      return sharedAudioContext;
    }
    const Ctor = resolveAudioContextCtor();
    if (!Ctor) return null;
    sharedAudioContext = new Ctor();
    return sharedAudioContext;
  } catch {
    return null;
  }
}

export function resetQuizAudioContextForTests(): void {
  sharedAudioContext = null;
}

export function unlockQuizAudioContext(): void {
  try {
    const ctx = getQuizAudioContext();
    if (ctx && ctx.state === "suspended") {
      void ctx.resume();
    }
  } catch {
    // Ignore autoplay unlock errors safely
  }
}

/**
 * Plays crisp audio feedback for checked aptitude answers:
 * - Correct: short pleasant ascending chime ("good")
 * - Incorrect: brief filtered noise + low buzz ("small noisy")
 */
export function playAnswerFeedbackSound(isCorrect: boolean): void {
  try {
    const ctx = getQuizAudioContext();
    if (!ctx) return;
    if (ctx.state === "suspended") {
      void ctx.resume();
    }

    const now = ctx.currentTime;

    if (isCorrect) {
      const notes = [
        { freq: 523.25, start: 0, dur: 0.12, gain: 0.09 },
        { freq: 659.25, start: 0.06, dur: 0.14, gain: 0.1 },
        { freq: 783.99, start: 0.12, dur: 0.18, gain: 0.08 },
      ];
      for (const note of notes) {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(note.freq, now + note.start);

        gain.gain.setValueAtTime(0.0001, now + note.start);
        gain.gain.linearRampToValueAtTime(note.gain, now + note.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + note.start + note.dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(now + note.start);
        osc.stop(now + note.start + note.dur + 0.02);
      }
      return;
    }

    // Incorrect: brief low buzz + filtered short noise burst ("small noisy")
    const osc = ctx.createOscillator();
    const oscGain = ctx.createGain();
    osc.type = "sawtooth";
    osc.frequency.setValueAtTime(165, now);
    osc.frequency.exponentialRampToValueAtTime(110, now + 0.16);

    oscGain.gain.setValueAtTime(0.0001, now);
    oscGain.gain.linearRampToValueAtTime(0.065, now + 0.015);
    oscGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.17);

    osc.connect(oscGain);
    oscGain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.18);

    const sampleRate = ctx.sampleRate || 44100;
    const frameCount = Math.max(1, Math.floor(sampleRate * 0.13));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const channelData = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = (Math.random() * 2 - 1) * (1 - i / frameCount);
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(480, now);
    filter.Q.setValueAtTime(1.2, now);

    const noiseGain = ctx.createGain();
    noiseGain.gain.setValueAtTime(0.0001, now);
    noiseGain.gain.linearRampToValueAtTime(0.06, now + 0.01);
    noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.13);

    noise.connect(filter);
    filter.connect(noiseGain);
    noiseGain.connect(ctx.destination);
    noise.start(now);
    noise.stop(now + 0.14);
  } catch {
    // Ignore browser audio errors cleanly
  }
}
