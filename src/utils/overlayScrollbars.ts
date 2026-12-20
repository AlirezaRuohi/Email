/**
 * Overlay scrollbar controller.
 *
 * Native browser scrollbars ignore page CSS `cursor` rules, which breaks the
 * app-wide custom cursor. When a fine pointer is available we hide the native
 * scrollbars and paint our own overlay thumbs (same yellow/ink design) that
 * obey the custom cursor, support dragging and respect RTL.
 *
 * Every allowed scroll container owns an independent scrollbar skin
 * (`OSB_SKINS`), so tweaking the spacing of one pane never moves another
 * pane's thumb.
 */

const THUMB_MIN = 26;
const IDLE_HIDE_DELAY = 900;

/**
 * Per-container scrollbar skins. Each pane defines its own thumb thickness
 * and its own inset (distance to the container's border / content), fully
 * independent from the other panes.
 *
 * - `inset`: gap between the thumb and the container's inner edge.
 * - `hInside`: when true the horizontal thumb is painted in the
 *   container's bottom padding, `hGap` px above its lower edge.
 */
interface OsbSkin {
  thickness: number;
  inset: number;
  hInside: boolean;
  hGap: number;
}

const OSB_SKINS: Record<string, OsbSkin> = {
  ".m01-nav-list": { thickness: 7, inset: 2, hInside: false, hGap: 4 },
  ".m01-cards-stack": { thickness: 8, inset: 3, hInside: false, hGap: 4 },
  ".m01-contacts-row": { thickness: 8, inset: 4, hInside: true, hGap: 3 },
  ".m01-letter-grid-box": { thickness: 8, inset: 3, hInside: false, hGap: 4 },
  ".m01-attachments-list--scrollable": {
    thickness: 7,
    inset: 3,
    hInside: false,
    hGap: 4,
  },
  ".m01-notif-list": { thickness: 7, inset: 3, hInside: false, hGap: 4 },
  ".m01-gsearch-results": { thickness: 7, inset: 3, hInside: false, hGap: 4 },
  ".m01-addcontact-list": { thickness: 8, inset: 3, hInside: false, hGap: 4 },
};

const DEFAULT_SKIN: OsbSkin = { thickness: 8, inset: 3, hInside: false, hGap: 4 };

const skinFor = (el: HTMLElement): OsbSkin => {
  for (const selector of Object.keys(OSB_SKINS)) {
    if (el.matches(selector)) return OSB_SKINS[selector];
  }
  return DEFAULT_SKIN;
};

/**
 * Only the app's primary scroll containers get overlay thumbs. Popup
 * surfaces (glass selects, compose window, story viewer, templates,
 * dialogs) are deliberately excluded so thumbs never float above them.
 */
const ALLOWED_SELECTORS = Object.keys(OSB_SKINS).join(", ");

const PAGE_THUMB_Z = "85";
const MODAL_THUMB_Z = "1500";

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

/**
 * True when the element lives inside a fixed popup layer (modal, popover,
 * dialog). Thumbs of such hosts must paint above that layer's backdrop,
 * while page-level thumbs stay underneath it.
 */
const insideFixedLayer = (el: HTMLElement) => {
  let node: Element | null = el.parentElement;
  while (node && node !== document.body) {
    if (node instanceof HTMLElement && window.getComputedStyle(node).position === "fixed") {
      return true;
    }
    node = node.parentElement;
  }
  return false;
};

/**
 * Coverage is section-scoped: a popup or backdrop hides only the thumbs of
 * the section it belongs to (the column/sidebar it is rendered in, or the
 * section its rect sits in when portaled to body). Full-screen backdrops
 * rendered at body level are global and hide every page thumb. This keeps
 * unrelated panes' scrollbars visible while a dropdown is open.
 */
const SECTION_ROOT_SELECTOR =
  ".m01-sidebar, .m01-list-column, .m01-reader-column, .m01-section-page";

const OVERLAY_SELECTOR =
  "[class*='backdrop'], [role='dialog'], [role='menu'], [role='listbox'], .m01-notif-popover";

const sectionRootOf = (el: Element | null): HTMLElement | null => {
  if (!(el instanceof HTMLElement)) return null;
  return el.closest<HTMLElement>(SECTION_ROOT_SELECTOR);
};

const rectsIntersect = (a: DOMRect, b: DOMRect): boolean =>
  a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

const sectionAtPoint = (x: number, y: number): HTMLElement | null => {
  for (const node of document.elementsFromPoint(x, y)) {
    const section = sectionRootOf(node);
    if (section) return section;
  }
  return null;
};

