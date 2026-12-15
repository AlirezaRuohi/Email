import React, { useState, useEffect, useMemo } from "react";
import { motion, AnimatePresence, MotionValue } from "framer-motion";
import type {
  BirdInstance,
  MorsePulse,
  PerchSlotId,
  ReceivedCharFlash,
  ReturnPulse,
} from "../../types/telegraph";

export const PERCH_SLOTS: Record<
  PerchSlotId,
  { side: "left" | "right"; x: number; y: number }
> = {
  "left-a": { side: "left", x: 325, y: 286 },
  "left-b": { side: "left", x: 392, y: 281 },
  "right-a": { side: "right", x: 1052, y: 281 },
  "right-b": { side: "right", x: 1118, y: 286 },
};

export const ALL_PERCH_SLOTS: PerchSlotId[] = [
  "left-a",
  "left-b",
  "right-a",
  "right-b",
];

const STAGE_ASSETS = {
  student: "/images/telegraph/student.png",
  studentClicking: "/images/telegraph/student-clicking.png",
  pole: "/images/telegraph/pole.png",
  birdPerched: "/images/telegraph/bird-perched.png",
  birdLooking: "/images/telegraph/bird-looking.png",
  birdFlying: "/images/telegraph/bird-flying.png",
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
    if (isFlying) return STAGE_ASSETS.birdFlying;
    if (isLookingAround) return STAGE_ASSETS.birdLooking;
    return STAGE_ASSETS.birdPerched;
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
      animate={{ x: xKeyframes, y: yKeyframes }}
      transition={{ duration: totalDuration, times: timeKeyframes, ease: "easeInOut" }}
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

interface TelegraphStageProps {
  wireStrokeColor: string;
  farLayerX: MotionValue<number>;
  farLayerY: MotionValue<number>;
  nearLayerX: MotionValue<number>;
  nearLayerY: MotionValue<number>;
  birds: BirdInstance[];
  onBirdComplete: (id: number, releasedSlot: PerchSlotId | null) => void;
  pulses: MorsePulse[];
  onPulseComplete: (pulse: MorsePulse) => void;
  returnPulses: ReturnPulse[];
  onReturnPulseComplete: (rPulse: ReturnPulse) => void;
  isTapping: boolean;
  inspectorSpriteSrc: string;
  inspectorFlashChar: ReceivedCharFlash | null;
  autofillMode: boolean;
  showPassword: boolean;
}

export const TelegraphStage: React.FC<TelegraphStageProps> = ({
  wireStrokeColor,
  farLayerX,
  farLayerY,
  nearLayerX,
  nearLayerY,
  birds,
  onBirdComplete,
  pulses,
  onPulseComplete,
  returnPulses,
  onReturnPulseComplete,
  isTapping,
  inspectorSpriteSrc,
  inspectorFlashChar,
  autofillMode,
  showPassword,
}) => {
  return (
    <div className="utl-stage-wrapper">
      <div className="utl-stage">
        <motion.div style={{ x: farLayerX, y: farLayerY }} className="utl-layer">
          <img
            src={STAGE_ASSETS.pole}
            alt="تیر تلگراف چپ"
            className="utl-pole-left"
          />
          <img
            src={STAGE_ASSETS.pole}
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
              onComplete={onBirdComplete}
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
                  scale: pulse.authStatus || pulse.isAuthRequest
                    ? [0.85, 1.15, 1.25, 1.25, 1.25, 1.25, 1.15, 0.85]
                    : [0.65, 0.9, 1, 1, 1, 1, 0.9, 0.65],
                }}
                transition={{
                  duration: 1.4,
                  times: [0, 0.03, 0.16, 0.2, 0.8, 0.84, 0.97, 1],
                  ease: "linear",
                }}
                onAnimationComplete={() => onPulseComplete(pulse)}
              >
                {pulse.authStatus || pulse.isAuthRequest ? (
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
                onAnimationComplete={() => onReturnPulseComplete(rPulse)}
              >
                <circle
                  cx="0"
                  cy="0"
                  r="8"
                  fill={rPulse.status === "verified" ? "#22C55E" : "#EF4444"}
                  stroke="#111111"
                  strokeWidth="2.5"
                />
              </motion.g>
            ))}
          </svg>

          <div className="utl-student-container">
            <img
              src={isTapping ? STAGE_ASSETS.studentClicking : STAGE_ASSETS.student}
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
  );
};