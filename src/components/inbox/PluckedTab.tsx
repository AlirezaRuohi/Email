import React, { useEffect, useRef } from "react";

const MS_PER_PX = 13;
const MIN_MS = 400;
const MAX_MS = 1200;
const TOUCH_GRACE_MS = 50;
const REST_D = "M0 6 Q50 16 100 6";
const FLAT_D = "M0 6 Q50 6 100 6";

let touchedAt = -Infinity;

interface PluckedTabProps {
  label: string;
  isActive: boolean;
  onSelect: () => void;
}

export const PluckedTab: React.FC<PluckedTabProps> = ({
  label,
  isActive,
  onSelect,
}) => {
  const buttonRef = useRef<HTMLButtonElement>(null);
  const stringRef = useRef<SVGSVGElement>(null);
  const pathRef = useRef<SVGPathElement>(null);

  useEffect(() => {
    const button = buttonRef.current;
    const string = stringRef.current;
    const path = pathRef.current;
    if (!button || !string || !path) return;

    const controller = new AbortController();
    const { signal } = controller;
    let armed = false;
    let keyboardFocus = false;
    let quiet: ReturnType<typeof setTimeout> | undefined;
    let last: { x: number; y: number } | undefined;

    const resize = new ResizeObserver(() => {
      const width = string.getBoundingClientRect().width;
      const ms = Math.min(Math.max(width * MS_PER_PX, MIN_MS), MAX_MS);
      button.style.setProperty("--pluck-duration", `${Math.round(ms)}ms`);
    });
    resize.observe(button);

    const pluck = (clientX: number) => {
      const box = string.getBoundingClientRect();
      if (box.width === 0) return;
      const x = Math.min(Math.max(((clientX - box.left) / box.width) * 100, 15), 85);
      const bend = Math.min(Math.max(box.width / 18, 2), 5);
      button.removeAttribute("data-plucked");
      button.removeAttribute("data-ringing");
      string.style.transition = path.style.transition = "none";
      button.style.setProperty("--pluck-x", `${x}%`);
      path.setAttribute("d", `M0 6 Q${x.toFixed(1)} ${(6 + bend * 2).toFixed(1)} 100 6`);
      void getComputedStyle(string).clipPath;
      void getComputedStyle(path).transform;
      string.style.transition = path.style.transition = "";
      button.setAttribute("data-plucked", "");
      button.setAttribute("data-ringing", "");
    };

    const settle = () => {
      if (button.hasAttribute("data-plucked") || string.getAnimations().length) return;
      button.removeAttribute("data-ringing");
      if (isActive && path.getAttribute("d") !== FLAT_D) {
        path.style.transition = "none";
        path.setAttribute("d", FLAT_D);
        void getComputedStyle(path).transform;
        path.style.transition = "";
      }
    };

    const release = () => {
      button.removeAttribute("data-plucked");
      settle();
    };

    for (const type of ["transitionend", "transitioncancel"] as const) {
      string.addEventListener(
        type,
        (event) => {
          if (event.target === string) settle();
        },
        { signal },
      );
    }

    const touchedRecently = () => performance.now() - touchedAt < TOUCH_GRACE_MS;
    const moved = (event: PointerEvent) =>
      event.movementX !== 0 ||
      event.movementY !== 0 ||
      !last ||
      last.x !== event.clientX ||
      last.y !== event.clientY;
    const remember = (event: PointerEvent) => {
      last = { x: event.clientX, y: event.clientY };
    };
    document.addEventListener("pointermove", remember, { signal, passive: true });
    document.addEventListener("pointerdown", remember, { signal, passive: true });

    button.addEventListener(
      "pointerenter",
      (event) => {
        if (event.pointerType === "mouse" && !touchedRecently()) armed = true;
      },
      { signal },
    );
    button.addEventListener(
      "pointermove",
      (event) => {
        if (!armed || event.pointerType !== "mouse" || touchedRecently() || !moved(event)) return;
        armed = false;
        pluck(event.clientX);
      },
      { signal },
    );
    button.addEventListener(
      "pointerleave",
      (event) => {
        if (event.pointerType !== "mouse") return;
        armed = false;
        release();
      },
      { signal },
    );
    button.addEventListener(
      "pointerdown",
      (event) => {
        if (event.pointerType === "mouse") return;
        pluck(event.clientX);
        clearTimeout(quiet);
        const ms = parseFloat(button.style.getPropertyValue("--pluck-duration")) || MAX_MS;
        quiet = setTimeout(release, ms + 400);
      },
      { signal },
    );
    button.addEventListener(
      "pointerup",
      (event) => {
        if (event.pointerType !== "mouse") touchedAt = performance.now();
      },
      { signal },
    );
    button.addEventListener(
      "pointercancel",
      (event) => {
        if (event.pointerType === "mouse") return;
        touchedAt = performance.now();
        clearTimeout(quiet);
        release();
      },
      { signal },
    );
    button.addEventListener(
      "focus",
      () => {
        keyboardFocus = button.matches(":focus-visible");
      },
      { signal },
    );
    button.addEventListener(
      "blur",
      () => {
        const fromKeyboard = keyboardFocus;
        keyboardFocus = false;
        if (!fromKeyboard || button.hasAttribute("data-plucked")) return;
        string.style.transition = path.style.transition = "none";
        settle();
        void getComputedStyle(string).clipPath;
        void getComputedStyle(path).transform;
        string.style.transition = path.style.transition = "";
      },
      { signal },
    );

    signal.addEventListener("abort", () => {
      resize.disconnect();
      clearTimeout(quiet);
    });

    return () => controller.abort();
  }, [isActive]);

  return (
    <button
      ref={buttonRef}
      type="button"
      onClick={onSelect}
      aria-current={isActive ? "page" : undefined}
      className={`m01-tab-btn m01-pluck-tab ${isActive ? "m01-tab-btn--active" : ""}`}
    >
      <span className="m01-pluck-label">{label}</span>
      <svg
        ref={stringRef}
        viewBox="0 0 100 12"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="m01-pluck-string"
      >
        <path ref={pathRef} d={isActive ? FLAT_D : REST_D} className="m01-pluck-path" />
      </svg>
    </button>
  );
};
