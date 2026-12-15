import React, {
  useState,
  useEffect,
  useCallback,
  useRef,
  useMemo,
} from "react";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useSpring,
  useTransform,
  useAnimationControls,
} from "framer-motion";
import {
  User,
  Lock,
  ShieldCheck,
  Volume2,
  VolumeX,
  Eye,
  EyeOff,
  AlertTriangle,
  Moon,
  Sun,
} from "lucide-react";
import type {
  BirdInstance,
  FieldAlertKind,
  MorsePulse,
  PageSweepState,
  PerchSlotId,
  QueuedMorseItem,
  ReceivedCharFlash,
  ReturnPulse,
  StampState,
} from "../../types/telegraph";
import {
  MORSE_TEMPLATE,
  charToMorseSequence,
  containsPersianScript,
  formatTextAsMorseTape,
  generateDecoyMorseSequence,
  isActualCharacterTyped,
  isAutocompleteLikeChange,
  stripPersianScript,
} from "../../data/morse";
import { useTelegraphAudio } from "../../hooks/useTelegraphAudio";
import { authenticateLogin, type AuthStatus } from "../../services/authService";
import { FullScreenSweep } from "./FullScreenSweep";
import { FloatingInput } from "./FloatingInput";
import { GlassSubmitButton } from "./GlassSubmitButton";
import { ALL_PERCH_SLOTS, PERCH_SLOTS, TelegraphStage } from "./TelegraphStage";
import "../../styles/login.css";

const ASSETS = {
  logo: "/images/telegraph/logo.png",
  inspector: "/images/telegraph/inspector.png",
  inspectorApproved: "/images/telegraph/inspector-approved.png",
  inspectorDenied: "/images/telegraph/inspector-denied.png",
};

const LoginStrokeCheckbox: React.FC<{
  checked: boolean;
  color?: string;
  size?: number;
  duration?: number;
}> = ({ checked, color = "#111111", size = 18, duration = 0.45 }) => (
  <span
    aria-hidden="true"
    className={`utl-stroke-checkbox-box ${
      checked ? "utl-stroke-checkbox-box--checked" : ""
    }`}
  >
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none">
      <motion.path
        d="M 2.45 24.95 V 33.95 C 2.45 35.9382 4.0618 37.55 6.05 37.55 H 33.95 C 35.9382 37.55 37.55 35.9382 37.55 33.95 V 6.05 C 37.55 4.0618 35.9382 2.45 33.95 2.45 H 6.05 C 4.0618 2.45 2.45 4.0618 2.45 6.05 V 22.0617 C 2.45 23.0443 2.8516 23.9841 3.5616 24.6633 L 10.0451 30.8649 C 11.5404 32.2952 13.9308 32.1735 15.2731 30.5988 L 36.2 6.05"
        stroke={color}
        strokeLinecap="round"
        strokeWidth={3.6}
        animate={{
          strokeDasharray: checked ? 150 : 132,
          strokeDashoffset: checked ? -134 : 0,
        }}
        transition={{ duration, ease: "easeInOut" }}
      />
    </svg>
  </span>
);

interface TelegraphLoginProps {
  isNightShift: boolean;
  onToggleNightShift: () => void;
  onLoginSuccess?: (userEmail: string) => void;
}

