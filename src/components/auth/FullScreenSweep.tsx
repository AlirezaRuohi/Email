import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import type { PageSweepState } from "../../types/telegraph";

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

export const FullScreenSweep: React.FC<{ sweep: PageSweepState | null }> = ({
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