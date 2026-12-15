import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useAnimationControls,
} from "framer-motion";
import {
  User,
  Lock,
  ArrowLeft,
  ShieldCheck,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  AlertTriangle,
  Moon,
  Sun,
  X,
} from "lucide-react";
import "./UniversityTelegraphLogin.css";

interface MorsePulse {
  id: number;
  type: "dot" | "dash";
  authStatus?: "verified" | "denied";
  requestId?: number;
  decodedChar?: string;
  field?: "email" | "password";
}

interface QueuedMorseItem {
  type: "dot" | "dash";
  authStatus?: "verified" | "denied";
  requestId?: number;
  decodedChar?: string;
  field?: "email" | "password";
}

interface ReturnPulse {
  id: number;
  status: "verified" | "denied";
  requestId: number;
}

type PerchSlotId = "left-a" | "left-b" | "right-a" | "right-b";

const PERCH_SLOTS: Record<
  PerchSlotId,
  { side: "left" | "right"; x: number; y: number }
> = {
  "left-a": { side: "left", x: 325, y: 286 },
  "left-b": { side: "left", x: 392, y: 281 },
  "right-a": { side: "right", x: 1052, y: 281 },
  "right-b": { side: "right", x: 1118, y: 286 },
};

const ALL_PERCH_SLOTS: PerchSlotId[] = [
  "left-a",
  "left-b",
  "right-a",
  "right-b",
];

interface BirdInstance {
  id: number;
  startSide: "left" | "right";
  endSide: "left" | "right";
  perchSlot: PerchSlotId | null;
  perchTime: number;
  speedMultiplier: number;
  laneYOffset: number;
}

interface StampState {
  id: number;
  status: "verified" | "denied";
}

interface ReceivedCharFlash {
  id: number;
  char: string;
  field: "email" | "password";
}

interface PageSweepState {
  id: number;
  x: number;
  y: number;
  status: "verified" | "denied";
}

type FieldAlertKind = "persian" | "required";

const MORSE_TEMPLATE = "• — • — • — • — • —";

const GREEN_SWEEP_COLORS = [
  "rgba(20, 83, 45, 0.36)",
  "rgba(22, 163, 74, 0.42)",
  "rgba(74, 222, 128, 0.38)",
  "rgba(220, 252, 231, 0.52)",
];

const RED_SWEEP_COLORS = [
  "rgba(127, 29, 29, 0.36)",
  "rgba(220, 38, 38, 0.42)",
  "rgba(248, 113, 113, 0.38)",
  "rgba(254, 226, 226, 0.52)",
];

const ASSETS = {
  logo: "/images/telegraph/logo.png",
  student: "/images/telegraph/student.png",
  studentClicking: "/images/telegraph/student-clicking.png",
  inspector: "/images/telegraph/inspector.png",
  inspectorApproved: "/images/telegraph/inspector-approved.png",
  inspectorDenied: "/images/telegraph/inspector-denied.png",
  pole: "/images/telegraph/pole.png",
  birdPerched: "/images/telegraph/bird-perched.png",
  birdLooking: "/images/telegraph/bird-looking.png",
  birdFlying: "/images/telegraph/bird-flying.png",
};

const PERSIAN_SCRIPT_REGEX =
  /[\u0600-\u06FF\u0750-\u077F\u08A0-\u08FF\uFB50-\uFDFF\uFE70-\uFEFF\u200C\u200F]/g;

const containsPersianScript = (value: string): boolean => {
  PERSIAN_SCRIPT_REGEX.lastIndex = 0;
  return PERSIAN_SCRIPT_REGEX.test(value);
};

const stripPersianScript = (value: string): string => {
  return value.replace(PERSIAN_SCRIPT_REGEX, "");
};

const MORSE_MAP: Record<string, string> = {
  A: ".-",
  B: "-...",
  C: "-.-.",
  D: "-..",
  E: ".",
  F: "..-.",
  G: "--.",
  H: "....",
  I: "..",
  J: ".---",
  K: "-.-",
  L: ".-..",
  M: "--",
  N: "-.",
  O: "---",
  P: ".--.",
  Q: "--.-",
  R: ".-.",
  S: "...",
  T: "-",
  U: "..-",
  V: "...-",
  W: ".--",
  X: "-..-",
  Y: "-.--",
  Z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
  "@": ".--.-.",
  ".": ".-.-.-",
  "-": "-....-",
  "_": "..--.-",
  "+": ".-.-.",
  "/": "-..-.",
  " ": "/",
};

const charToMorseSequence = (
  char: string,
  options?: { scramble?: boolean; salt?: number }
): ("dot" | "dash")[] => {
  const upper = char.toUpperCase();
  const code = MORSE_MAP[upper];

  const baseSeq: ("dot" | "dash")[] = code
    ? code === "/"
      ? ["dot"]
      : code.split("").map((symbol) => (symbol === "-" ? "dash" : "dot"))
    : char.charCodeAt(0) % 2 === 0
    ? ["dot", "dash"]
    : ["dash", "dot"];

  if (!options?.scramble) {
    return baseSeq;
  }

  const salt = options.salt ?? 0;
  const shifted = baseSeq.map((pulse, idx) => {
    const flip = (char.charCodeAt(0) + idx + salt) % 2 === 0;
    return flip ? (pulse === "dash" ? "dot" : "dash") : pulse;
  });

  if (shifted.length > 1 && shifted.every((p) => p === shifted[0])) {
    shifted[shifted.length - 1] = shifted[0] === "dash" ? "dot" : "dash";
  }

  return shifted;
};

const generateDecoyMorseSequence = (seed: number): ("dot" | "dash")[] => {
  const length = 3 + (Math.abs(seed) % 3);
  const seq: ("dot" | "dash")[] = [];
  for (let i = 0; i < length; i++) {
    const isDash = (seed * 7 + i * 13) % 3 === 0;
    seq.push(isDash ? "dash" : "dot");
  }
  return seq;
};

const formatTextAsMorseTape = (
  text: string,
  options?: { scramble?: boolean; decoy?: boolean }
): string => {
  if (options?.decoy) {
    const groups = Array.from({ length: 4 }, (_, idx) => {
      const seq = generateDecoyMorseSequence(text.length * 11 + idx * 5);
      return seq.map((p) => (p === "dash" ? "—" : "•")).join("");
    });
    return groups.join("  ");
  }

  const tokens = text.split("").map((ch, idx) => {
    const seq = charToMorseSequence(ch, {
      scramble: options?.scramble,
      salt: idx,
    });
    return seq.map((pulse) => (pulse === "dash" ? "—" : "•")).join("");
  });

  const joined = tokens.join("  ");
  return joined.length > 30 ? `… ${joined.slice(-28)}` : joined;
};

const isActualCharacterTyped = (
  e: React.ChangeEvent<HTMLInputElement>,
  previousValue: string,
  sanitizedNextValue: string
): boolean => {
  const nativeEvent = e.nativeEvent as InputEvent;
  const inputType = nativeEvent?.inputType;

  if (inputType) {
    return (
      (inputType === "insertText" || inputType === "insertCompositionText") &&
      sanitizedNextValue.length > previousValue.length
    );
  }

  return sanitizedNextValue.length > previousValue.length;
};

