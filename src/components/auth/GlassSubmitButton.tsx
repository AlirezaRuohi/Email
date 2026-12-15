import React, { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ArrowLeft, X } from "lucide-react";

interface GlassSubmitButtonProps {
  buttonRef: React.RefObject<HTMLButtonElement | null>;
  isSubmitting: boolean;
  outcome: "verified" | "denied" | null;
  isNightShift: boolean;
}

export const GlassSubmitButton: React.FC<GlassSubmitButtonProps> = ({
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
      disabled={isSubmitting || outcome === "verified"}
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
      transition={{ type: "spring", stiffness: 420, damping: 22 }}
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
        cursor:
          isSubmitting ? "wait" : outcome === "verified" ? "default" : "pointer",
        opacity: isSubmitting ? 0.88 : outcome === "verified" ? 0.96 : 1,
        filter: isSubmitting ? "saturate(0.82)" : "none",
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