const isThumbCovered = (el: HTMLElement, thumb: HTMLDivElement) => {
  const rect = thumb.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return true;
  const hostSection = sectionRootOf(el);
  const viewportArea = window.innerWidth * window.innerHeight;

  const overlays = document.querySelectorAll<HTMLElement>(OVERLAY_SELECTOR);
  for (const overlay of overlays) {
    if (overlay.contains(el) || el.contains(overlay)) continue;
    const cls = typeof overlay.className === "string" ? overlay.className : "";
    if (cls.includes("toast")) continue;
    const style = window.getComputedStyle(overlay);
    if (
      style.display === "none" ||
      style.visibility === "hidden" ||
      Number(style.opacity) === 0
    ) {
      continue;
    }
    const overlayRect = overlay.getBoundingClientRect();
    if (overlayRect.width === 0 || overlayRect.height === 0) continue;
    if (!rectsIntersect(rect, overlayRect)) continue;

    let scope: HTMLElement | "global" | null = sectionRootOf(overlay);
    if (!scope) {
      const isFullScreen =
        overlayRect.width * overlayRect.height >= viewportArea * 0.9;
      scope = isFullScreen
        ? "global"
        : sectionAtPoint(
            overlayRect.left + overlayRect.width / 2,
            overlayRect.top + overlayRect.height / 2,
          ) ?? "global";
    }

    if (scope === "global") return true;
    if (hostSection && scope === hostSection) return true;
    // Overlays of other sections (or of a different popup) never hide this
    // thumb; only global layers do.
  }
  return false;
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
  const style = window.getComputedStyle(el);
  const skin = skinFor(el);
  const appRtl = window.getComputedStyle(document.documentElement).direction === "rtl";
  const rtl = style.direction === "rtl";

  if (canY) {
    if (!entry.vThumb) {
      entry.vThumb = createThumb("v");
      attachThumbDrag(el, entry.vThumb, "v");
    }
    const trackLength = rect.height - skin.inset * 2;
    const thumbLength = Math.max(
      THUMB_MIN,
      Math.min(trackLength, trackLength * (el.clientHeight / el.scrollHeight)),
    );
    const maxScroll = el.scrollHeight - el.clientHeight;
    const progress = maxScroll > 0 ? el.scrollTop / maxScroll : 0;
    const top = rect.top + skin.inset + progress * (trackLength - thumbLength);
    const left = appRtl
      ? rect.left + skin.inset
      : rect.right - skin.inset - skin.thickness;
    const thumb = entry.vThumb;
    thumb.style.top = `${top}px`;
    thumb.style.left = `${left}px`;
    thumb.style.height = `${thumbLength}px`;
    thumb.style.width = `${skin.thickness}px`;
    thumb.style.zIndex = insideFixedLayer(el) ? MODAL_THUMB_Z : PAGE_THUMB_Z;
    thumb.classList.toggle("is-covered", isThumbCovered(el, thumb));
  }

  if (canX) {
    if (!entry.hThumb) {
      entry.hThumb = createThumb("h");
      attachThumbDrag(el, entry.hThumb, "h");
    }
    const trackLength = rect.width - skin.inset * 2;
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
      ? rect.right - skin.inset - thumbLength - progress * (trackLength - thumbLength)
      : rect.left + skin.inset + progress * (trackLength - thumbLength);
    const top = skin.hInside
      ? rect.bottom - skin.hGap - skin.thickness
      : rect.bottom + 1;
    const thumb = entry.hThumb;
    thumb.style.left = `${left}px`;
    thumb.style.top = `${top}px`;
    thumb.style.width = `${thumbLength}px`;
    thumb.style.height = `${skin.thickness}px`;
    thumb.style.zIndex = insideFixedLayer(el) ? MODAL_THUMB_Z : PAGE_THUMB_Z;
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
    const startThumbPosition = axis === "v" ? thumbRect.top : thumbRect.left;
    const skin = skinFor(el);
    const isRtl = axis === "h" && window.getComputedStyle(el).direction === "rtl";
    const trackLength =
      (axis === "v" ? rect.height : rect.width) -
      skin.inset * 2 -
      thumbLength;

    const onMove = (moveEvent: PointerEvent) => {
      const delta =
        (axis === "v" ? moveEvent.clientY : moveEvent.clientX) - startPointer;
      if (axis === "v") {
        const progress = trackLength > 0 ? delta / trackLength : 0;
        el.scrollTop = startScroll + progress * maxScroll;
      } else {
        const trackStart = rect.left + skin.inset;
        const thumbPosition = Math.min(
          trackStart + trackLength,
          Math.max(trackStart, startThumbPosition + delta),
        );
        const progress =
          trackLength > 0
            ? (isRtl
                ? trackStart + trackLength - thumbPosition
                : thumbPosition - trackStart) / trackLength
            : 0;
        el.scrollLeft = (isRtl ? -1 : 1) * progress * maxScroll;
      }
      schedulePositionUpdate(el);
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

  const isThumbNode = (node: Node) =>
    node instanceof HTMLElement && !!node.closest(".m01-osb-thumb");

  mutationObserver = new MutationObserver((records) => {
    if (records.every((record) => isThumbNode(record.target))) return;
    refreshCoverage();
    scheduleScan();
  });
  // Attributes are observed too: open/close animations mutate inline styles
  // without touching the DOM tree, and hosts only become scrollable (and so
  // eligible for thumbs) once their surface finishes animating in. Mutations
  // caused by the thumbs themselves (coverage probing toggles their inline
  // visibility) are ignored, otherwise they would re-trigger this observer
  // forever.
  mutationObserver.observe(document.body, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ["style", "class"],
  });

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