const isAutocompleteLikeChange = (
  e: React.ChangeEvent<HTMLInputElement>,
  previousValue: string,
  sanitizedNextValue: string
): boolean => {
  if (sanitizedNextValue.length <= previousValue.length) return false;
  const nativeEvent = e.nativeEvent as InputEvent;
  const inputType = nativeEvent?.inputType;

  if (inputType === "insertReplacementText" || inputType === "insertFromPaste") {
    return true;
  }

  const delta = sanitizedNextValue.length - previousValue.length;
  return delta > 1 && (!inputType || inputType === "insertText");
};

interface FloatingTelegraphInputProps {
  inputRef: React.RefObject<HTMLInputElement | null>;
  label: string;
  value: string;
  type?: string;
  autoComplete?: string;
  isFocused: boolean;
  hasWarning: boolean;
  icon: React.ReactNode;
  trailingAction?: React.ReactNode;
  onFocus: () => void;
  onBlur: () => void;
  onChange: (e: React.ChangeEvent<HTMLInputElement>) => void;
}

const FloatingTelegraphInput: React.FC<FloatingTelegraphInputProps> = ({
  inputRef,
  label,
  value,
  type = "text",
  autoComplete,
  isFocused,
  hasWarning,
  icon,
  trailingAction,
  onFocus,
  onBlur,
  onChange,
}) => {
  const isFloated = isFocused || value.length > 0;

  return (
    <div
      className={`utl-floating-box ${
        isFocused ? "utl-floating-box--focused" : ""
      } ${hasWarning ? "utl-floating-box--warning" : ""}`}
    >
      {icon}
      <span
        aria-hidden="true"
        className={`utl-floating-label ${
          isFloated ? "utl-floating-label--active" : ""
        }`}
      >
        {label}
      </span>
      <input
        ref={inputRef}
        type={type}
        autoComplete={autoComplete}
        dir="ltr"
        value={value}
        aria-label={label}
        onFocus={onFocus}
        onBlur={onBlur}
        onChange={onChange}
        className={`utl-input ${trailingAction ? "utl-input--password" : ""}`}
      />
      {trailingAction}
      <motion.span
        aria-hidden="true"
        initial={false}
        animate={{ scaleX: isFocused ? 1 : 0, opacity: isFocused ? 1 : 0 }}
        transition={{ duration: 0.22, ease: "easeOut" }}
        className={`utl-floating-underline ${
          hasWarning ? "utl-floating-underline--warning" : ""
        }`}
      />
    </div>
  );
};

const FullScreenButtonSweep: React.FC<{ sweep: PageSweepState | null }> = ({
  sweep,
}) => {
  if (!sweep) return null;

  const vw = typeof window !== "undefined" ? window.innerWidth : 1440;
  const vh = typeof window !== "undefined" ? window.innerHeight : 900;
  const maxRadius =
    Math.hypot(Math.max(sweep.x, vw - sweep.x), Math.max(sweep.y, vh - sweep.y)) *
    1.18;

  const colors =
    sweep.status === "verified" ? GREEN_SWEEP_COLORS : RED_SWEEP_COLORS;
  const ringBorder =
    sweep.status === "verified"
      ? "rgba(74, 222, 128, 0.78)"
      : "rgba(248, 113, 113, 0.82)";

  return (
    <div
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        overflow: "hidden",
        zIndex: 45,
      }}
    >
      <AnimatePresence>
        {colors.map((bandColor, index) => (
          <motion.span
            key={`sweep-${sweep.id}-band-${index}`}
            initial={{ scale: 0, opacity: 0.92 }}
            animate={{ scale: 1, opacity: 0 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: 1.15,
              delay: index * 0.075,
              ease: [0.22, 1, 0.36, 1],
            }}
            style={{
              position: "fixed",
              left: sweep.x,
              top: sweep.y,
              width: maxRadius * 2,
              height: maxRadius * 2,
              marginLeft: -maxRadius,
              marginTop: -maxRadius,
              borderRadius: "50%",
              background: `radial-gradient(circle, transparent 42%, ${bandColor} 76%, transparent 100%)`,
              border: index === 0 ? `3px solid ${ringBorder}` : "none",
              willChange: "transform, opacity",
            }}
          />
        ))}
      </AnimatePresence>
    </div>
  );
};

interface GlassActionSubmitButtonProps {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  isSubmitting: boolean;
  outcome: "verified" | "denied" | null;
  isNightShift: boolean;
}

