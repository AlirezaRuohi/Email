import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Filter } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

export interface GlassCategoryOption {
  id: string;
  label: string;
  count?: number;
}

interface CategoryGlassSelectProps {
  options: GlassCategoryOption[];
  value: string;
  onSelect: (id: string) => void;
  onReverseSelect?: (id: string) => void;
  isMuted: boolean;
  icon?: React.ReactNode;
}

const PANEL_WIDTH = 236;
const PANEL_GAP = 10;
const PANEL_MARGIN = 14;

interface PanelCoords {
  top: number;
  right: number;
  originX: number;
}

export const CategoryGlassSelect: React.FC<CategoryGlassSelectProps> = ({
  options,
  value,
  onSelect,
  onReverseSelect,
  isMuted,
  icon,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const clickTimerRef = useRef<number | null>(null);
  const pendingClickIdRef = useRef<string | null>(null);

  useEffect(
    () => () => {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
      }
    },
    [],
  );

  const measure = useCallback((): PanelCoords | null => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const clampedRight = Math.min(
      Math.max(PANEL_MARGIN, window.innerWidth - rect.right),
      window.innerWidth - PANEL_WIDTH - PANEL_MARGIN,
    );
    const panelLeft = window.innerWidth - clampedRight - PANEL_WIDTH;
    const originX = Math.min(
      PANEL_WIDTH - 10,
      Math.max(10, rect.left + rect.width / 2 - panelLeft),
    );
    return {
      top: rect.bottom + PANEL_GAP,
      right: clampedRight,
      originX,
    };
  }, []);

  const openPanel = useCallback(() => {
    setCoords(measure());
    playActivitySound("section-open", isMuted);
    setOpen(true);
  }, [measure, isMuted]);

  const closePanel = useCallback(() => {
    playActivitySound("section-close", isMuted);
    setOpen(false);
  }, [isMuted]);

  useEffect(() => {
    if (!open) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closePanel();
    };
    window.addEventListener("keydown", handleKey);
    window.addEventListener("resize", closePanel);
    window.addEventListener("scroll", closePanel, true);
    return () => {
      window.removeEventListener("keydown", handleKey);
      window.removeEventListener("resize", closePanel);
      window.removeEventListener("scroll", closePanel, true);
    };
  }, [open, closePanel, measure]);

  const active = options.find((option) => option.id === value) ?? options[0];

  const handleOptionActivate = (option: GlassCategoryOption) => {
    if (!onReverseSelect) {
      if (option.id !== value) {
        playActivitySound("tab-switch", isMuted);
        onSelect(option.id);
      }
      closePanel();
      return;
    }
    if (pendingClickIdRef.current === option.id) {
      if (clickTimerRef.current !== null) {
        window.clearTimeout(clickTimerRef.current);
        clickTimerRef.current = null;
      }
      pendingClickIdRef.current = null;
      playActivitySound("tab-switch", isMuted);
      onReverseSelect(option.id);
      closePanel();
      return;
    }
    pendingClickIdRef.current = option.id;
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      if (pendingClickIdRef.current !== option.id) return;
      pendingClickIdRef.current = null;
      if (option.id !== value) {
        playActivitySound("tab-switch", isMuted);
        onSelect(option.id);
      }
      closePanel();
    }, 240);
  };

  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className={`m01-glass-select-btn ${open ? "is-open" : ""}`}
        onClick={() => (open ? closePanel() : openPanel())}
        aria-haspopup="listbox"
        aria-expanded={open}
      >
        {icon ?? <Filter size={13} strokeWidth={2.6} />}
        <span className="m01-glass-select-label">{active?.label ?? "دسته‌بندی"}</span>
        {active?.count !== undefined && (
          <span className="m01-glass-select-count">
            ({active.count.toLocaleString("fa-IR")})
          </span>
        )}
        <motion.span
          className="m01-glass-select-chevron"
          animate={{ rotate: open ? 180 : 0 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
        >
          <ChevronDown size={13} strokeWidth={2.6} />
        </motion.span>
      </button>

      <AnimatePresence>
        {open && coords && (
          <>
            <motion.div
              key="glass-select-backdrop"
              className="m01-glass-select-backdrop"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.15 }}
              onClick={closePanel}
            />
            <motion.ul
              key="glass-select-panel"
              className="m01-glass-select-panel"
              role="listbox"
              aria-label="دسته‌بندی مکاتبات"
              style={{
                top: coords.top,
                right: coords.right,
                transformOrigin: `${coords.originX}px 0px`,
              }}
              initial={{ opacity: 0, scale: 0.45, y: -8 }}
              animate={{
                opacity: 1,
                scale: 1,
                y: 0,
                transition: { type: "spring", stiffness: 460, damping: 25, mass: 0.9 },
              }}
              exit={{
                opacity: 0,
                scale: 0.45,
                y: -6,
                transition: { duration: 0.18, ease: "easeIn" },
              }}
            >
              {options.map((option, index) => (
                <motion.li
                  key={option.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{
                    opacity: 1,
                    y: 0,
                    transition: {
                      delay: 0.08 + index * 0.05,
                      duration: 0.22,
                      ease: "easeOut",
                    },
                  }}
                  exit={{ opacity: 0, transition: { duration: 0.08 } }}
                >
                  <button
                    type="button"
                    role="option"
                    aria-selected={option.id === value}
                    className={`m01-glass-select-item ${
                      option.id === value ? "is-active" : ""
                    }`}
                    onClick={() => handleOptionActivate(option)}
                  >
                    <span className="m01-glass-select-item-label">{option.label}</span>
                    <span className="m01-glass-select-item-side">
                      {option.count !== undefined && (
                        <span className="m01-glass-select-item-count">
                          {option.count.toLocaleString("fa-IR")}
                        </span>
                      )}
                      {option.id === value && (
                        <Check size={14} strokeWidth={3} />
                      )}
                    </span>
                  </button>
                </motion.li>
              ))}
            </motion.ul>
          </>
        )}
      </AnimatePresence>
    </>
  );
};
