export type InboxSoundActivity =
  | "select-card"
  | "reorder-swap"
  | "star-on"
  | "star-off"
  | "nav-switch"
  | "tab-switch"
  | "section-open"
  | "section-close"
  | "compose-open"
  | "send-mail"
  | "archive-item"
  | "download-file"
  | "toggle-theme"
  | "logout-open"
  | "logout-confirm"
  | "default";

let sharedAudioCtx: AudioContext | null = null;
let cachedNoiseBuffer: AudioBuffer | null = null;
let lastActivitySoundAt = 0;

export function getLastActivitySoundAt(): number {
  return lastActivitySoundAt;
}

function getAudioContext(): AudioContext | null {
  if (typeof window === "undefined") return null;
  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext?: typeof AudioContext })
      .webkitAudioContext;
  if (!AudioCtx) return null;

  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === "suspended") {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

function getNoiseBuffer(ctx: AudioContext): AudioBuffer {
  if (cachedNoiseBuffer && cachedNoiseBuffer.sampleRate === ctx.sampleRate) {
    return cachedNoiseBuffer;
  }
  const length = Math.floor(ctx.sampleRate * 0.25);
  const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < length; i++) {
    data[i] = Math.random() * 2 - 1;
  }
  cachedNoiseBuffer = buffer;
  return buffer;
}

function playTone(
  ctx: AudioContext,
  opts: {
    type: OscillatorType;
    freqStart: number;
    freqEnd?: number;
    delay?: number;
    duration: number;
    gainPeak: number;
    filterFreq?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = opts.type;
  osc.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    osc.frequency.exponentialRampToValueAtTime(
      Math.max(25, opts.freqEnd),
      now + opts.duration
    );
  }

  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + 0.006);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  if (opts.filterFreq) {
    const filter = ctx.createBiquadFilter();
    filter.type = "lowpass";
    filter.frequency.setValueAtTime(opts.filterFreq, now);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }

  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + optionsDuration(opts.duration));
}

function optionsDuration(d: number): number {
  return d + 0.02;
}

function playNoiseBurst(
  ctx: AudioContext,
  opts: {
    delay?: number;
    duration: number;
    gainPeak: number;
    filterType: BiquadFilterType;
    freqStart: number;
    freqEnd?: number;
    q?: number;
  }
) {
  const now = ctx.currentTime + (opts.delay ?? 0);
  const src = ctx.createBufferSource();
  src.buffer = getNoiseBuffer(ctx);

  const filter = ctx.createBiquadFilter();
  filter.type = opts.filterType;
  filter.Q.setValueAtTime(opts.q ?? 1.2, now);
  filter.frequency.setValueAtTime(opts.freqStart, now);
  if (opts.freqEnd && opts.freqEnd !== opts.freqStart) {
    filter.frequency.exponentialRampToValueAtTime(
      Math.max(40, opts.freqEnd),
      now + opts.duration
    );
  }

  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.linearRampToValueAtTime(opts.gainPeak, now + 0.005);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + opts.duration);

  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);

  src.start(now);
  src.stop(now + opts.duration + 0.02);
}

