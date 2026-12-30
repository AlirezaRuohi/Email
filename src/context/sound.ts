import { createContext, useContext } from "react";
import { getLastActivitySoundAt, type InboxSoundActivity } from "../utils/soundEffects";

export interface SoundContextValue {
  isMuted: boolean;
  play: (activity: InboxSoundActivity) => void;
}

/**
 * App-wide sound channel. The inbox already has an audio hook; screens that
 * did not receive it as props (settings, calendar, contacts, dialogs…) read it
 * from here so every control can make the same click sound.
 */
export const SoundContext = createContext<SoundContextValue>({
  isMuted: false,
  play: () => {},
});

export const useSound = () => useContext(SoundContext);

/** True for controls that are still clickable (not disabled / aria-disabled). */
export const isLiveControl = (element: Element): boolean => {
  if (!(element instanceof HTMLElement)) return false;
  if (element.hasAttribute("disabled")) return false;
  if (element.getAttribute("aria-disabled") === "true") return false;
  if (element.closest("[inert]")) return false;
  return true;
};

/**
 * Plays a fallback click sound for controls that did not trigger their own
 * activity sound during the same click event, preventing double playback.
 */
export const installGlobalClickSounds = (
  play: (activity: InboxSoundActivity) => void,
): (() => void) => {
  const handler = (event: MouseEvent) => {
    const target = event.target;
    if (!(target instanceof Element)) return;
    const control = target.closest(
      'button, [role="button"], [role="tab"], [role="option"], [role="menuitem"], [role="menuitemcheckbox"], [role="switch"], input[type="checkbox"], input[type="radio"], input[type="file"], summary, a[href]',
    );
    if (!control || !isLiveControl(control)) return;
    if (control.getAttribute("aria-disabled") === "true") return;
    const capturedAt = getLastActivitySoundAt();
    window.setTimeout(() => {
      if (getLastActivitySoundAt() === capturedAt) {
        play("default");
      }
    }, 0);
  };
  document.addEventListener("click", handler, true);
  return () => document.removeEventListener("click", handler, true);
};
