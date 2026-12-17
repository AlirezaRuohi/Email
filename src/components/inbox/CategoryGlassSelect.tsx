import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown, Filter } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

export interface GlassCategoryOption {
  id: string;
  label: string;
  count: number;
}

interface CategoryGlassSelectProps {
  options: GlassCategoryOption[];
  value: string;
  onSelect: (id: string) => void;
  isMuted: boolean;
}

const PANEL_WIDTH = 236;
const PANEL_GAP = 10;

interface PanelCoords {
  top: number;
  right: number;
  neckRight: number;
  originX: number;
}

export const CategoryGlassSelect: React.FC<CategoryGlassSelectProps> = ({
  options,
  value,
  onSelect,
  isMuted,
}) => {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<PanelCoords | null>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const measure = useCallback((): PanelCoords | null => {
    const rect = buttonRef.current?.getBoundingClientRect();
    if (!rect) return null;
    const clampedRight = Math.min(
      Math.max(8, window.innerWidth - rect.right),
      window.innerWidth - PANEL_WIDTH - 8,
    );
    const panelLeft = window.innerWidth - clampedRight - PANEL_WIDTH;
    const originX = Math.min(
      PANEL_WIDTH - 10,
      Math.max(10, rect.left + rect.width / 2 - panelLeft),
    );
    return {
      top: rect.bottom + PANEL_GAP,
      right: clampedRight,
      neckRight: window.innerWidth - (rect.left + rect.width / 2) - 6,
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
        <Filter size={13} strokeWidth={2.6} />
        <span className="m01-glass-select-label">{active?.label ?? "دسته‌بندی"}</span>
        <span className="m01-glass-select-count">
          {active ? `(${active.count.toLocaleString("fa-IR")})` : ""}
        </span>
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
            <motion.span
              key="glass-select-neck"
              className="m01-glass-select-neck"
              style={{ top: coords.top - PANEL_GAP, right: coords.neckRight }}
              initial={{ scaleY: 0, opacity: 0 }}
              animate={{
                scaleY: 1,
                opacity: 1,
                transition: { type: "spring", stiffness: 520, damping: 24 },
              }}
              exit={{
                scaleY: 0,
                opacity: 0,
                transition: { duration: 0.16, ease: "easeIn" },
              }}
              aria-hidden="true"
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
                    onClick={() => {
                      if (option.id !== value) {
                        playActivitySound("tab-switch", isMuted);
                        onSelect(option.id);
                      }
                      closePanel();
                    }}
                  >
                    <span className="m01-glass-select-item-label">{option.label}</span>
                    <span className="m01-glass-select-item-side">
                      <span className="m01-glass-select-item-count">
                        {option.count.toLocaleString("fa-IR")}
                      </span>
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
