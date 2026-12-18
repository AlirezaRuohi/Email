/**
 * Overlay scrollbar controller.
 *
 * Native browser scrollbars ignore page CSS `cursor` rules, which breaks the
 * app-wide custom cursor. When a fine pointer is available we hide the native
 * scrollbars and paint our own overlay thumbs (same yellow/ink design) that
 * obey the custom cursor, support dragging and respect RTL.
 */

const THUMB_MIN = 26;
const IDLE_HIDE_DELAY = 900;

/**
 * Only the app's primary scroll containers get overlay thumbs. Popup and
 * modal surfaces (glass selects, compose window, story viewer, templates,
 * dialogs) are deliberately excluded so thumbs never float above them.
 */
const ALLOWED_SELECTORS = [
  ".m01-nav-list",
  ".m01-cards-stack",
  ".m01-letter-grid-box",
  ".m01-attachments-list--scrollable",
  ".m01-notif-list",
  ".m01-gsearch-results",
  ".m01-contacts-row",
].join(", ");

const isAllowedHost = (el: HTMLElement) => el.matches(ALLOWED_SELECTORS);

interface TrackedEntry {
  vThumb: HTMLDivElement | null;
  hThumb: HTMLDivElement | null;
  idleTimer: number | null;
}

const tracked = new Map<HTMLElement, TrackedEntry>();
let rafHandle: number | null = null;
let scanTimer: number | null = null;
let mutationObserver: MutationObserver | null = null;
let resizeObserver: ResizeObserver | null = null;
let windowScrollHandler: (() => void) | null = null;
let active = false;

const isFinePointer = () =>
  typeof window !== "undefined" &&
  typeof window.matchMedia === "function" &&
  window.matchMedia("(hover: hover) and (pointer: fine)").matches;

const isScrollable = (el: HTMLElement) => {
  if (el === document.documentElement || el === document.body) {
    return { canY: false, canX: false };
  }
  if (el.hasAttribute("data-no-osb")) {
    return { canY: false, canX: false };
  }
  const style = window.getComputedStyle(el);
  if (style.visibility === "hidden" || style.display === "none") {
    return { canY: false, canX: false };
  }
  const scrollable = (value: string) => /(auto|scroll|overlay)/.test(value);
  return {
    canY: scrollable(style.overflowY) && el.scrollHeight - el.clientHeight > 2,
    canX: scrollable(style.overflowX) && el.scrollWidth - el.clientWidth > 2,
  };
};

const createThumb = (axis: "v" | "h") => {
  const thumb = document.createElement("div");
  thumb.className = `m01-osb-thumb m01-osb-thumb--${axis}`;
  thumb.setAttribute("aria-hidden", "true");
  document.body.appendChild(thumb);
  return thumb;
};

const removeIdleTimer = (entry: TrackedEntry) => {
  if (entry.idleTimer !== null) {
    window.clearTimeout(entry.idleTimer);
    entry.idleTimer = null;
  }
};

const removeEntry = (el: HTMLElement) => {
  const entry = tracked.get(el);
  if (!entry) return;
  removeIdleTimer(entry);
  entry.vThumb?.remove();
  entry.hThumb?.remove();
  tracked.delete(el);
};

const markActivity = (el: HTMLElement) => {
  const entry = tracked.get(el);
  if (!entry) return;
  entry.vThumb?.classList.add("is-active");
  entry.hThumb?.classList.add("is-active");
  removeIdleTimer(entry);
  entry.idleTimer = window.setTimeout(() => {
    entry.vThumb?.classList.remove("is-active");
    entry.hThumb?.classList.remove("is-active");
    entry.idleTimer = null;
  }, IDLE_HIDE_DELAY);
};

const isCoveringOverlay = (probe: Element) => {
  let node: Element | null = probe;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement) {
      const cls = typeof node.className === "string" ? node.className : "";
      if (cls.includes("backdrop")) return true;
      // Any fixed popup surface (glass select panel, notif popover, toast,
      // compose/logout/story backdrops) floats above scroll containers, so a
      // thumb positioned beneath it must be hidden.
      if (window.getComputedStyle(node).position === "fixed") return true;
    }
    node = node.parentElement;
  }
  return false;
};

