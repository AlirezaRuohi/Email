import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useMotionValue, useReducedMotion, useSpring } from "framer-motion";
import { LogOut } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

interface LogoutDialogProps {
  open: boolean;
  userName: string;
  userInitials: string;
  isMuted?: boolean;
  isNight?: boolean;
  /** Viewport center of the trigger button; the dialog grows out of this exact spot. */
  origin?: { x: number; y: number } | null;
  onCancel: () => void;
  onConfirm: () => void;
}

export const LogoutDialog: React.FC<LogoutDialogProps> = ({
  open,
  userName,
  userInitials,
  isMuted = false,
  isNight = false,
  origin,
  onCancel,
  onConfirm,
}) => {
  const panelRef = useRef<HTMLDivElement>(null);
  const cancelRef = useRef<HTMLButtonElement>(null);
  const [originPoint, setOriginPoint] = useState<{ x: number; y: number } | null>(null);
  const reduceMotion = useReducedMotion();

  const magnetX = useMotionValue(0);
  const magnetY = useMotionValue(0);
  const magnetSpringX = useSpring(magnetX, { stiffness: 320, damping: 17, mass: 0.55 });
  const magnetSpringY = useSpring(magnetY, { stiffness: 320, damping: 17, mass: 0.55 });

  const handleMagnetMove = (event: React.PointerEvent<HTMLDivElement>) => {
    if (reduceMotion || !window.matchMedia("(hover: hover)").matches) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const pullX = (event.clientX - (rect.left + rect.width / 2)) * 0.32;
    const pullY = (event.clientY - (rect.top + rect.height / 2)) * 0.32;
    magnetX.set(Math.max(-13, Math.min(13, pullX)));
    magnetY.set(Math.max(-9, Math.min(9, pullY)));
  };

  const resetMagnet = () => {
    magnetX.set(0);
    magnetY.set(0);
  };

  useLayoutEffect(() => {
    if (!open) return;
    const panel = panelRef.current;
    if (!panel || !origin || reduceMotion) return;
    setOriginPoint({
      x: origin.x - panel.offsetLeft,
      y: origin.y - panel.offsetTop,
    });
  }, [open, origin, reduceMotion]);

  useEffect(() => {
    if (!open) return;
    cancelRef.current?.focus({ preventScroll: true });

    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      playActivitySound("section-close", isMuted);
      onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [open, isMuted, onCancel]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <motion.div
          className={`m01-logout-backdrop ${isNight ? "utl-night" : ""}`}
          dir="rtl"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reduceMotion ? 0 : 0.2, ease: "easeOut" }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              playActivitySound("section-close", isMuted);
              onCancel();
            }
          }}
        >
          <motion.div
            ref={panelRef}
            role="alertdialog"
            aria-modal="true"
            aria-label="خروج از سامانه"
            className="m01-logout-dialog"
            style={
              originPoint
                ? { transformOrigin: `${originPoint.x}px ${originPoint.y}px` }
                : { transformOrigin: "center center" }
            }
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.45, y: 18 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.5, y: 10 }}
            transition={{ duration: 0.32, ease: [0.34, 1.45, 0.64, 1] }}
          >
            <motion.span
              className="m01-logout-dialog-icon"
              aria-hidden="true"
              initial={reduceMotion ? false : { scale: 0.4, rotate: -14 }}
              animate={reduceMotion ? {} : { scale: 1, rotate: 0 }}
              transition={{ duration: 0.36, ease: [0.34, 1.56, 0.64, 1], delay: 0.08 }}
            >
              <LogOut size={26} strokeWidth={2.2} />
            </motion.span>

            <motion.div
              initial={reduceMotion ? false : { opacity: 0, y: 10 }}
              animate={reduceMotion ? {} : { opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.12 }}
              className="m01-logout-dialog-body"
            >
              <strong>خروج از سامانه</strong>
              <p>
                برای خروج از حساب <b>{userName}</b> مطمئن هستید؟
                <br />
                پیش‌نویس‌های ذخیره‌نشده روی سامانه باقی می‌مانند.
              </p>
            </motion.div>

            <motion.div
              className="m01-logout-dialog-actions"
              initial={reduceMotion ? false : { opacity: 0, y: 12 }}
              animate={reduceMotion ? {} : { opacity: 1, y: 0 }}
              transition={{ duration: 0.24, delay: 0.18 }}
            >
              <motion.div
                className="m01-magnetic"
                onPointerMove={handleMagnetMove}
                onPointerLeave={resetMagnet}
              >
                <motion.div
                  className="m01-magnetic-inner"
                  style={{ x: magnetSpringX, y: magnetSpringY }}
                >
                  <button
                    ref={cancelRef}
                    type="button"
                    className="m01-logout-dialog-cancel"
                    onClick={() => {
                      playActivitySound("section-close", isMuted);
                      onCancel();
                    }}
                  >
                    انصراف
                  </button>
                </motion.div>
              </motion.div>
              <button
                type="button"
                className="m01-logout-dialog-confirm"
                onClick={() => {
                  playActivitySound("logout-confirm", isMuted);
                  onConfirm();
                }}
              >
                <LogOut size={15} strokeWidth={2.2} />
                <span>خروج می‌کنم</span>
              </button>
            </motion.div>

            <span className="m01-logout-dialog-user" aria-hidden="true">
              {userInitials}
            </span>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
};