export function playActivitySound(
  activity: InboxSoundActivity,
  isMuted = false
): void {
  lastActivitySoundAt = Date.now();
  if (isMuted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  if (ctx.state !== "running") {
    ctx.resume()
      .then(() => {
        if (ctx.state === "running") playActivitySound(activity, isMuted);
      })
      .catch(() => {});
    return;
  }

  switch (activity) {
    case "select-card":
      playNoiseBurst(ctx, {
        duration: 0.045,
        gainPeak: 0.09,
        filterType: "bandpass",
        freqStart: 1900,
        freqEnd: 950,
        q: 1.5,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 240,
        freqEnd: 130,
        duration: 0.05,
        gainPeak: 0.11,
      });
      break;

    case "reorder-swap":
      playNoiseBurst(ctx, {
        duration: 0.024,
        gainPeak: 0.08,
        filterType: "highpass",
        freqStart: 2400,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 480,
        freqEnd: 320,
        duration: 0.032,
        gainPeak: 0.08,
      });
      break;

    case "star-on":
      playTone(ctx, {
        type: "sine",
        freqStart: 1046.5,
        duration: 0.14,
        gainPeak: 0.09,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 1567.98,
        delay: 0.055,
        duration: 0.22,
        gainPeak: 0.095,
      });
      break;

    case "star-off":
      playTone(ctx, {
        type: "sine",
        freqStart: 784,
        freqEnd: 523.25,
        duration: 0.1,
        gainPeak: 0.065,
      });
      break;

    case "nav-switch":
      playNoiseBurst(ctx, {
        duration: 0.022,
        gainPeak: 0.1,
        filterType: "bandpass",
        freqStart: 1400,
        q: 2.2,
      });
      playTone(ctx, {
        type: "square",
        freqStart: 310,
        freqEnd: 460,
        duration: 0.048,
        gainPeak: 0.055,
        filterFreq: 1300,
      });
      break;

    case "tab-switch":
      playNoiseBurst(ctx, {
        duration: 0.018,
        gainPeak: 0.075,
        filterType: "bandpass",
        freqStart: 2800,
        q: 2.0,
      });
      break;

    case "section-open":
      // Bright ascending two-note cue when a navigation group expands.
      playTone(ctx, {
        type: "sine",
        freqStart: 440,
        freqEnd: 587.33,
        duration: 0.075,
        gainPeak: 0.055,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 659.25,
        delay: 0.065,
        duration: 0.09,
        gainPeak: 0.045,
      });
      break;

    case "section-close":
      // Softer descending cue when a navigation group collapses.
      playTone(ctx, {
        type: "sine",
        freqStart: 587.33,
        freqEnd: 392,
        duration: 0.105,
        gainPeak: 0.05,
      });
      break;

    case "compose-open":
      playNoiseBurst(ctx, {
        duration: 0.11,
        gainPeak: 0.06,
        filterType: "bandpass",
        freqStart: 800,
        freqEnd: 2400,
        q: 1.1,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 440,
        freqEnd: 659.25,
        delay: 0.03,
        duration: 0.14,
        gainPeak: 0.08,
      });
      break;

    case "send-mail":
      playTone(ctx, {
        type: "sine",
        freqStart: 880,
        duration: 0.05,
        gainPeak: 0.085,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 880,
        delay: 0.08,
        duration: 0.05,
        gainPeak: 0.085,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 1174.66,
        delay: 0.165,
        duration: 0.19,
        gainPeak: 0.095,
      });
      break;

    case "archive-item":
      playTone(ctx, {
        type: "sine",
        freqStart: 170,
        freqEnd: 58,
        duration: 0.13,
        gainPeak: 0.14,
      });
      playNoiseBurst(ctx, {
        delay: 0.015,
        duration: 0.04,
        gainPeak: 0.085,
        filterType: "lowpass",
        freqStart: 1100,
      });
      break;

    case "download-file":
      playTone(ctx, {
        type: "triangle",
        freqStart: 587.33,
        duration: 0.08,
        gainPeak: 0.08,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 880,
        delay: 0.075,
        duration: 0.15,
        gainPeak: 0.085,
      });
      break;

    case "toggle-theme":
      playNoiseBurst(ctx, {
        duration: 0.025,
        gainPeak: 0.09,
        filterType: "bandpass",
        freqStart: 1600,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 420,
        freqEnd: 680,
        duration: 0.06,
        gainPeak: 0.07,
      });
      break;

    case "logout-open":
      // Curious rising cue: soft "door opening" whoosh with a two-note lift.
      playNoiseBurst(ctx, {
        duration: 0.14,
        gainPeak: 0.05,
        filterType: "bandpass",
        freqStart: 600,
        freqEnd: 2200,
        q: 1.2,
      });
      playTone(ctx, {
        type: "sine",
        freqStart: 587.33,
        freqEnd: 880,
        duration: 0.11,
        gainPeak: 0.07,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 1174.66,
        delay: 0.09,
        duration: 0.16,
        gainPeak: 0.06,
      });
      break;

    case "logout-confirm":
      // Final power-down: low thud followed by a descending two-tone tail.
      playTone(ctx, {
        type: "sine",
        freqStart: 220,
        freqEnd: 55,
        duration: 0.2,
        gainPeak: 0.14,
      });
      playTone(ctx, {
        type: "triangle",
        freqStart: 659.25,
        freqEnd: 220,
        delay: 0.06,
        duration: 0.28,
        gainPeak: 0.075,
      });
      playNoiseBurst(ctx, {
        delay: 0.1,
        duration: 0.12,
        gainPeak: 0.045,
        filterType: "lowpass",
        freqStart: 900,
        freqEnd: 180,
      });
      break;

    default:
      playTone(ctx, {
        type: "triangle",
        freqStart: 520,
        freqEnd: 640,
        duration: 0.045,
        gainPeak: 0.07,
      });
      break;
  }
}

export function playUiButtonClick(
  variant: InboxSoundActivity = "default",
  isMuted = false
): void {
  playActivitySound(variant, isMuted);
}