const isThumbCovered = (el: HTMLElement, thumb: HTMLDivElement) => {
  const rect = thumb.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return true;
  const previousVisibility = thumb.style.visibility;
  thumb.style.visibility = "hidden";
  const probe = document.elementFromPoint(
    rect.left + rect.width / 2,
    rect.top + rect.height / 2,
  );
  thumb.style.visibility = previousVisibility;
  if (!probe) return true;
  if (probe instanceof HTMLElement && probe.classList.contains("m01-osb-thumb")) {
    return false;
  }
  if (el.contains(probe)) return false;
  return isCoveringOverlay(probe);
};

const positionThumbs = (el: HTMLElement) => {
  const entry = tracked.get(el);
  if (!entry) return;

  if (!el.isConnected) {
    removeEntry(el);
    return;
  }

  const { canY, canX } = isScrollable(el);
  if (!canY && !canX) {
    removeEntry(el);
    return;
  }

  if (!canY && entry.vThumb) {
    entry.vThumb.remove();
    entry.vThumb = null;
  }
  if (!canX && entry.hThumb) {
    entry.hThumb.remove();
    entry.hThumb = null;
  }

  const rect = el.getBoundingClientRect();
  const appRtl = window.getComputedStyle(document.documentElement).direction === "rtl";
  const rtl = window.getComputedStyle(el).direction === "rtl";

  if (canY) {
    if (!entry.vThumb) {
      entry.vThumb = createThumb("v");
      attachThumbDrag(el, entry.vThumb, "v");
    }
    const trackLength = rect.height - 8;
    const thumbLength = Math.max(
      THUMB_MIN,
      Math.min(trackLength, trackLength * (el.clientHeight / el.scrollHeight)),
    );
    const maxScroll = el.scrollHeight - el.clientHeight;
    const progress = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
    const top = rect.top + 4 + progress * (trackLength - thumbLength);
    const left = appRtl ? rect.left - 3 : rect.right + 1;
    const thumb = entry.vThumb;
    thumb.style.top = `${top}px`;
    thumb.style.left = `${left}px`;
    thumb.style.height = `${thumbLength}px`;
    thumb.style.width = "8px";
    thumb.classList.toggle("is-covered", isThumbCovered(el, thumb));
  }

  if (canX) {
    if (!entry.hThumb) {
      entry.hThumb = createThumb("h");
      attachThumbDrag(el, entry.hThumb, "h");
    }
    const trackLength = rect.width - 8;
    const thumbLength = Math.max(
      THUMB_MIN,
      Math.min(trackLength, trackLength * (el.clientWidth / el.scrollWidth)),
    );
    const maxScroll = el.scrollWidth - el.clientWidth;
    let progress = 0;
    if (maxScroll > 0) {
      progress = rtl
        ? -el.scrollLeft / maxScroll
        : el.scrollLeft / maxScroll;
      progress = Math.min(1, Math.max(0, progress));
    }
    const left = rtl
      ? rect.right - 4 - thumbLength - progress * (trackLength - thumbLength)
      : rect.left + 4 + progress * (trackLength - thumbLength);
    const thumb = entry.hThumb;
    thumb.style.left = `${left}px`;
    thumb.style.top = `${rect.bottom + 1}px`;
    thumb.style.width = `${thumbLength}px`;
    thumb.style.height = "8px";
    thumb.classList.toggle("is-covered", isThumbCovered(el, thumb));
  }
};

const schedulePositionUpdate = (el: HTMLElement) => {
  if (rafHandle !== null) return;
  rafHandle = window.requestAnimationFrame(() => {
    rafHandle = null;
    if (!active) return;
    positionThumbs(el);
  });
};

