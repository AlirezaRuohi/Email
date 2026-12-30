import { useCallback, useEffect, useRef, useState } from "react";
import type { CSSProperties, MouseEvent } from "react";
import { TelegraphLogin } from "./components/auth/TelegraphLogin";
import { InboxM01Page } from "./components/inbox/InboxM01Page";
import { SoundContext } from "./context/sound";
import { playActivitySound } from "./utils/soundEffects";
import { useTelegraphAudio } from "./hooks/useTelegraphAudio";
import { clearSession, readSession } from "./services/authService";

type BackgroundSpark = { id: number; x: number; y: number };

const THEME_STORAGE_KEY = "ustmb.mail.theme";

const readStoredTheme = (): boolean => {
  try {
    return window.localStorage.getItem(THEME_STORAGE_KEY) === "night";
  } catch {
    return false;
  }
};

export function App() {
  const [isNightShift, setIsNightShift] = useState<boolean>(readStoredTheme);
  const [sessionUser, setSessionUser] = useState(() => readSession()?.user ?? null);
  const isAuthenticated = sessionUser !== null;
  const [sparks, setSparks] = useState<BackgroundSpark[]>([]);
  const [sessionExpired, setSessionExpired] = useState(false);
  const sparkIdRef = useRef(0);
  const timersRef = useRef<Map<number, number>>(new Map());
  const { isMuted, isMutedRef } = useTelegraphAudio();

  const toggleNightShift = () => setIsNightShift((prev) => !prev);

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, isNightShift ? "night" : "day");
    } catch {
      /* storage unavailable: the theme stays for this session */
    }
  }, [isNightShift]);

  useEffect(() => {
    const timers = timersRef.current;
    return () => {
      timers.forEach((timer) => window.clearTimeout(timer));
      timers.clear();
    };
  }, []);

  // Session expiry: the session carries an expiresAt; check it periodically and
  // when the tab becomes visible again, so an expired session returns to login.
  const checkSession = useCallback(() => {
    if (isAuthenticated && readSession() === null) {
      clearSession();
      setSessionUser(null);
      setSessionExpired(true);
      playActivitySound("logout-confirm", isMutedRef.current);
    }
  }, [isAuthenticated, isMutedRef]);

  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = window.setInterval(checkSession, 30_000);
    const onVisible = () => {
      if (document.visibilityState === "visible") checkSession();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [isAuthenticated, checkSession]);

  const handleGlobalBackgroundClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    // Only the exposed page canvas/background may trigger the spark.
    // Form controls, cards, navigation, and all interactive content are excluded.
    // The login's full-screen .utl-main is a transparent layout surface:
    // its empty areas are the visible dotted canvas, while its children are real UI.
    const isBackground = target.matches(
      ".utl-root, .utl-page-lean-wrapper, .utl-main, .utl-dot-pattern, .m01-shell, .m01-workspace"
    );
    if (
      !isBackground ||
      target.closest("button, a, input, textarea, select, [role='button'], [data-no-click-spark], .utl-card-wrapper, .m01-sidebar, .m01-message-list, .m01-message-reader")
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const id = ++sparkIdRef.current;
    setSparks((current) => [
      ...current.slice(-5),
      { id, x: event.clientX - bounds.left, y: event.clientY - bounds.top },
    ]);

    const timer = window.setTimeout(() => {
      setSparks((current) => current.filter((spark) => spark.id !== id));
      timersRef.current.delete(id);
    }, 800);
    timersRef.current.set(id, timer);
  };

  const page = !isAuthenticated ? (
    <TelegraphLogin
      isNightShift={isNightShift}
      onToggleNightShift={toggleNightShift}
      sessionExpiredNotice={
        sessionExpired
          ? "نشست شما منقضی شد؛ لطفاً دوباره وارد شوید."
          : null
      }
      onLoginSuccess={() => {
        setSessionExpired(false);
        setSessionUser(readSession()?.user ?? { email: "m.hosseini@ustmb.ac.ir", name: "محمد حسینی" });
      }}
    />
  ) : (
    <InboxM01Page
      userName={sessionUser?.name}
      userEmail={sessionUser?.email}
      isNightShift={isNightShift}
      onToggleNightShift={toggleNightShift}
      onLogout={() => {
        clearSession();
        setSessionUser(null);
      }}
    />
  );

  return (
    <SoundContext.Provider
      value={{
        isMuted,
        play: (activity) => playActivitySound(activity, isMuted),
      }}
    >
    <div className="app-global-spark-root" onClick={handleGlobalBackgroundClick}>
      <div className="app-global-spark-content">{page}</div>
      <div className="app-global-spark-layer" aria-hidden="true">
        {sparks.map((spark) => (
          <span
            key={spark.id}
            className="m01-click-spark-burst"
            style={{ left: spark.x, top: spark.y }}
          >
            {Array.from({ length: 8 }, (_, index) => (
              <span
                key={index}
                className="m01-click-spark-ray m01-click-spark-ray--theme"
                style={{ "--spark-angle": `${index * 45}deg` } as CSSProperties}
              />
            ))}
            <span className="m01-click-spark-core" />
          </span>
        ))}
      </div>
    </div>
    </SoundContext.Provider>
  );
}

export default App;
