import { useCallback, useEffect, useState } from "react";

/**
 * How the favourite-contacts strip behaves while the sidebar is collapsed:
 * - "move"   : the strip is shown in the list column (where the sidebar was)
 * - "hidden" : the strip is not rendered at all
 */
export type FavoriteContactsMode = "move" | "hidden";

export interface SidebarPrefs {
  collapsed: boolean;
  favoriteContactsMode: FavoriteContactsMode;
}

const STORAGE_KEY = "ustmb.mail.sidebar.v1";

const DEFAULTS: SidebarPrefs = { collapsed: false, favoriteContactsMode: "move" };

const readPrefs = (): SidebarPrefs => {
  if (typeof window === "undefined") return DEFAULTS;
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULTS;
    const parsed = JSON.parse(raw) as Partial<SidebarPrefs>;
    return {
      collapsed: parsed.collapsed === true,
      favoriteContactsMode:
        parsed.favoriteContactsMode === "hidden" ? "hidden" : "move",
    };
  } catch {
    return DEFAULTS;
  }
};

/**
 * Sidebar collapse state + the favourite-contacts behaviour, persisted in
 * localStorage so both survive a reload.
 */
export function useSidebarPrefs() {
  const [prefs, setPrefs] = useState<SidebarPrefs>(readPrefs);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable: the preference stays for this session */
    }
  }, [prefs]);

  const toggleCollapsed = useCallback(() => {
    setPrefs((prev) => ({ ...prev, collapsed: !prev.collapsed }));
  }, []);

  const setCollapsed = useCallback((collapsed: boolean) => {
    setPrefs((prev) => ({ ...prev, collapsed }));
  }, []);

  const setFavoriteContactsMode = useCallback(
    (favoriteContactsMode: FavoriteContactsMode) => {
      setPrefs((prev) => ({ ...prev, favoriteContactsMode }));
    },
    [],
  );

  return {
    prefs,
    toggleCollapsed,
    setCollapsed,
    setFavoriteContactsMode,
  };
}