export const TelegraphLogin: React.FC<TelegraphLoginProps> = ({
  isNightShift,
  onToggleNightShift,
  onLoginSuccess,
}) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [showResetInfo, setShowResetInfo] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [autofillMode, setAutofillMode] = useState(false);

  const [isDesktopLayout, setIsDesktopLayout] = useState<boolean>(() =>
    typeof window !== "undefined" ? window.innerWidth >= 1024 : true,
  );

  const [activeField, setActiveField] = useState<"email" | "password" | null>(
    null,
  );
  const [isTapping, setIsTapping] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  // تصویر بازرس فقط پس از رسیدن پالسِ درخواست تغییر می‌کند.
  const [inspectorReached, setInspectorReached] = useState(false);
  const isSubmittingRef = useRef(false);
  const [pendingDecision, setPendingDecision] = useState<
    "verified" | "denied" | null
  >(null);
  const [buttonOutcome, setButtonOutcome] = useState<
    "verified" | "denied" | null
  >(null);
  const [pageSweep, setPageSweep] = useState<PageSweepState | null>(null);

  const [fieldAlert, setFieldAlert] = useState<{
    field: "email" | "password";
    kind: FieldAlertKind;
  } | null>(null);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const passwordInputRef = useRef<HTMLInputElement | null>(null);
  const submitButtonRef = useRef<HTMLButtonElement | null>(null);

  const emailAlertControls = useAnimationControls();
  const passwordAlertControls = useAnimationControls();

  const [inspectorFlashChar, setInspectorFlashChar] =
    useState<ReceivedCharFlash | null>(null);
  const [pulses, setPulses] = useState<MorsePulse[]>([]);
  const [returnPulses, setReturnPulses] = useState<ReturnPulse[]>([]);
  const [birds, setBirds] = useState<BirdInstance[]>([]);
  const [stamp, setStamp] = useState<StampState | null>(null);
  const [cardShakeKey, setCardShakeKey] = useState(0);

  const {
    isMuted,
    isMutedRef,
    toggleMute,
    getAudioContext,
    playKeyClickSound,
    playUiButtonClick,
    playResultChime,
  } = useTelegraphAudio();

  const reservedSpotsRef = useRef<Set<PerchSlotId>>(new Set());
  const birdsRef = useRef<BirdInstance[]>([]);
  birdsRef.current = birds;

  const showPasswordRef = useRef<boolean>(false);
  showPasswordRef.current = showPassword;

  const autofillModeRef = useRef<boolean>(false);
  autofillModeRef.current = autofillMode;

  const isDesktopRef = useRef<boolean>(isDesktopLayout);
  isDesktopRef.current = isDesktopLayout;

  const tapTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fieldAlertTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const inspectorCharTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const autofillResetTimerRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const redirectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const morseQueueRef = useRef<QueuedMorseItem[]>([]);
  const isProcessingQueueRef = useRef<boolean>(false);
  // Stops only creation/dispatch of queued characters. A pulse already emitted
  // remains mounted and completes its own wire animation.
  const morseProductionStoppedRef = useRef<boolean>(false);
  const queueTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const processedPulsesRef = useRef<Set<number>>(new Set());
  const activeRequestIdRef = useRef<number>(0);
  const authAbortControllerRef = useRef<AbortController | null>(null);
  const inspectorRequestReachedRef = useRef(false);
  const authResponseRef = useRef<{ requestId: number; status: AuthStatus } | null>(null);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const smoothX = useSpring(mouseX, { stiffness: 55, damping: 22 });
  const smoothY = useSpring(mouseY, { stiffness: 55, damping: 22 });

  const farLayerX = useTransform(smoothX, [-600, 600], [-10, 10]);
  const farLayerY = useTransform(smoothY, [-400, 400], [-4, 4]);
  const nearLayerX = useTransform(smoothX, [-600, 600], [-22, 22]);
  const nearLayerY = useTransform(smoothY, [-400, 400], [-5, 5]);

  useEffect(() => {
    const mediaQuery = window.matchMedia("(min-width: 1024px)");
    const handleChange = (e: MediaQueryListEvent) => {
      setIsDesktopLayout(e.matches);
      if (!e.matches) {
        setBirds([]);
        reservedSpotsRef.current.clear();
      }
    };
    setIsDesktopLayout(mediaQuery.matches);
    mediaQuery.addEventListener("change", handleChange);
    return () => mediaQuery.removeEventListener("change", handleChange);
  }, []);

  useEffect(() => {
    const resetMorseTransport = () => {
      if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
      queueTimerRef.current = null;
      morseQueueRef.current = [];
      isProcessingQueueRef.current = false;
      morseProductionStoppedRef.current = false;
      processedPulsesRef.current.clear();
      setPulses([]);
      setInspectorFlashChar(null);
    };

    const handlePageHide = () => {
      morseProductionStoppedRef.current = true;
      activeRequestIdRef.current += 1;
      authAbortControllerRef.current?.abort();
      authAbortControllerRef.current = null;
      inspectorRequestReachedRef.current = false;
      authResponseRef.current = null;
      isSubmittingRef.current = false;
      if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
      queueTimerRef.current = null;
      morseQueueRef.current = [];
      isProcessingQueueRef.current = false;
      processedPulsesRef.current.clear();
      setPulses([]);
      setReturnPulses([]);
      setIsSubmitting(false);
      setInspectorReached(false);
      setInspectorFlashChar(null);
    };

    const handlePageShow = () => resetMorseTransport();

    window.addEventListener("pagehide", handlePageHide);
    window.addEventListener("pageshow", handlePageShow);
    return () => {
      window.removeEventListener("pagehide", handlePageHide);
      window.removeEventListener("pageshow", handlePageShow);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
      if (inspectTimeoutRef.current) clearTimeout(inspectTimeoutRef.current);
      if (queueTimerRef.current) clearTimeout(queueTimerRef.current);
      queueTimerRef.current = null;
      morseQueueRef.current = [];
      isProcessingQueueRef.current = false;
      morseProductionStoppedRef.current = true;
      processedPulsesRef.current.clear();
      if (fieldAlertTimerRef.current) clearTimeout(fieldAlertTimerRef.current);
      if (inspectorCharTimerRef.current)
        clearTimeout(inspectorCharTimerRef.current);
      if (autofillResetTimerRef.current)
        clearTimeout(autofillResetTimerRef.current);
      if (redirectTimerRef.current) clearTimeout(redirectTimerRef.current);
      authAbortControllerRef.current?.abort();
    };
  }, []);

  const triggerSweepFromButtonCenter = useCallback(
    (status: "verified" | "denied", requestId: number) => {
      const btnEl = submitButtonRef.current;
      if (btnEl && typeof window !== "undefined") {
        const rect = btnEl.getBoundingClientRect();
        setPageSweep({
          id: requestId,
          x: rect.left + rect.width / 2,
          y: rect.top + rect.height / 2,
          status,
        });
      }
    },
    [],
  );

  const morseTapeInfo = useMemo(() => {
    if (!activeField)
      return { mode: "template" as const, text: MORSE_TEMPLATE };
    if (autofillMode) {
      const currentVal = activeField === "password" ? password : email;
      if (!currentVal)
        return { mode: "template" as const, text: MORSE_TEMPLATE };
      return {
        mode: "decoy" as const,
        text: formatTextAsMorseTape(currentVal, { decoy: true }),
      };
    }
    if (activeField === "password") {
      if (!password) return { mode: "template" as const, text: MORSE_TEMPLATE };
      if (showPassword) {
        return {
          mode: "revealed-password" as const,
          text: formatTextAsMorseTape(password, { scramble: false }),
        };
      }
      return {
        mode: "encrypted" as const,
        text: formatTextAsMorseTape(password, { scramble: true }),
      };
    }
    if (email.length > 0) {
      return {
        mode: "email" as const,
        text: formatTextAsMorseTape(email, { scramble: false }),
      };
    }
    return { mode: "template" as const, text: MORSE_TEMPLATE };
  }, [email, password, activeField, showPassword, autofillMode]);

  const inspectorSpriteSrc = useMemo(() => {
    // تا قبل از رسیدن درخواست، بازرس در تصویر اولیه باقی می‌ماند.
    if (inspectorReached && pendingDecision) {
      return pendingDecision === "denied"
        ? ASSETS.inspectorDenied
        : ASSETS.inspectorApproved;
    }
    if (stamp) {
      return stamp.status === "denied"
        ? ASSETS.inspectorDenied
        : ASSETS.inspectorApproved;
    }
    return ASSETS.inspector;
  }, [inspectorReached, pendingDecision, stamp]);

  const triggerFieldAlert = useCallback(
    (field: "email" | "password", kind: FieldAlertKind) => {
      setFieldAlert({ field, kind });
      const controls =
        field === "email" ? emailAlertControls : passwordAlertControls;
      requestAnimationFrame(() => {
        controls.start({
          x: [0, -8, 8, -6, 6, -3, 3, 0],
          transition: { duration: 0.34, ease: "easeInOut" },
        });
      });
      if (fieldAlertTimerRef.current) clearTimeout(fieldAlertTimerRef.current);
      fieldAlertTimerRef.current = setTimeout(() => setFieldAlert(null), 3200);
    },
    [emailAlertControls, passwordAlertControls],
  );

  const clearFieldAlertFor = useCallback((field: "email" | "password") => {
    setFieldAlert((prev) => {
      if (prev?.field === field) {
        if (fieldAlertTimerRef.current) {
          clearTimeout(fieldAlertTimerRef.current);
          fieldAlertTimerRef.current = null;
        }
        return null;
      }
      return prev;
    });
  }, []);

  useEffect(() => {
    if (!isDesktopLayout) return;
    const spawnBird = () => {
      const currentBirds = birdsRef.current;
      if (currentBirds.length >= 3) return;
      const freeSlots = ALL_PERCH_SLOTS.filter(
        (slot) => !reservedSpotsRef.current.has(slot),
      );
      let perchSlot: PerchSlotId | null = null;
      if (freeSlots.length > 0 && Math.random() > 0.12) {
        perchSlot = freeSlots[Math.floor(Math.random() * freeSlots.length)];
        reservedSpotsRef.current.add(perchSlot);
      }
      const startSide: "left" | "right" = perchSlot
        ? PERCH_SLOTS[perchSlot].side
        : Math.random() > 0.5
          ? "right"
          : "left";
      const endSide: "left" | "right" = perchSlot
        ? Math.random() > 0.45
          ? startSide === "left"
            ? "right"
            : "left"
          : startSide
        : startSide === "left"
          ? "right"
          : "left";

      const laneOffsets = [0, -34, -68];
      setBirds((prev) => [
        ...prev,
        {
          id: Date.now() + Math.random(),
          startSide,
          endSide,
          perchSlot,
          perchTime: 3.6 + Math.random() * 3.8,
          speedMultiplier: 0.9 + Math.random() * 0.25,
          laneYOffset: laneOffsets[currentBirds.length % laneOffsets.length],
        },
      ]);
    };

    const initialTimer = setTimeout(spawnBird, 1400);
    const interval = setInterval(spawnBird, 5500);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isDesktopLayout]);

  const handleBirdComplete = useCallback(
    (id: number, releasedSlot: PerchSlotId | null) => {
      if (releasedSlot) reservedSpotsRef.current.delete(releasedSlot);
      setBirds((prev) => prev.filter((b) => b.id !== id));
    },
    [],
  );

  const handleSuccessfulAuth = useCallback(
    (verifiedEmail: string) => {
      if (!onLoginSuccess) return;
      redirectTimerRef.current = setTimeout(() => {
        onLoginSuccess(verifiedEmail);
      }, 950);
    },
    [onLoginSuccess],
  );

  const finishAuthResult = useCallback(
    (status: AuthStatus, requestId: number) => {
      if (requestId !== activeRequestIdRef.current) return;
      morseProductionStoppedRef.current = false;
      if (status === "denied") isSubmittingRef.current = false;
      setIsSubmitting(false);
      setPendingDecision(null);
      setInspectorReached(true);
      setButtonOutcome(status);
      playResultChime(status);
      triggerSweepFromButtonCenter(status, requestId);
      setStamp({ id: requestId, status });
      if (status === "denied") setCardShakeKey((prev) => prev + 1);
      else handleSuccessfulAuth(email);
    },
    [email, handleSuccessfulAuth, playResultChime, triggerSweepFromButtonCenter],
  );

  // The inspector receives the request immediately and holds it until the
  // authentication adapter returns a response.
  const deliverAuthResponse = useCallback(
    (requestId: number, status: AuthStatus) => {
      if (requestId !== activeRequestIdRef.current) return;
      authResponseRef.current = { requestId, status };
      setPendingDecision(status);
      if (!inspectorRequestReachedRef.current) return;
      if (!isDesktopRef.current) {
        finishAuthResult(status, requestId);
        return;
      }
      setReturnPulses((prev) => [...prev, {
        id: Date.now() + Math.random(), status, requestId,
      }]);
    },
    [finishAuthResult],
  );

  const markInspectorRequestReached = useCallback(
    (requestId: number) => {
      if (requestId !== activeRequestIdRef.current) return;
      inspectorRequestReachedRef.current = true;
      setInspectorReached(true);
      const response = authResponseRef.current;
      if (!response || response.requestId !== requestId) return;
      if (!isDesktopRef.current) {
        finishAuthResult(response.status, requestId);
        return;
      }
      setReturnPulses((prev) => [...prev, {
        id: Date.now() + Math.random(), status: response.status, requestId,
      }]);
    },
    [finishAuthResult],
  );

  const emitSingleMorsePulse = useCallback(
    (item: QueuedMorseItem) => {
      const pressDuration = item.type === "dash" ? 195 : 100;
      playKeyClickSound(item.type === "dash", 0.08);

      if (tapTimeoutRef.current) clearTimeout(tapTimeoutRef.current);
      setIsTapping(true);
      tapTimeoutRef.current = setTimeout(
        () => setIsTapping(false),
        pressDuration,
      );

      if (!isDesktopRef.current && item.isAuthRequest && item.requestId) {
        const reqId = item.requestId;
        if (inspectTimeoutRef.current) clearTimeout(inspectTimeoutRef.current);
        inspectTimeoutRef.current = setTimeout(() => {
          markInspectorRequestReached(reqId);
        }, 700);
        return;
      }

      setPulses((prev) => [
        ...prev.slice(-18),
        {
          id: Date.now() + Math.random(),
          type: item.type,
          authStatus: item.authStatus,
          requestId: item.requestId,
          isAuthRequest: item.isAuthRequest,
          decodedChar: item.decodedChar,
          field: item.field,
        },
      ]);
    },
    [playKeyClickSound, markInspectorRequestReached],
  );

  const processMorseQueue = useCallback(() => {
    // A submit pauses queue dispatch. The pulse already emitted is allowed to
    // finish; queued, not-yet-emitted characters are discarded by handleSubmit.
    if (morseProductionStoppedRef.current || isProcessingQueueRef.current) return;
    const nextItem = morseQueueRef.current.shift();
    if (!nextItem) return;

    isProcessingQueueRef.current = true;
    emitSingleMorsePulse(nextItem);

    const stepDelay = nextItem.type === "dash" ? 250 : 150;
    queueTimerRef.current = setTimeout(() => {
      queueTimerRef.current = null;
      isProcessingQueueRef.current = false;
      processMorseQueue();
    }, stepDelay);
  }, [emitSingleMorsePulse]);

  const enqueueTypedCharacter = useCallback(
    (typedChar: string, field: "email" | "password", positionIndex: number) => {
      if (isSubmittingRef.current) return;
      const shouldScramble = field === "password" && !showPasswordRef.current;
      const sequence = charToMorseSequence(typedChar, {
        scramble: shouldScramble,
        salt: positionIndex,
      });
      const items: QueuedMorseItem[] = sequence.map((type, idx) => ({
        type,
        decodedChar: idx === sequence.length - 1 ? typedChar : undefined,
        field,
      }));
      if (morseQueueRef.current.length > 16) {
        morseQueueRef.current = morseQueueRef.current.slice(-8);
      }
      morseQueueRef.current.push(...items);
      processMorseQueue();
    },
    [processMorseQueue],
  );

  const enqueueDecoyAutofillMorse = useCallback(
    (field: "email" | "password", seedText: string) => {
      if (isSubmittingRef.current) return;
      setAutofillMode(true);
      autofillModeRef.current = true;
      setInspectorFlashChar(null);
      if (autofillResetTimerRef.current)
        clearTimeout(autofillResetTimerRef.current);

      const decoySeq = generateDecoyMorseSequence(
        seedText.length * 13 + (field === "password" ? 29 : 7),
      );
      morseQueueRef.current.push(...decoySeq.map((type) => ({ type, field })));
      processMorseQueue();

      autofillResetTimerRef.current = setTimeout(() => {
        setAutofillMode(false);
        autofillModeRef.current = false;
      }, 1400);
    },
    [processMorseQueue],
  );

  const handlePulseComplete = useCallback(
    (completedPulse: MorsePulse) => {
      if (processedPulsesRef.current.has(completedPulse.id)) return;
      processedPulsesRef.current.add(completedPulse.id);
      setPulses((prev) => prev.filter((p) => p.id !== completedPulse.id));
      playKeyClickSound(false, 0.025);

      // انیمیشن کاراکترهای عادی پس از فشردن ورود نباید ادامه پیدا کند.
      if (isSubmittingRef.current && !completedPulse.authStatus && !completedPulse.isAuthRequest) return;

      if (
        !autofillModeRef.current &&
        completedPulse.decodedChar &&
        completedPulse.field
      ) {
        setInspectorFlashChar({
          id: completedPulse.id,
          char: completedPulse.decodedChar,
          field: completedPulse.field,
        });
        if (inspectorCharTimerRef.current)
          clearTimeout(inspectorCharTimerRef.current);
        inspectorCharTimerRef.current = setTimeout(
          () => setInspectorFlashChar(null),
          750,
        );
      }

      if (
        completedPulse.isAuthRequest &&
        completedPulse.requestId === activeRequestIdRef.current
      ) {
        markInspectorRequestReached(completedPulse.requestId);
      }
    },
    [playKeyClickSound, markInspectorRequestReached],
  );

  const handleReturnPulseComplete = useCallback(
    (completedReturn: ReturnPulse) => {
      if (processedPulsesRef.current.has(completedReturn.id)) return;
      processedPulsesRef.current.add(completedReturn.id);
      setReturnPulses((prev) => prev.filter((p) => p.id !== completedReturn.id));
      finishAuthResult(completedReturn.status, completedReturn.requestId);
    },
    [finishAuthResult],
  );

  const cancelPendingVerification = () => {
    isSubmittingRef.current = false;
    morseProductionStoppedRef.current = false;
    activeRequestIdRef.current += 1;
    authAbortControllerRef.current?.abort();
    authAbortControllerRef.current = null;
    inspectorRequestReachedRef.current = false;
    authResponseRef.current = null;
    if (inspectTimeoutRef.current) clearTimeout(inspectTimeoutRef.current);
    morseQueueRef.current = morseQueueRef.current.filter(
      (item) => !item.authStatus && !item.isAuthRequest,
    );
    setPulses((prev) => prev.filter((p) => !p.authStatus && !p.isAuthRequest));
    setReturnPulses([]);
    setIsSubmitting(false);
    setInspectorReached(false);
    setPendingDecision(null);
    setButtonOutcome(null);
    processMorseQueue();
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting || isSubmittingRef.current) return;

    if (!email.trim()) {
      playUiButtonClick("toggle");
      triggerFieldAlert("email", "required");
      emailInputRef.current?.focus();
      return;
    }
    if (!password.trim()) {
      playUiButtonClick("toggle");
      triggerFieldAlert("password", "required");
      passwordInputRef.current?.focus();
      return;
    }

    playUiButtonClick("submit");
    const newRequestId = activeRequestIdRef.current + 1;
    activeRequestIdRef.current = newRequestId;

    // قفل synchronous برای جلوگیری از دوبار-submit شدن پیش از رندر React.
    isSubmittingRef.current = true;
    setStamp(null);
    setButtonOutcome(null);
    setInspectorReached(false);
    setIsSubmitting(true);

    // Stop creating/sending further Morse characters immediately. Keep the
    // currently emitted pulse and its timer alive so its animation completes.
    morseProductionStoppedRef.current = true;
    morseQueueRef.current = [];
    setInspectorFlashChar(null);

    inspectorRequestReachedRef.current = false;
    authResponseRef.current = null;
    authAbortControllerRef.current?.abort();
    const controller = new AbortController();
    authAbortControllerRef.current = controller;

    // Start authentication immediately; it is not queued behind Morse output.
    // The adapter currently simulates the server and can later be replaced by fetch().
    void authenticateLogin(
      { email: email.trim(), password },
      controller.signal,
    )
      .then(({ status }) => deliverAuthResponse(newRequestId, status))
      .catch((error: unknown) => {
        if (error instanceof Error && error.name === "AbortError") return;
        deliverAuthResponse(newRequestId, "denied");
      });

    // This pulse means only "request arrived at inspector". The response is
    // sent back separately after the auth service resolves.
    emitSingleMorsePulse({
      type: "dash",
      isAuthRequest: true,
      requestId: newRequestId,
    });
  };

  const wireStrokeColor = isNightShift ? "#5C584F" : "#111111";
  const checkboxStrokeColor = isNightShift
    ? rememberMe
      ? "#FFD400"
      : "#A1A1AA"
    : "#111111";

  return (
    <div
      dir="rtl"
      onMouseMove={(e) => {
        if (!isDesktopRef.current) return;
        mouseX.set(e.clientX - window.innerWidth / 2);
        mouseY.set(e.clientY - window.innerHeight / 2);
      }}
      onPointerDown={() => {
        if (!isMutedRef.current) getAudioContext();
      }}
      className={`utl-root ${isNightShift ? "utl-root--night utl-night" : ""}`}
    >
      <FullScreenSweep sweep={pageSweep} />

      <motion.div
        key={`page-sweep-lean-${pageSweep?.id ?? 0}`}
        animate={
          pageSweep?.status === "verified"
            ? { y: [0, 8, -2, 0], scale: [1, 0.992, 1.004, 1] }
            : { y: 0, scale: 1 }
        }
        transition={{ duration: 0.95, ease: [0.22, 1, 0.36, 1] }}
        className="utl-page-lean-wrapper"
        style={{
          transformOrigin: pageSweep
            ? `${pageSweep.x}px ${pageSweep.y}px`
            : "center center",
        }}
      >
        <motion.div
          animate={{ backgroundPosition: ["0px 0px", "28px 28px"] }}
          transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
          className="utl-dot-pattern"
        />

        {isDesktopLayout && (
          <TelegraphStage
            wireStrokeColor={wireStrokeColor}
            farLayerX={farLayerX}
            farLayerY={farLayerY}
            nearLayerX={nearLayerX}
            nearLayerY={nearLayerY}
            birds={birds}
            onBirdComplete={handleBirdComplete}
            pulses={pulses}
            onPulseComplete={handlePulseComplete}
            returnPulses={returnPulses}
            onReturnPulseComplete={handleReturnPulseComplete}
            isTapping={isTapping}
            inspectorSpriteSrc={inspectorSpriteSrc}
            inspectorFlashChar={inspectorFlashChar}
            autofillMode={autofillMode}
            showPassword={showPassword}
          />
        )}

        <main className="utl-main">
          <motion.div
            key={cardShakeKey}
            animate={
              cardShakeKey > 0 ? { x: [0, -10, 10, -7, 7, -3, 3, 0] } : { x: 0 }
            }
            transition={{ duration: 0.38, ease: "easeInOut" }}
            className="utl-card-wrapper"
          >
            <div className="utl-card-logo-badge">
              {!logoFailed ? (
                <img
                  src={ASSETS.logo}
                  alt="لوگوی دانشگاه علوم و فنون مازندران"
                  className="utl-card-logo-img"
                  onError={() => setLogoFailed(true)}
                />
              ) : (
                <ShieldCheck size={30} color="#111111" />
              )}
            </div>

            <svg
              viewBox="0 0 36 36"
              fill="none"
              aria-hidden="true"
              className="utl-corner-sparks"
            >
              <path
                d="M6 12L4 3"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M16 16L22 7"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
              <path
                d="M22 25L32 21"
                stroke="#F5C800"
                strokeWidth="4.2"
                strokeLinecap="round"
              />
            </svg>

            <AnimatePresence>
              {stamp && (
                <motion.div
                  key={stamp.id}
                  initial={{ scale: 2.3, rotate: -26, opacity: 0 }}
                  animate={{ scale: 1, rotate: -12, opacity: 1 }}
                  exit={{ scale: 0.85, opacity: 0 }}
                  transition={{ type: "spring", stiffness: 420, damping: 22 }}
                  className={`utl-stamp ${
                    stamp.status === "verified"
                      ? "utl-stamp--verified"
                      : "utl-stamp--denied"
                  }`}
                >
                  <div className="utl-stamp-inner">
                    <span className="utl-stamp-fa">
                      {stamp.status === "verified" ? "تأیید شد" : "عدم تطابق"}
                    </span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="utl-card">
              <div className="utl-card-banner">
                <button
                  type="button"
                  onClick={toggleMute}
                  title={isMuted ? "روشن کردن صدا" : "قطع کردن صدا"}
                  aria-label="قطع و وصل صدای برنامه"
                  className="utl-sound-badge"
                >
                  {isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
                  <span>{isMuted ? "بی‌صدا" : "صدا: روشن"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playUiButtonClick("toggle");
                    onToggleNightShift();
                  }}
                  title={isNightShift ? "حالت روز" : "حالت شب"}
                  aria-label="تغییر حالت شب و روز"
                  className="utl-theme-btn"
                >
                  {isNightShift ? <Sun size={13} /> : <Moon size={13} />}
                  <span>{isNightShift ? "روز" : "شب"}</span>
                </button>

                <h1 className="utl-card-title">دانشگاه علوم و فنون مازندران</h1>
                <p className="utl-card-subtitle">ustmb • university webmail</p>
              </div>

              <div className="utl-morse-ticker" aria-live="polite">
                <span className="utl-ticker-tag">
                  <span
                    className={`utl-ticker-led ${
                      isTapping ? "utl-ticker-led--active" : ""
                    }`}
                  />
                  <span>نوار مورس</span>
                </span>

                <div dir="ltr" className="utl-ticker-stream">
                  {morseTapeInfo.mode === "revealed-password" ? (
                    <span className="utl-ticker-revealed">
                      {morseTapeInfo.text}
                    </span>
                  ) : (
                    <span
                      key={morseTapeInfo.text}
                      className={
                        morseTapeInfo.mode === "template"
                          ? undefined
                          : "utl-ticker-typing"
                      }
                    >
                      {morseTapeInfo.mode === "template"
                        ? morseTapeInfo.text
                        : Array.from(morseTapeInfo.text).map((symbol, index) =>
                            symbol === " " ? (
                              <React.Fragment key={index}>{" "}</React.Fragment>
                            ) : (
                              <span
                                key={index}
                                className="utl-ticker-symbol"
                                style={{ animationDelay: `${Math.min(index, 22) * 14}ms` }}
                              >
                                {symbol}
                              </span>
                            ),
                          )}
                    </span>
                  )}
                </div>
              </div>

              <form onSubmit={handleSubmit} noValidate className="utl-form">
                <div className="utl-form-heading">ورود به حساب کاربری</div>

                <div className="utl-field-group">
                  <FloatingInput
                    inputRef={emailInputRef}
                    label="نام کاربری / ایمیل دانشگاهی"
                    value={email}
                    type="email"
                    autoComplete="username"
                    disabled={isSubmitting || buttonOutcome === "verified"}
                    isFocused={activeField === "email"}
                    hasWarning={fieldAlert?.field === "email"}
                    icon={<User className="utl-input-icon" />}
                    onFocus={() => setActiveField("email")}
                    onBlur={() => setActiveField(null)}
                    onChange={(e) => {
                      if (isSubmittingRef.current) return;
                      const rawValue = e.target.value;
                      const hasPersian = containsPersianScript(rawValue);
                      const sanitizedValue = stripPersianScript(rawValue);

                      if (hasPersian) triggerFieldAlert("email", "persian");
                      else if (sanitizedValue.trim().length > 0)
                        clearFieldAlertFor("email");

                      const isAutofill = isAutocompleteLikeChange(
                        e,
                        email,
                        sanitizedValue,
                      );
                      const typed = isActualCharacterTyped(
                        e,
                        email,
                        sanitizedValue,
                      );
                      const lastChar = sanitizedValue.slice(-1);

                      setEmail(sanitizedValue);
                      if (stamp) setStamp(null);
                      if (buttonOutcome) setButtonOutcome(null);
                      if (isSubmitting) cancelPendingVerification();

                      if (isAutofill) {
                        enqueueDecoyAutofillMorse("email", sanitizedValue);
                      } else if (typed && lastChar) {
                        enqueueTypedCharacter(
                          lastChar,
                          "email",
                          Math.max(0, sanitizedValue.length - 1),
                        );
                      }
                    }}
                  />

                  <AnimatePresence>
                    {fieldAlert?.field === "email" && (
                      <motion.div
                        key="email-field-alert"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.2 }}
                        role="alert"
                      >
                        <motion.div
                          animate={emailAlertControls}
                          className={`utl-lang-alert ${
                            fieldAlert.kind === "required"
                              ? "utl-lang-alert--error"
                              : ""
                          }`}
                        >
                          <span className="utl-lang-alert-content">
                            <AlertTriangle size={14} />
                            <span>
                              {fieldAlert.kind === "required"
                                ? "لطفاً نام کاربری یا ایمیل دانشگاهی را وارد کنید"
                                : "کیبورد فارسی فعال است؛ لطفاً به انگلیسی تغییر دهید"}
                            </span>
                          </span>
                          <span className="utl-lang-keycap">
                            {fieldAlert.kind === "required" ? "!" : "فا"}
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="utl-field-group">
                  <FloatingInput
                    inputRef={passwordInputRef}
                    label="رمز عبور"
                    value={password}
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    disabled={isSubmitting || buttonOutcome === "verified"}
                    isFocused={activeField === "password"}
                    hasWarning={fieldAlert?.field === "password"}
                    icon={<Lock className="utl-input-icon" />}
                    trailingAction={
                      <button
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => {
                          playUiButtonClick("default");
                          setShowPassword((prev) => !prev);
                        }}
                        title={
                          showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                        }
                        aria-label={
                          showPassword ? "مخفی کردن رمز عبور" : "نمایش رمز عبور"
                        }
                        className="utl-password-toggle"
                      >
                        {showPassword ? (
                          <EyeOff size={17} />
                        ) : (
                          <Eye size={17} />
                        )}
                      </button>
                    }
                    onFocus={() => setActiveField("password")}
                    onBlur={() => setActiveField(null)}
                    onChange={(e) => {
                      if (isSubmittingRef.current) return;
                      const rawValue = e.target.value;
                      const hasPersian = containsPersianScript(rawValue);
                      const sanitizedValue = stripPersianScript(rawValue);

                      if (hasPersian) triggerFieldAlert("password", "persian");
                      else if (sanitizedValue.trim().length > 0)
                        clearFieldAlertFor("password");

                      const isAutofill = isAutocompleteLikeChange(
                        e,
                        password,
                        sanitizedValue,
                      );
                      const typed = isActualCharacterTyped(
                        e,
                        password,
                        sanitizedValue,
                      );
                      const lastChar = sanitizedValue.slice(-1);

                      setPassword(sanitizedValue);
                      if (stamp) setStamp(null);
                      if (buttonOutcome) setButtonOutcome(null);
                      if (isSubmitting) cancelPendingVerification();

                      if (isAutofill) {
                        enqueueDecoyAutofillMorse("password", sanitizedValue);
                      } else if (typed && lastChar) {
                        enqueueTypedCharacter(
                          lastChar,
                          "password",
                          Math.max(0, sanitizedValue.length - 1),
                        );
                      }
                    }}
                  />

                  <AnimatePresence>
                    {fieldAlert?.field === "password" && (
                      <motion.div
                        key="password-field-alert"
                        initial={{ opacity: 0, y: -6, scale: 0.97 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -4, scale: 0.97 }}
                        transition={{ duration: 0.2 }}
                        role="alert"
                      >
                        <motion.div
                          animate={passwordAlertControls}
                          className={`utl-lang-alert ${
                            fieldAlert.kind === "required"
                              ? "utl-lang-alert--error"
                              : ""
                          }`}
                        >
                          <span className="utl-lang-alert-content">
                            <AlertTriangle size={14} />
                            <span>
                              {fieldAlert.kind === "required"
                                ? "لطفاً رمز عبور خود را وارد کنید"
                                : "کیبورد فارسی فعال است؛ لطفاً به انگلیسی تغییر دهید"}
                            </span>
                          </span>
                          <span className="utl-lang-keycap">
                            {fieldAlert.kind === "required" ? "!" : "فا"}
                          </span>
                        </motion.div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                <div className="utl-options-row">
                  <label className="utl-checkbox-label">
                    <input
                      type="checkbox"
                      checked={rememberMe}
                      onChange={(e) => {
                        playUiButtonClick("toggle");
                        setRememberMe(e.target.checked);
                      }}
                      className="utl-sr-checkbox"
                    />
                    <LoginStrokeCheckbox
                      checked={rememberMe}
                      color={checkboxStrokeColor}
                      size={18}
                      duration={0.45}
                    />
                    <span>مرا به خاطر بسپار</span>
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      playUiButtonClick("default");
                      setShowResetInfo((prev) => !prev);
                    }}
                    className="utl-link-btn"
                  >
                    فراموشی رمز عبور؟
                  </button>
                </div>

                <AnimatePresence>
                  {showResetInfo && (
                    <motion.div
                      initial={{ opacity: 0, y: -4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.16 }}
                      className="utl-reset-notice"
                    >
                      <span>
                        برای بازیابی رمز، با شماره‌دانشجویی به دفتر فناوری
                        اطلاعات مراجعه کنید.
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          playUiButtonClick("default");
                          setShowResetInfo(false);
                        }}
                        className="utl-reset-close"
                      >
                        ×
                      </button>
                    </motion.div>
                  )}
                </AnimatePresence>

                <GlassSubmitButton
                  buttonRef={submitButtonRef}
                  isSubmitting={isSubmitting}
                  outcome={buttonOutcome}
                  isNightShift={isNightShift}
                />
              </form>
            </div>
          </motion.div>
        </main>
      </motion.div>
    </div>
  );
};
