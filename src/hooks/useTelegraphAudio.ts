import { useState, useRef, useCallback, useEffect } from "react";

const MUTE_STORAGE_KEY = "ustmb.mail.muted";

const readStoredMute = () => {
  if (typeof window === "undefined") return false;
  try {
    return window.localStorage.getItem(MUTE_STORAGE_KEY) === "1";
  } catch {
    return false;
  }
};

export function useTelegraphAudio() {
  const [isMuted, setIsMuted] = useState(readStoredMute);
  const isMutedRef = useRef(readStoredMute());

  const audioCtxRef = useRef<AudioContext | null>(null);

  // Keep the ref in sync with state outside of render (React forbids
  // mutating refs while rendering).
  useEffect(() => {
    isMutedRef.current = isMuted;
    try {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(MUTE_STORAGE_KEY, isMuted ? "1" : "0");
      }
    } catch {
      /* storage unavailable: keep the in-memory value */
    }
  }, [isMuted]);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const getAudioContext = useCallback(() => {
    if (isMutedRef.current || typeof window === "undefined") return null;
    if (!audioCtxRef.current) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (AudioCtx) {
        audioCtxRef.current = new AudioCtx();
      }
    }
    if (audioCtxRef.current && audioCtxRef.current.state === "suspended") {
      audioCtxRef.current.resume().catch(() => {});
    }
    return audioCtxRef.current;
  }, []);

  const playKeyClickSound = useCallback(
    (isDash: boolean, volume = 0.08, delaySec = 0) => {
      if (isMutedRef.current) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime + delaySec;
      const bodyDuration = (isDash ? 115 : 52) / 1000;
      const clickDuration = 0.016;

      const osc = ctx.createOscillator();
      const bodyGain = ctx.createGain();
      osc.type = "triangle";
      const baseFreq = isDash ? 420 : 540;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(
        isDash ? 210 : 270,
        now + bodyDuration
      );

      bodyGain.gain.setValueAtTime(0.0001, now);
      bodyGain.gain.exponentialRampToValueAtTime(volume, now + 0.005);
      bodyGain.gain.exponentialRampToValueAtTime(0.0001, now + bodyDuration);

      osc.connect(bodyGain);
      bodyGain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + bodyDuration + 0.005);

      const clickOsc = ctx.createOscillator();
      const clickGain = ctx.createGain();
      clickOsc.type = "sine";
      clickOsc.frequency.setValueAtTime(isDash ? 1350 : 1650, now);
      clickOsc.frequency.exponentialRampToValueAtTime(320, now + clickDuration);

      clickGain.gain.setValueAtTime(0.0001, now);
      clickGain.gain.exponentialRampToValueAtTime(volume * 0.75, now + 0.002);
      clickGain.gain.exponentialRampToValueAtTime(0.0001, now + clickDuration);

      clickOsc.connect(clickGain);
      clickGain.connect(ctx.destination);
      clickOsc.start(now);
      clickOsc.stop(now + clickDuration + 0.003);
    },
    [getAudioContext]
  );

  const playUiButtonClick = useCallback(
    (tone: "default" | "toggle" | "submit" = "default") => {
      if (isMutedRef.current) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      const startFreq =
        tone === "toggle" ? 760 : tone === "submit" ? 620 : 840;
      const endFreq = tone === "toggle" ? 520 : 420;

      osc.frequency.setValueAtTime(startFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.045);

      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.065, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);

      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.055);
    },
    [getAudioContext]
  );

  const playResultChime = useCallback(
    (status: "verified" | "denied") => {
      if (isMutedRef.current) return;
      const ctx = getAudioContext();
      if (!ctx) return;

      const notes =
        status === "verified"
          ? [
              { freq: 587.33, dur: 0.085, delay: 0 },
              { freq: 880, dur: 0.14, delay: 0.09 },
            ]
          : [
              { freq: 329.63, dur: 0.1, delay: 0 },
              { freq: 246.94, dur: 0.16, delay: 0.11 },
            ];

      notes.forEach(({ freq, dur, delay }) => {
        const start = ctx.currentTime + delay;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(freq, start);

        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(0.075, start + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + dur);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(start);
        osc.stop(start + dur + 0.01);
      });
    },
    [getAudioContext]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      isMutedRef.current = next;
      if (!next) {
        playUiButtonClick("toggle");
      } else if (audioCtxRef.current && audioCtxRef.current.state === "running") {
        audioCtxRef.current.suspend().catch(() => {});
      }
      return next;
    });
  }, [playUiButtonClick]);

  return {
    isMuted,
    isMutedRef,
    toggleMute,
    getAudioContext,
    playKeyClickSound,
    playUiButtonClick,
    playResultChime,
  };
}