const attachThumbDrag = (
  el: HTMLElement,
  thumb: HTMLDivElement,
  axis: "v" | "h",
) => {
  thumb.addEventListener("pointerdown", (event) => {
    event.preventDefault();
    event.stopPropagation();
    thumb.setPointerCapture(event.pointerId);
    thumb.classList.add("is-dragging", "is-active");

    const startPointer = axis === "v" ? event.clientY : event.clientX;
    const startScroll = axis === "v" ? el.scrollTop : el.scrollLeft;
    const rect = el.getBoundingClientRect();
    const maxScroll =
      axis === "v"
        ? el.scrollHeight - el.clientHeight
        : el.scrollWidth - el.clientWidth;
    if (maxScroll <= 0) return;
    const thumbRect = thumb.getBoundingClientRect();
    const thumbLength = axis === "v" ? thumbRect.height : thumbRect.width;
    const trackLength = (axis === "v" ? rect.height : rect.width) - 8 - thumbLength;

    const onMove = (moveEvent: PointerEvent) => {
      const delta =
        (axis === "v" ? moveEvent.clientY : moveEvent.clientX) - startPointer;
      const progress = trackLength > 0 ? delta / trackLength : 0;
      const scrollDelta = progress * maxScroll;
      if (axis === "v") {
        el.scrollTop = startScroll + scrollDelta;
      } else {
        const rtl = window.getComputedStyle(el).direction === "rtl";
        el.scrollLeft = startScroll + (rtl ? -scrollDelta : scrollDelta);
      }
    };
    const onUp = () => {
      thumb.classList.remove("is-dragging");
      thumb.removeEventListener("pointermove", onMove);
      thumb.removeEventListener("pointerup", onUp);
      thumb.removeEventListener("pointercancel", onUp);
    };
    thumb.addEventListener("pointermove", onMove);
    thumb.addEventListener("pointerup", onUp);
    thumb.addEventListener("pointercancel", onUp);
  });
};

const track = (el: HTMLElement) => {
  if (tracked.has(el)) return;
  tracked.set(el, { vThumb: null, hThumb: null, idleTimer: null });
  resizeObserver?.observe(el);
  positionThumbs(el);
};

const scan = () => {
  if (!active) return;
  tracked.forEach((_, el) => {
    if (!el.isConnected || !isAllowedHost(el)) removeEntry(el);
  });
  document.body.querySelectorAll<HTMLElement>(ALLOWED_SELECTORS).forEach((el) => {
    const { canY, canX } = isScrollable(el);
    if (canY || canX) {
      if (!tracked.has(el)) track(el);
      else positionThumbs(el);
    } else if (tracked.has(el)) {
      removeEntry(el);
    }
  });
};

const refreshCoverage = () => {
  if (!active) return;
  tracked.forEach((entry, el) => {
    if (entry.vThumb) {
      entry.vThumb.classList.toggle("is-covered", isThumbCovered(el, entry.vThumb));
    }
    if (entry.hThumb) {
      entry.hThumb.classList.toggle("is-covered", isThumbCovered(el, entry.hThumb));
    }
  });
};

const scheduleScan = () => {
  if (scanTimer !== null) return;
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    scan();
  }, 150);
};

export const mountOverlayScrollbars = (): (() => void) => {
  if (!isFinePointer() || active) return () => {};
  active = true;
  document.documentElement.classList.add("m01-overlay-scroll");

  const onScroll = (event: Event) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (!tracked.has(target)) {
      if (!isAllowedHost(target)) return;
      const { canY, canX } = isScrollable(target);
      if (canY || canX) track(target);
      else return;
    }
    markActivity(target);
    schedulePositionUpdate(target);
  };
  document.addEventListener("scroll", onScroll, { capture: true, passive: true });

  windowScrollHandler = () => {
    tracked.forEach((_, el) => positionThumbs(el));
  };
  window.addEventListener("scroll", windowScrollHandler, { passive: true });
  window.addEventListener("resize", scheduleScan);

  resizeObserver = new ResizeObserver(() => scheduleScan());
  resizeObserver.observe(document.body);

  mutationObserver = new MutationObserver(() => {
    refreshCoverage();
    scheduleScan();
  });
  mutationObserver.observe(document.body, { childList: true, subtree: true });

  scan();

  return () => {
    active = false;
    document.removeEventListener("scroll", onScroll, { capture: true });
    if (windowScrollHandler) {
      window.removeEventListener("scroll", windowScrollHandler);
      windowScrollHandler = null;
    }
    window.removeEventListener("resize", scheduleScan);
    mutationObserver?.disconnect();
    mutationObserver = null;
    resizeObserver?.disconnect();
    resizeObserver = null;
    if (scanTimer !== null) window.clearTimeout(scanTimer);
    if (rafHandle !== null) window.cancelAnimationFrame(rafHandle);
    Array.from(tracked.keys()).forEach(removeEntry);
    document.documentElement.classList.remove("m01-overlay-scroll");
  };
};