const GlassActionSubmitButton: React.FC<GlassActionSubmitButtonProps> = ({
  buttonRef,
  isSubmitting,
  outcome,
  isNightShift,
}) => {
  const [isPressed, setIsPressed] = useState(false);
  const [isHovered, setIsHovered] = useState(false);

  const isMerged = isSubmitting || outcome === "verified" || isPressed;

  const baseBg = useMemo(() => {
    if (outcome === "verified") {
      return "linear-gradient(180deg, #22C55E 0%, #16A34A 100%)";
    }
    if (outcome === "denied") {
      return "linear-gradient(180deg, #EF4444 0%, #DC2626 100%)";
    }
    if (isNightShift) {
      return "linear-gradient(180deg, #FFE033 0%, #F5C400 100%)";
    }
    return "linear-gradient(180deg, #3B82F6 0%, #2563EB 100%)";
  }, [outcome, isNightShift]);

  const textColor = isNightShift && outcome === null ? "#111111" : "#FFFFFF";
  const borderStyle = isNightShift ? "2px solid #111111" : "2.5px solid #111111";
  const shadowStyle = isNightShift
    ? "4px 4px 0px #07080B, inset 0 1.5px 0 rgba(255, 255, 255, 0.5)"
    : "4px 4px 0px #111111, inset 0 1.5px 0 rgba(255, 255, 255, 0.45)";

  return (
    <motion.button
      ref={buttonRef}
      type="submit"
      disabled={isSubmitting}
      aria-busy={isSubmitting}
      aria-disabled={isSubmitting || outcome === "verified"}
      dir="rtl"
      onHoverStart={() => setIsHovered(true)}
      onHoverEnd={() => setIsHovered(false)}
      onPointerDown={() => !isSubmitting && setIsPressed(true)}
      onPointerUp={() => setIsPressed(false)}
      onPointerLeave={() => setIsPressed(false)}
      onPointerCancel={() => setIsPressed(false)}
      animate={{
        scale: isPressed
          ? 0.98
          : outcome === "verified"
          ? [1, 1.028, 1]
          : isHovered
          ? 1.01
          : 1,
      }}
      transition={{
        type: "spring",
        stiffness: 420,
        damping: 22,
      }}
      style={{
        position: "relative",
        width: "100%",
        marginTop: "0.2rem",
        padding: 0,
        background: "transparent",
        border: "none",
        display: "flex",
        alignItems: "center",
        gap: isMerged ? "0px" : "9px",
        cursor: isSubmitting ? "wait" : "pointer",
        touchAction: "manipulation",
        outline: "none",
      }}
    >
      <div
        style={{
          position: "relative",
          flex: 1,
          height: "46px",
          padding: "0 0.95rem",
          borderRadius: "10px",
          background: baseBg,
          color: textColor,
          fontFamily: "inherit",
          fontWeight: 800,
          fontSize: "0.88rem",
          border: borderStyle,
          boxShadow: shadowStyle,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          transition: "background 0.22s ease, color 0.2s ease",
        }}
      >
        {outcome === "verified" && (
          <motion.span
            aria-hidden="true"
            initial={{ opacity: 0.85, scale: 0.4 }}
            animate={{ opacity: 0, scale: 1.8 }}
            transition={{ duration: 0.6, ease: "easeOut" }}
            style={{
              position: "absolute",
              inset: 0,
              background:
                "radial-gradient(circle at center, rgba(255,255,255,0.6) 0%, transparent 72%)",
              pointerEvents: "none",
            }}
          />
        )}

        <span
          role="status"
          style={{
            position: "relative",
            zIndex: 2,
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
            gap: "0.5rem",
            whiteSpace: "nowrap",
          }}
        >
          <AnimatePresence mode="wait" initial={false}>
            {isSubmitting ? (
              <motion.span
                key="pending-label"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <span>در حال بررسی...</span>
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{
                    duration: 0.8,
                    repeat: Infinity,
                    ease: "linear",
                  }}
                  style={{
                    width: "16px",
                    height: "16px",
                    borderRadius: "50%",
                    border: "2.3px solid currentColor",
                    borderTopColor: "transparent",
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                />
              </motion.span>
            ) : outcome === "verified" ? (
              <motion.span
                key="verified-label"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "0.5rem",
                }}
              >
                <span>ورود موفق</span>
                <svg width="19" height="19" viewBox="0 0 24 24" fill="none">
                  <motion.path
                    d="M5 13l4 4L19 7"
                    stroke="currentColor"
                    strokeWidth="3.2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    initial={{ pathLength: 0 }}
                    animate={{ pathLength: 1 }}
                    transition={{ duration: 0.32, ease: "easeOut" }}
                  />
                </svg>
              </motion.span>
            ) : outcome === "denied" ? (
              <motion.span
                key="denied-label"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
              >
                اطلاعات نادرست • تلاش مجدد
              </motion.span>
            ) : (
              <motion.span
                key="idle-label"
                initial={{ opacity: 0, y: 5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                transition={{ duration: 0.16 }}
              >
                ورود به سامانه
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      </div>

      <AnimatePresence initial={false}>
        {!isMerged && (
          <motion.div
            key="action-droplet"
            aria-hidden="true"
            initial={{ width: 0, opacity: 0, scale: 0.5 }}
            animate={{
              width: 46,
              opacity: 1,
              scale: isHovered ? 1.04 : 1,
              x: isHovered ? 2 : 0,
            }}
            exit={{ width: 0, opacity: 0, scale: 0.5 }}
            transition={{ type: "spring", stiffness: 450, damping: 26 }}
            style={{
              height: "46px",
              borderRadius: "999px",
              background: baseBg,
              color: textColor,
              border: borderStyle,
              boxShadow: shadowStyle,
              display: "inline-flex",
              alignItems: "center",
              justifyContent: "center",
              flexShrink: 0,
              overflow: "hidden",
            }}
          >
            {outcome === "denied" ? (
              <X size={18} strokeWidth={2.8} />
            ) : (
              <ArrowLeft size={18} strokeWidth={2.6} />
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.button>
  );
};

const LoginStrokeCheckbox: React.FC<{
  checked: boolean;
  color?: string;
  size?: number;
  duration?: number;
}> = ({ checked, color = "#111111", size = 18, duration = 0.45 }) => {
  return (
    <span
      aria-hidden="true"
      className={`utl-stroke-checkbox-box ${
        checked ? "utl-stroke-checkbox-box--checked" : ""
      }`}
    >
      <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
        <motion.path
          d="M 2.45 24.95 V 33.95 C 2.45 35.9382 4.0618 37.55 6.05 37.55 H 33.95 C 35.9382 37.55 37.55 35.9382 37.55 33.95 V 6.05 C 37.55 4.0618 35.9382 2.45 33.95 2.45 H 6.05 C 4.0618 2.45 2.45 4.0618 2.45 6.05 V 22.0617 C 2.45 23.0443 2.8516 23.9841 3.5616 24.6633 L 10.0451 30.8649 C 11.5404 32.2952 13.9308 32.1735 15.2731 30.5988 L 36.2 6.05"
          stroke={color}
          strokeLinecap="round"
          strokeWidth={3.6}
          animate={{
            strokeDasharray: checked ? 150 : 132,
            strokeDashoffset: checked ? -134 : 0,
          }}
          transition={{
            duration,
            ease: "easeInOut",
          }}
        />
      </svg>
    </span>
  );
};

const TelegraphBird: React.FC<{
  bird: BirdInstance;
  onComplete: (id: number, releasedSlot: PerchSlotId | null) => void;
}> = ({ bird, onComplete }) => {
  const [phase, setPhase] = useState<"flying-in" | "perched" | "flying-out">(
    "flying-in"
  );
  const [isLookingAround, setIsLookingAround] = useState<boolean>(false);
  const [lookLeft, setLookLeft] = useState<boolean>(bird.startSide === "right");

  const isStartRight = bird.startSide === "right";
  const isEndRight = bird.endSide === "right";
  const slotInfo = bird.perchSlot ? PERCH_SLOTS[bird.perchSlot] : null;
  const hasPerch = Boolean(slotInfo);

  const perchX = slotInfo ? slotInfo.x : 720;
  const perchY = slotInfo ? slotInfo.y : 165 + bird.laneYOffset;

  const laneY = bird.laneYOffset;
  const startX = isStartRight ? 1510 : -70;
  const startY = 82 + laneY;
  const midInX = isStartRight ? 1255 : 185;
  const midInY = 186 + laneY;

  const midOutX = isEndRight ? 1255 : 185;
  const midOutY = 166 + laneY;
  const endX = isEndRight ? 1510 : -70;
  const endY = 62 + laneY;

  const flyInDuration = 2.3 * bird.speedMultiplier;
  const flyOutDuration = 2.3 * bird.speedMultiplier;
  const activePerchTime = hasPerch ? bird.perchTime : 0;
  const totalDuration = flyInDuration + activePerchTime + flyOutDuration;

  useEffect(() => {
    const timers: ReturnType<typeof setTimeout>[] = [];
    let lookInterval: ReturnType<typeof setInterval> | null = null;
    let lookResetTimer: ReturnType<typeof setTimeout> | null = null;

    if (hasPerch && slotInfo) {
      const landTimer = setTimeout(() => {
        setPhase("perched");
        setLookLeft(slotInfo.side === "left");
        setIsLookingAround(false);

        lookInterval = setInterval(() => {
          setLookLeft((prev) => !prev);
          setIsLookingAround(true);

          if (lookResetTimer) clearTimeout(lookResetTimer);
          lookResetTimer = setTimeout(() => {
            setIsLookingAround(false);
          }, 800);
        }, 1650);
      }, flyInDuration * 1000);
      timers.push(landTimer);

      const takeoffTimer = setTimeout(() => {
        if (lookInterval) clearInterval(lookInterval);
        if (lookResetTimer) clearTimeout(lookResetTimer);
        setIsLookingAround(false);
        setPhase("flying-out");
        setLookLeft(!isEndRight);
      }, (flyInDuration + activePerchTime) * 1000);
      timers.push(takeoffTimer);
    } else {
      const midPassTimer = setTimeout(() => {
        setPhase("flying-out");
        setLookLeft(!isEndRight);
      }, flyInDuration * 1000);
      timers.push(midPassTimer);
    }

    const cleanupTimer = setTimeout(() => {
      if (lookInterval) clearInterval(lookInterval);
      if (lookResetTimer) clearTimeout(lookResetTimer);
      onComplete(bird.id, bird.perchSlot);
    }, totalDuration * 1000);
    timers.push(cleanupTimer);

    return () => {
      timers.forEach((t) => clearTimeout(t));
      if (lookInterval) clearInterval(lookInterval);
      if (lookResetTimer) clearTimeout(lookResetTimer);
    };
  }, [
    bird,
    slotInfo,
    hasPerch,
    flyInDuration,
    activePerchTime,
    totalDuration,
    isEndRight,
    onComplete,
  ]);

  const isFlying = phase !== "perched";

  const birdSrc = useMemo(() => {
    if (isFlying) return ASSETS.birdFlying;
    if (isLookingAround) return ASSETS.birdLooking;
    return ASSETS.birdPerched;
  }, [isFlying, isLookingAround]);

  const faceLeft =
    phase === "flying-in"
      ? !isStartRight
      : phase === "flying-out"
      ? !isEndRight
      : lookLeft;

  const xKeyframes = hasPerch
    ? [startX, midInX, perchX, perchX, perchX, midOutX, endX]
    : [startX, midInX, 720, midOutX, endX];

  const yKeyframes = hasPerch
    ? [startY, midInY, perchY, perchY, perchY, midOutY, endY]
    : [startY, midInY, 152 + laneY, midOutY, endY];

  const timeKeyframes = hasPerch
    ? [
        0,
        (flyInDuration * 0.45) / totalDuration,
        flyInDuration / totalDuration,
        (flyInDuration + activePerchTime * 0.5) / totalDuration,
        (flyInDuration + activePerchTime) / totalDuration,
        (flyInDuration + activePerchTime + flyOutDuration * 0.5) /
          totalDuration,
        1,
      ]
    : [0, 0.25, 0.5, 0.75, 1];

  return (
    <motion.div
      initial={{ x: startX, y: startY }}
      animate={{
        x: xKeyframes,
        y: yKeyframes,
      }}
      transition={{
        duration: totalDuration,
        times: timeKeyframes,
        ease: "easeInOut",
      }}
      className="utl-bird-container"
    >
      <motion.img
        src={birdSrc}
        alt="کبوتر تلگراف"
        animate={
          isFlying
            ? { y: [0, -4, 0], rotate: [-3, 3, -3] }
            : isLookingAround
            ? { y: [0, -1.5, 0], rotate: [0, lookLeft ? -2 : 2, 0] }
            : { y: 0, rotate: 0 }
        }
        transition={
          isFlying
            ? { duration: 0.3, repeat: Infinity, ease: "easeInOut" }
            : { duration: 0.35, ease: "easeInOut" }
        }
        className={`utl-bird-img ${
          faceLeft ? "utl-bird-face-left" : "utl-bird-face-right"
        }`}
      />
    </motion.div>
  );
};

export default function UniversityTelegraphLogin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [isNightShift, setIsNightShift] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [showResetInfo, setShowResetInfo] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [autofillMode, setAutofillMode] = useState(false);

  const [isDesktopLayout, setIsDesktopLayout] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true
  );

  const [activeField, setActiveField] = useState<"email" | "password" | null>(
    null
  );
  const [isTapping, setIsTapping] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingDecision, setPendingDecision] = useState<
    "verified" | "denied" | null
  >(null);
  const [buttonOutcome, setButtonOutcome] = useState<
    "verified" | "denied" | null
  >(null);
  const [pageSweep, setPageSweep] = useState<PageSweepState | null>(null);

  const [fieldAlert, setFieldAlert] = useState<{
    field: "email" | "password";
    kind: FieldAlertKind;
  } | null>(null);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);

  const emailAlertControls = useAnimationControls();
  const passwordAlertControls = useAnimationControls();

  const [inspectorFlashChar, setInspectorFlashChar] =
    useState<ReceivedCharFlash | null>(null);

  const [pulses, setPulses] = useState<MorsePulse[]>([]);
  const [returnPulses, setReturnPulses] = useState<ReturnPulse[]>([]);
  const [birds, setBirds] = useState<BirdInstance[]>([]);
  const [stamp, setStamp] = useState<StampState | null>(null);
  const [cardShakeKey, setCardShakeKey] = useState(0);

  const reservedSpotsRef = useRef<Set<PerchSlotId>>(new Set());
  const birdsRef = useRef<BirdInstance[]>([]);
  birdsRef.current = birds;

  const isMutedRef = useRef<boolean>(false);
  isMutedRef.current = isMuted;

  const showPasswordRef = useRef<boolean>(false);
  showPasswordRef.current = showPassword;

  const autofillModeRef = useRef<boolean>(false);
  autofillModeRef.current = autofillMode;

  const isDesktopRef = useRef<boolean>(isDesktopLayout);
  isDesktopRef.current = isDesktopLayout;

  const tapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectorCharTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const autofillResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const audioCtxRef = useRef<AudioContext | null>(null);

  const morseQueueRef = useRef<QueuedMorseItem[]>([]);
  const isProcessingQueueRef = useRef<boolean>(false);
  const queueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const processedPulsesRef = useRef<Set<number>>(new Set());
  const activeRequestIdRef = useRef<number>(0);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 55, damping: 22 });
  const smoothY = useSpring(mouseY, { stiffness: 55, damping: 22 });

  const farLayerX = useTransform(smoothX, [-600, 600], [-10, 10]);
  const farLayerY = useTransform(smoothY, [-400, 400], [-4, 4]);
  const nearLayerX = useTransform(smoothX, [-600, 600], [-22, 22]);
  const nearLayerY = useTransform(smoothY, [-400, 400], [-5, 5]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      setIsDesktopLayout(e.matches);
      if (!e.matches) {
        setBirds([]);
        reservedSpotsRef.current.clear();
      }
    };

    setIsDesktopLayout(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  const triggerSweepFromButtonCenter = useCallback(
    (status: "verified" | "denied", requestId: number) => {
      const btnEl = submitButtonRef.current;
      if (btnEl && typeof window !== "undefined") {
        const rect = btnEl.getBoundingClientRect();
        setPageSweep({
          id: requestId,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          status,
        });
      } else if (typeof window !== "undefined") {
        setPageSweep({
          id: requestId,
          x: window.innerWidth / 2,
          y: window.innerHeight * 0.72,
          status,
        });
      }
    },
    []
  );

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
    (tone = "default") => {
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

  const toggleMuteAllAudio = () => {
    const nextMuted = !isMuted;
    if (!nextMuted) {
      isMutedRef.current = false;
      setIsMuted(false);
      playUiButtonClick("toggle");
    } else {
      isMutedRef.current = true;
      setIsMuted(true);
      if (audioCtxRef.current && audioCtxRef.current.state === "running") {
        audioCtxRef.current.suspend().catch(() => {});
      }
    }
  };

  const morseTapeInfo = useMemo(() => {
    if (!activeField) {
      return {
        mode: "template" as const,
        text: MORSE_TEMPLATE,
      };
    }

    if (autofillMode) {
      const currentVal = activeField === "password" ? password : email;
      if (!currentVal) {
        return {
          mode: "template" as const,
          text: MORSE_TEMPLATE,
        };
      }
      return {
        mode: "decoy" as const,
        text: formatTextAsMorseTape(currentVal, { decoy: true }),
      };
    }

    if (activeField === "password") {
      if (!password) {
        return {
          mode: "template" as const,
          text: MORSE_TEMPLATE,
        };
      }
      if (showPassword) {
        return {
          mode: "revealed-password" as const,
          text: formatTextAsMorseTape(password, { scramble: false }),
        };
      }
      return {
        mode: "encrypted" as const,
        text: formatTextAsMorseTape(password, { scramble: true }),
      };
    }

    if (email.length > 0) {
      return {
        mode: "email" as const,
        text: formatTextAsMorseTape(email, { scramble: false }),
      };
    }

    return {
      mode: "template" as const,
      text: MORSE_TEMPLATE,
    };
  }, [email, password, activeField, showPassword, autofillMode]);

  const inspectorSpriteSrc = useMemo(() => {
    if (isSubmitting) {
      return pendingDecision === "denied"
        ? ASSETS.inspectorDenied
        : ASSETS.inspectorApproved;
    }
    if (stamp) {
      return stamp.status === "denied"
        ? ASSETS.inspectorDenied
        : ASSETS.inspectorApproved;
    }
    return ASSETS.inspector;
  }, [isSubmitting, pendingDecision, stamp]);

  const triggerFieldAlert = useCallback(
    (field: "email" | "password", kind: FieldAlertKind) => {
      setFieldAlert({ field, kind });

      const controls =
        field === "email" ? emailAlertControls : passwordAlertControls;

      requestAnimationFrame(() => {
        controls.start({
          x: [0, -8, 8, -6, 6, -3, 3, 0],
          transition: { duration: 0.34, ease: "easeInOut" },
        });
      });

      if (fieldAlertTimerRef.current) {
        clearTimeout(fieldAlertTimerRef.current);
      }

      fieldAlertTimerRef.current = setTimeout(() => {
        setFieldAlert(null);
      }, 3200);
    },
    [emailAlertControls, passwordAlertControls]
  );

  const clearFieldAlertFor = useCallback((field: "email" | "password") => {
    setFieldAlert((prev) => {
      if (prev?.field === field) {
        if (fieldAlertTimerRef.current) {
          clearTimeout(fieldAlertTimerRef.current);
          fieldAlertTimerRef.current = null;
        }
        return null;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    [
      ASSETS.studentClicking,
      ASSETS.inspectorApproved,
      ASSETS.inspectorDenied,
      ASSETS.birdPerched,
      ASSETS.birdLooking,
      ASSETS.birdFlying,
    ].forEach((src) => {
      const img = new Image();
      img.src = src;
    });

    return () => {
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
      if (inspectTimeoutRef.current) clearTimeout(inspectTimeoutRef.current);
      if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
      if (fieldAlertTimerRef.current) clearTimeout(fieldAlertTimerRef.current);
      if (inspectorCharTimerRef.current)
        clearTimeout(inspectorCharTimerRef.current);
      if (autofillResetTimerRef.current)
        clearTimeout(autofillResetTimerRef.current);
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!isDesktopRef.current) return;
    const { innerWidth, innerHeight } = window;
    mouseX.set(e.clientX - innerWidth / 2);
    mouseY.set(e.clientY - innerHeight / 2);
  };

  useEffect(() => {
    if (!isDesktopLayout) return;

    const spawnBird = () => {
      const currentBirds = birdsRef.current;
      if (currentBirds.length >= 3) return;

      const freeSlots = ALL_PERCH_SLOTS.filter(
        (slot) => !reservedSpotsRef.current.has(slot)
      );

      let perchSlot: PerchSlotId | null = null;
      if (freeSlots.length > 0 && Math.random() > 0.12) {
        perchSlot = freeSlots[Math.floor(Math.random() * freeSlots.length)];
        reservedSpotsRef.current.add(perchSlot);
      }

      const startSide: "left" | "right" = perchSlot
        ? PERCH_SLOTS[perchSlot].side
        : Math.random() > 0.5
        ? "right"
        : "left";

      const endSide: "left" | "right" = perchSlot
        ? Math.random() > 0.45
          ? startSide === "left"
            ? "right"
            : "left"
          : startSide
        : startSide === "left"
        ? "right"
        : "left";

      const activeIndex = currentBirds.length;
      const laneOffsets = [0, -34, -68];
      const laneYOffset = laneOffsets[activeIndex % laneOffsets.length];

      const newBird: BirdInstance = {
        id: Date.now() + Math.random(),
        startSide,
        endSide,
        perchSlot,
        perchTime: 3.6 + Math.random() * 3.8,
        speedMultiplier: 0.9 + Math.random() * 0.25,
        laneYOffset,
      };

      setBirds((prev) => [...prev, newBird]);
    };

    const initialTimer = setTimeout(spawnBird, 1400);
    const interval = setInterval(spawnBird, 5500);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isDesktopLayout]);

  const handleBirdComplete = useCallback(
    (id: number, releasedSlot: PerchSlotId | null) => {
      if (releasedSlot) {
        reservedSpotsRef.current.delete(releasedSlot);
      }
      setBirds((prev) => prev.filter((b) => b.id !== id));
    },
    []
  );

  const cancelPendingVerification = () => {
    activeRequestIdRef.current += 1;
    if (inspectTimeoutRef.current) {
      clearTimeout(inspectTimeoutRef.current);
      inspectTimeoutRef.current = null;
    }
    morseQueueRef.current = morseQueueRef.current.filter(
      (item) => !item.authStatus
    );
    setPulses((prev) => prev.filter((p) => !p.authStatus));
    setReturnPulses([]);
    setIsSubmitting(false);
    setPendingDecision(null);
    setButtonOutcome(null);
  };

  const emitSingleMorsePulse = useCallback(
    (item: QueuedMorseItem) => {
      const pressDuration = item.type === "dash" ? 195 : 100;

      playKeyClickSound(item.type === "dash", 0.08);

      if (tapTimeoutRef.current) {
        clearTimeout(tapTimeoutRef.current);
      }

      setIsTapping(true);
      tapTimeoutRef.current = setTimeout(() => {
        setIsTapping(false);
      }, pressDuration);

      if (!isDesktopRef.current && item.authStatus && item.requestId) {
        const resultStatus = item.authStatus;
        const reqId = item.requestId;

        if (inspectTimeoutRef.current) {
          clearTimeout(inspectTimeoutRef.current);
        }

        inspectTimeoutRef.current = setTimeout(() => {
          if (reqId !== activeRequestIdRef.current) return;

          setIsSubmitting(false);
          setPendingDecision(null);
          setButtonOutcome(resultStatus);
          playResultChime(resultStatus);
          triggerSweepFromButtonCenter(resultStatus, reqId);
          setStamp({ id: reqId, status: resultStatus });

          if (resultStatus === "denied") {
            setCardShakeKey((prev) => prev + 1);
          }
        }, 700);
        return;
      }

      const newPulse: MorsePulse = {
        id: Date.now() + Math.random(),
        type: item.type,
        authStatus: item.authStatus,
        requestId: item.requestId,
        decodedChar: item.decodedChar,
        field: item.field,
      };

      setPulses((prev) => [...prev.slice(-18), newPulse]);
    },
    [playKeyClickSound, playResultChime, triggerSweepFromButtonCenter]
  );

  const processMorseQueue = useCallback(() => {
    if (isProcessingQueueRef.current) return;
    const nextItem = morseQueueRef.current.shift();
    if (!nextItem) return;

    isProcessingQueueRef.current = true;
    emitSingleMorsePulse(nextItem);

    const stepDelay = nextItem.type === "dash" ? 250 : 150;
    queueTimerRef.current = setTimeout(() => {
      isProcessingQueueRef.current = false;
      processMorseQueue();
    }, stepDelay);
  }, [emitSingleMorsePulse]);

  const enqueueTypedCharacter = useCallback(
    (typedChar: string, field: "email" | "password", positionIndex: number) => {
      const shouldScramble =
        field === "password" && !showPasswordRef.current;
      const sequence = charToMorseSequence(typedChar, {
        scramble: shouldScramble,
        salt: positionIndex,
      });

      const items: QueuedMorseItem[] = sequence.map((type, idx) => ({
        type,
        decodedChar: idx === sequence.length - 1 ? typedChar : undefined,
        field,
      }));

      if (morseQueueRef.current.length > 16) {
        morseQueueRef.current = morseQueueRef.current.slice(-8);
      }

      morseQueueRef.current.push(...items);
      processMorseQueue();
    },
    [processMorseQueue]
  );

  const enqueueDecoyAutofillMorse = useCallback(
    (field: "email" | "password", seedText: string) => {
      setAutofillMode(true);
      autofillModeRef.current = true;
      setInspectorFlashChar(null);

      if (autofillResetTimerRef.current) {
        clearTimeout(autofillResetTimerRef.current);
      }

      const decoySeq = generateDecoyMorseSequence(
        seedText.length * 13 + (field === "password" ? 29 : 7)
      );
      const items: QueuedMorseItem[] = decoySeq.map((type) => ({
        type,
        field,
      }));

      if (morseQueueRef.current.length > 16) {
        morseQueueRef.current = morseQueueRef.current.slice(-6);
      }

      morseQueueRef.current.push(...items);
      processMorseQueue();

      autofillResetTimerRef.current = setTimeout(() => {
        setAutofillMode(false);
        autofillModeRef.current = false;
      }, 1400);
    },
    [processMorseQueue]
  );

  const handlePulseComplete = useCallback(
    (completedPulse: MorsePulse) => {
      if (processedPulsesRef.current.has(completedPulse.id)) {
        return;
      }
      processedPulsesRef.current.add(completedPulse.id);

      setPulses((prev) => prev.filter((p) => p.id !== completedPulse.id));

      playKeyClickSound(false, 0.025);

      if (
        !autofillModeRef.current &&
        completedPulse.decodedChar &&
        completedPulse.field
      ) {
        setInspectorFlashChar({
          id: completedPulse.id,
          char: completedPulse.decodedChar,
          field: completedPulse.field,
        });

        if (inspectorCharTimerRef.current) {
          clearTimeout(inspectorCharTimerRef.current);
        }

        inspectorCharTimerRef.current = setTimeout(() => {
          setInspectorFlashChar(null);
        }, 750);
      }

      if (
        completedPulse.authStatus &&
        completedPulse.requestId === activeRequestIdRef.current
      ) {
        const resultStatus = completedPulse.authStatus;
        const reqId = completedPulse.requestId;

        if (inspectTimeoutRef.current) {
          clearTimeout(inspectTimeoutRef.current);
        }

        inspectTimeoutRef.current = setTimeout(() => {
          if (reqId !== activeRequestIdRef.current) return;

          setReturnPulses((prev) => [
            ...prev,
            {
              id: Date.now() + Math.random(),
              status: resultStatus,
              requestId: reqId,
            },
          ]);
        }, 400);
      }
    },
    [playKeyClickSound]
  );

  const handleReturnPulseComplete = useCallback(
    (completedReturn: ReturnPulse) => {
      if (processedPulsesRef.current.has(completedReturn.id)) {
        return;
      }
      processedPulsesRef.current.add(completedReturn.id);

      setReturnPulses((prev) =>
        prev.filter((p) => p.id !== completedReturn.id)
      );

      if (completedReturn.requestId !== activeRequestIdRef.current) {
        return;
      }

      setIsSubmitting(false);
      setPendingDecision(null);
      setButtonOutcome(completedReturn.status);
      playResultChime(completedReturn.status);

      triggerSweepFromButtonCenter(
        completedReturn.status,
        completedReturn.requestId
      );

      setStamp({
        id: completedReturn.requestId,
        status: completedReturn.status,
      });

      if (completedReturn.status === "denied") {
        setCardShakeKey((prev) => prev + 1);
      }
    },
    [playResultChime, triggerSweepFromButtonCenter]
  );

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!email.trim()) {
      playUiButtonClick("toggle");
      triggerFieldAlert("email", "required");
      emailInputRef.current?.focus();
      return;
    }

    if (!password.trim()) {
      playUiButtonClick("toggle");
      triggerFieldAlert("password", "required");
      passwordInputRef.current?.focus();
      return;
    }

    playUiButtonClick("submit");

    const newRequestId = activeRequestIdRef.current + 1;
    activeRequestIdRef.current = newRequestId;

    setStamp(null);
    setButtonOutcome(null);
    setIsSubmitting(true);

    const isRejected =
      password.trim().length < 6 || password.trim() === "123456";
    const resultStatus: "verified" | "denied" = isRejected
      ? "denied"
      : "verified";

    setPendingDecision(resultStatus);

    morseQueueRef.current.push({
      type: "dash",
      authStatus: resultStatus,
      requestId: newRequestId,
    });
    processMorseQueue();
  };

  const wireStrokeColor = isNightShift ? "#5C584F" : "#111111";
  const checkboxStrokeColor = isNightShift
    ? rememberMe
      ? "#FFD400"
      : "#A1A1AA"
    : "#111111";

  return (
    <div
      dir="rtl"
      onMouseMove={handleMouseMove}
      onPointerDown={() => {
        if (!isMutedRef.current) getAudioContext();
      }}
      className={`utl-root ${isNightShift ? "utl-root--night" : ""}`}
    >
      <FullScreenButtonSweep sweep={pageSweep} />

      <motion.div
        key={`page-sweep-lean-${pageSweep?.id ?? 0}`}
        animate={
          pageSweep?.status === "verified"
            ? {
                y: [0, 8, -2, 0],
                scale: [1, 0.992, 1.004, 1],
              }
            : { y: 0, scale: 1 }
        }
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        className="utl-page-lean-wrapper"
        style={{
          transformOrigin: pageSweep
            ? `${pageSweep.x}px ${pageSweep.y}px`
            : "center center",
        }}
      >
        <motion.div
          animate={{ backgroundPosition: ["0px 0px", "28px 28px"] }}
          transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
          className="utl-dot-pattern"
        />

        {/* صحنه تلگراف فقط در دسکتاپ (1024px به بالا) با ابعاد اصلی رندر می‌شود */}
        {isDesktopLayout && (
          <div className="utl-stage-wrapper">
            <div className="utl-stage">
              <motion.div
                style={{ x: farLayerX, y: farLayerY }}
                className="utl-layer"
              >
                <img
                  src={ASSETS.pole}
                  alt="تیر تلگراف چپ"
                  className="utl-pole-left"
                />
                <img
                  src={ASSETS.pole}
                  alt="تیر تلگراف راست"
                  className="utl-pole-right"
                />

                <svg viewBox="0 0 1440 900" className="utl-svg-canvas">
                  <path
                    d="M -400 225 Q -36 263 -12 264 Q 95 278 202 264 Q 351 304 500 282 Q 610 266 720 272"
                    fill="none"
                    stroke={wireStrokeColor}
                    strokeWidth="2.6"
                  />
                  <path
                    d="M -400 220 Q -36 259 -12 260 Q 95 271 202 260 Q 351 294 500 274 Q 610 258 720 264"
                    fill="none"
                    stroke={wireStrokeColor}
                    strokeWidth="2"
                  />

                  <path
                    d="M 720 272 Q 830 266 940 282 Q 1089 304 1238 264 Q 1345 278 1452 264 Q 1476 263 1840 225"
                    fill="none"
                    stroke={wireStrokeColor}
                    strokeWidth="2.6"
                  />
                  <path
                    d="M 720 264 Q 830 258 940 274 Q 1089 294 1238 260 Q 1345 271 1452 260 Q 1476 259 1840 220"
                    fill="none"
                    stroke={wireStrokeColor}
                    strokeWidth="2"
                  />
                </svg>

                {birds.map((bird) => (
                  <TelegraphBird
                    key={bird.id}
                    bird={bird}
                    onComplete={handleBirdComplete}
                  />
                ))}
              </motion.div>

              <motion.div
                style={{ x: nearLayerX, y: nearLayerY }}
                className="utl-layer"
              >
                <svg viewBox="0 0 1440 900" className="utl-svg-canvas">
                  <line
                    x1="-400"
                    y1="836"
                    x2="1840"
                    y2="836"
                    stroke={wireStrokeColor}
                    strokeWidth="3"
                  />

                  <path
                    d="M 345 714 L 357 714 Q 361 714 361 718 L 361 836 Q 361 852 377 852 L 1065 852 Q 1081 852 1081 836 L 1081 716 Q 1081 712 1085 712 L 1096 712"
                    fill="none"
                    stroke={wireStrokeColor}
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />

                  {pulses.map((pulse) => (
                    <motion.g
                      key={pulse.id}
                      initial={{ x: 345, y: 714, scale: 0.6, opacity: 1 }}
                      animate={{
                        x: [345, 361, 361, 377, 1065, 1081, 1081, 1096],
                        y: [714, 718, 836, 852, 852, 836, 716, 712],
                        scale: pulse.authStatus
                          ? [0.85, 1.15, 1.25, 1.25, 1.25, 1.25, 1.15, 0.85]
                          : [0.65, 0.9, 1, 1, 1, 1, 0.9, 0.65],
                      }}
                      transition={{
                        duration: 1.4,
                        times: [0, 0.03, 0.16, 0.2, 0.8, 0.84, 0.97, 1],
                        ease: "linear",
                      }}
                      onAnimationComplete={() => handlePulseComplete(pulse)}
                    >
                      {pulse.authStatus ? (
                        <circle
                          cx="0"
                          cy="0"
                          r="8"
                          fill="#FFD400"
                          stroke="#111111"
                          strokeWidth="2.8"
                        />
                      ) : pulse.type === "dot" ? (
                        <circle
                          cx="0"
                          cy="0"
                          r="6.5"
                          fill="#FFD400"
                          stroke="#111111"
                          strokeWidth="2.5"
                        />
                      ) : (
                        <rect
                          x="-13"
                          y="-4.5"
                          width="26"
                          height="9"
                          rx="3"
                          fill="#2563EB"
                          stroke="#111111"
                          strokeWidth="2.5"
                        />
                      )}
                    </motion.g>
                  ))}

                  {returnPulses.map((rPulse) => (
                    <motion.g
                      key={rPulse.id}
                      initial={{ x: 1096, y: 712, scale: 0.7, opacity: 1 }}
                      animate={{
                        x: [1096, 1081, 1081, 1065, 377, 361, 361, 345],
                        y: [712, 716, 836, 852, 852, 836, 718, 714],
                        scale: [0.8, 1.05, 1.15, 1.15, 1.15, 1.05, 0.9, 0.7],
                      }}
                      transition={{
                        duration: 1.25,
                        times: [0, 0.03, 0.16, 0.2, 0.8, 0.84, 0.97, 1],
                        ease: "linear",
                      }}
                      onAnimationComplete={() => handleReturnPulseComplete(rPulse)}
                    >
                      <circle
                        cx="0"
                        cy="0"
                        r="8"
                        fill={
                          rPulse.status === "verified" ? "#22C55E" : "#EF4444"
                        }
                        stroke="#111111"
                        strokeWidth="2.5"
                      />
                    </motion.g>
                  ))}
                </svg>

                <div className="utl-student-container">
                  <img
                    src={isTapping ? ASSETS.studentClicking : ASSETS.student}
                    alt="دانشجو در حال مخابره تلگراف"
                    className="utl-character-img"
                  />
                </div>

                <div className="utl-inspector-container">
                  <img
                    src={inspectorSpriteSrc}
                    alt="بازرس در حال بررسی رمز عبور"
                    className="utl-character-img"
                  />

                  <AnimatePresence mode="popLayout">
                    {inspectorFlashChar &&
                      !autofillMode &&
                      (inspectorFlashChar.field !== "password" || showPassword) && (
                        <motion.div
                          key={inspectorFlashChar.id}
                          initial={{ scale: 0.5, opacity: 0, y: 8 }}
                          animate={{ scale: 1, opacity: 1, y: 0 }}
                          exit={{ scale: 0.7, opacity: 0, y: -6 }}
                          transition={{ duration: 0.16 }}
                          className={`utl-inspector-char-pop ${
                            inspectorFlashChar.field === "password"
                              ? "utl-inspector-char-pop--revealed"
                              : ""
                          }`}
                        >
                          {inspectorFlashChar.char === " "
                            ? "␣"
                            : inspectorFlashChar.char}
                        </motion.div>
                      )}
                  </AnimatePresence>
                </div>
              </motion.div>
            </div>
          </div>
        )}

        <main className="utl-main">
          <motion.div
            key={cardShakeKey}
            animate={
              cardShakeKey > 0
                ? { x: [0, -10, 10, -7, 7, -3, 3, 0] }
                : { x: 0 }
            }
            transition={{ duration: 0.38, ease: "easeInOut" }}
            className="utl-card-wrapper"
          >
            <div className="utl-card-logo-badge">
              {!logoFailed ? (
                <img
                  src={ASSETS.logo}
                  alt="لوگوی دانشگاه علوم و فنون مازندران"
                  className="utl-card-logo-img"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <ShieldCheck size={30} color="#111111" />
              )}
            </div>

            <svg
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="utl-corner-sparks"
            >
              <path
                d="M6 12L4 3"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M16 16L22 7"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M22 25L32 21"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>

            <AnimatePresence>
              {stamp && (
                <motion.div
                  key={stamp.id}
                  initial={{ scale: 2.3, rotate: -26, opacity: 0 }}
                  animate={{ scale: 1, rotate: -12, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                  className={`utl-stamp ${
                    stamp.status === "verified"
                      ? "utl-stamp--verified"
                      : "utl-stamp--denied"
                  }`}
                >
                  <div className="utl-stamp-inner">
                    <span className="utl-stamp-fa">
                      {stamp.status === "verified" ? "تأیید شد" : "عدم تطابق"}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="utl-card">
              <div className="utl-card-banner">
                <button
                  type="button"
                  onClick={toggleMuteAllAudio}
                  title={
                    isMuted
                      ? "روشن کردن صدای برنامه"
                      : "قطع کردن صدای برنامه"
                  }
                  aria-label="قطع و وصل صدای برنامه"
                  className="utl-sound-badge"
                >
                  {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{isMuted ? "بی‌صدا" : "صدا: روشن"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playUiButtonClick("toggle");
                    setIsNightShift((prev) => !prev);
                  }}
                  title={isNightShift ? "حالت روز" : "حالت شب"}
                  aria-label="تغییر حالت شب و روز"
                  className="utl-theme-btn"
                >
                  {isNightShift ? <Sun size={13} /> : <Moon size={13} />}
                  <span>{isNightShift ? "روز" : "شب"}</span>
                </button>

                <h1 className="utl-card-title">دانشگاه علوم و فنون مازندران</h1>
                <p className="utl-card-subtitle">ustmb • university webmail</p>
              </div>

              <div className="utl-morse-ticker" aria-live="polite">
                <span className="utl-ticker-tag">
                  <span
                    className={`utl-ticker-led ${
                      isTapping ? "utl-ticker-led--active" : ""
                    }`}
                  />
                  <span>نوار مورس</span>
                </span>

                <div dir="ltr" className="utl-ticker-stream">
                  {morseTapeInfo.mode === "revealed-password" ? (
                    <span className="utl-ticker-revealed">
                      {morseTapeInfo.text}
                    </span>
                  ) : (
                    <span>{morseTapeInfo.text}</span>
                  )}
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="utl-form">
                <div className="utl-form-heading">ورود به حساب کاربری</div>

                <div className="utl-field-group">
                  <FloatingTelegraphInput
                    inputRef={emailInputRef}
                    label="نام کاربری / ایمیل دانشگاهی"
                    value={email}
                    type="email"
                    autoComplete="username"
                    isFocused={activeField === "email"}
                    hasWarning={fieldAlert?.field === "email"}
                    icon={<User className="utl-input-icon" />}
                    onFocus={() => setActiveField("email")}
                    onBlur={() => setActiveField(null)}
                    onChange={(e) => {
                      const rawValue = e.target.value;
                      const hasPersian = containsPersianScript(rawValue);
                      const sanitizedValue = stripPersianScript(rawValue);

                      if (hasPersian) {
                        triggerFieldAlert("email", "persian");
                      } else if (sanitizedValue.trim().length > 0) {
                        clearFieldAlertFor("email");
                      }

                      const isAutofill = isAutocompleteLikeChange(
                        e,
                        email,
                        sanitizedValue
                      );
                      const typed = isActualCharacterTyped(
                        e,
                        email,
                        sanitizedValue
                      );
                      const lastChar = sanitizedValue.slice(-1);

                      setEmail(sanitizedValue);
                      if (stamp) setStamp(null);
                      if (buttonOutcome) setButtonOutcome(null);
                      if (isSubmitting) cancelPendingVerification();

                      if (isAutofill) {
                        enqueueDecoyAutofillMorse("email", sanitizedValue);
                      } else if (typed && lastChar) {
                        enqueueTypedCharacter(
                          lastChar,
                          "email",
                          Math.max(0, sanitizedValue.length - 1)
                        );
                      }
                    }}
                  />

                  <AnimatePresence>
                    {fieldAlert?.field === "email" && (
                      <motion.div
                        key="email-field-alert"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.2 }}
                        role="alert"
                      >
                        <motion.div
                          animate={emailAlertControls}
                          className={`utl-lang-alert ${
                            fieldAlert.kind === "required"
                              ? "utl-lang-alert--error"
                              : ""
                          }`}
                        >
                          <span className="utl-lang-alert-content">
                            <AlertTriangle size={14} />
                            <span>
                              {fieldAlert.kind === "required"
                                ? "لطفاً نام کاربری یا ایمیل دانشگاهی را وارد کنید"
                                : "کیبورد فارسی فعال است؛ لطفاً به انگلیسی تغییر دهید"}
                            </span>
                          </span>
                          <span className="utl-lang-keycap">
                            {fieldAlert.kind === "required" ? "!" : "فا"}
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="utl-field-group">
                  <FloatingTelegraphInput
                    inputRef={passwordInputRef}
                    label="رمز عبور"
                    value={password}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    isFocused={activeField === "password"}
                    hasWarning={fieldAlert?.field === "password"}
                    icon={<Lock className="utl-input-icon" />}
                    trailingAction={
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          playUiButtonClick("default");
                          setShowPassword((prev) => !prev);
                        }}
                        title={
                          showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                        }
                        aria-label={
                          showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                        }
                        className="utl-password-toggle"
                      >
                        {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                      </button>
                    }
                    onFocus={() => setActiveField("password")}
                    onBlur={() => setActiveField(null)}
                    onChange={(e) => {
                      const rawValue = e.target.value;
                      const hasPersian = containsPersianScript(rawValue);
                      const sanitizedValue = stripPersianScript(rawValue);

                      if (hasPersian) {
                        triggerFieldAlert("password", "persian");
                      } else if (sanitizedValue.trim().length > 0) {
                        clearFieldAlertFor("password");
                      }

                      const isAutofill = isAutocompleteLikeChange(
                        e,
                        password,
                        sanitizedValue
                      );
                      const typed = isActualCharacterTyped(
                        e,
                        password,
                        sanitizedValue
                      );
                      const lastChar = sanitizedValue.slice(-1);

                      setPassword(sanitizedValue);
                      if (stamp) setStamp(null);
                      if (buttonOutcome) setButtonOutcome(null);
                      if (isSubmitting) cancelPendingVerification();

                      if (isAutofill) {
                        enqueueDecoyAutofillMorse("password", sanitizedValue);
                      } else if (typed && lastChar) {
                        enqueueTypedCharacter(
                          lastChar,
                          "password",
                          Math.max(0, sanitizedValue.length - 1)
                        );
                      }
                    }}
                  />

                  <AnimatePresence>
                    {fieldAlert?.field === "password" && (
                      <motion.div
                        key="password-field-alert"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.2 }}
                        role="alert"
                      >
                        <motion.div
                          animate={passwordAlertControls}
                          className={`utl-lang-alert ${
                            fieldAlert.kind === "required"
                              ? "utl-lang-alert--error"
                              : ""
                          }`}
                        >
                          <span className="utl-lang-alert-content">
                            <AlertTriangle size={14} />
                            <span>
                              {fieldAlert.kind === "required"
                                ? "لطفاً رمز عبور خود را وارد کنید"
                                : "کیبورد فارسی فعال است؛ لطفاً به انگلیسی تغییر دهید"}
                            </span>
                          </span>
                          <span className="utl-lang-keycap">
                            {fieldAlert.kind === "required" ? "!" : "فا"}
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="utl-options-row">
                  <label className="utl-checkbox-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        playUiButtonClick("toggle");
                        setRememberMe(e.target.checked);
                      }}
                      className="utl-sr-checkbox"
                    />
                    <LoginStrokeCheckbox
                      checked={rememberMe}
                      color={checkboxStrokeColor}
                      size={18}
                      duration={0.45}
                    />
                    <span>مرا به خاطر بسپار</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      playUiButtonClick("default");
                      setShowResetInfo((prev) => !prev);
                    }}
                    className="utl-link-btn"
                  >
                    فراموشی رمز عبور؟
                  </button>
                </div>

                <AnimatePresence>
                  {showResetInfo && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="utl-reset-notice"
                    >
                      <span>
                        برای بازیابی رمز، با شماره‌دانشجویی به دفتر فناوری اطلاعات مراجعه کنید.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playUiButtonClick("default");
                          setShowResetInfo(false);
                        }}
                        className="utl-reset-close"
                      >
                        ×
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <GlassActionSubmitButton
                  buttonRef={submitButtonRef}
                  isSubmitting={isSubmitting}
                  outcome={buttonOutcome}
                  isNightShift={isNightShift}
                />
              </form>
            </div>
          </motion.div>
        </main>
      </motion.div>
    </div>
  );
}