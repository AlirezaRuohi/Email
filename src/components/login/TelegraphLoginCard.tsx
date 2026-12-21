import React, { useState, useRef, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { Eye, EyeOff, Lock, User, Send, ShieldCheck } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

export type InspectorVisualState =
  | "idle"
  | "inspecting"
  | "approved"
  | "rejected";

interface InspectorAssets {
  idle: string;
  inspecting: string;
  approved: string;
  rejected: string;
}

interface TelegraphLoginCardProps {
  onLoginSuccess: (username: string) => void;
  inspectorImages?: Partial<InspectorAssets>;
  isMuted?: boolean;
}

const MORSE_MAP: Record<string, string> = {
  a: ".-",
  b: "-...",
  c: "-.-.",
  d: "-..",
  e: ".",
  f: "..-.",
  g: "--.",
  h: "....",
  i: "..",
  j: ".---",
  k: "-.-",
  l: ".-..",
  m: "--",
  n: "-.",
  o: "---",
  p: ".--.",
  q: "--.-",
  r: ".-.",
  s: "...",
  t: "-",
  u: "..-",
  v: "...-",
  w: ".--",
  x: "-..-",
  y: "-.--",
  z: "--..",
  "0": "-----",
  "1": ".----",
  "2": "..---",
  "3": "...--",
  "4": "....-",
  "5": ".....",
  "6": "-....",
  "7": "--...",
  "8": "---..",
  "9": "----.",
};

function encodeCharToMorse(ch: string): string {
  const lower = ch.toLowerCase();
  if (MORSE_MAP[lower]) return MORSE_MAP[lower];
  const code = ch.charCodeAt(0);
  return code % 2 === 0 ? ".-." : "-.-";
}

export const TelegraphLoginCard: React.FC<TelegraphLoginCardProps> = ({
  onLoginSuccess,
  inspectorImages,
  isMuted = false,
}) => {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  // وضعیت‌های تلگراف و مخابره متن
  const [morseStream, setMorseStream] = useState<string>("");
  const [isKeyPressed, setIsKeyPressed] = useState(false);
  const [telegraphHalted, setTelegraphHalted] = useState(false);

  // وضعیت ارسال درخواست و قفل شدن تصویر بازرس تا لحظه رسیدن بسته
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [dispatchInTransit, setDispatchInTransit] = useState(false);
  const [arrivedAtInspector, setArrivedAtInspector] = useState(false);
  const [inspectorState, setInspectorState] =
    useState<InspectorVisualState>("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // صف کاراکترهای عقب‌مانده تلگراف و تایمرهای فعال
  const pendingCharsRef = useRef<string[]>([]);
  const telegraphTimerRef = useRef<number | null>(null);
  const transitTimerRef = useRef<number | null>(null);
  const verifyTimerRef = useRef<number | null>(null);
  const isSubmittingRef = useRef(false);

  const clearAllTimers = useCallback(() => {
    if (telegraphTimerRef.current !== null) {
      window.clearTimeout(telegraphTimerRef.current);
      telegraphTimerRef.current = null;
    }
    if (transitTimerRef.current !== null) {
      window.clearTimeout(transitTimerRef.current);
      transitTimerRef.current = null;
    }
    if (verifyTimerRef.current !== null) {
      window.clearTimeout(verifyTimerRef.current);
      verifyTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    return () => clearAllTimers();
  }, [clearAllTimers]);

  // The pump schedules itself; keep it in a ref so the timer does not read a
  // binding that is still being initialised.
  const pumpTelegraphQueueRef = useRef<() => void>(() => {});

  // پردازش گام‌به‌گام صف کاراکترهای تلگراف (فقط تا زمانی که دکمه تایید/ورود زده نشده)
  const pumpTelegraphQueue = useCallback(() => {
    if (isSubmittingRef.current) {
      pendingCharsRef.current = [];
      setIsKeyPressed(false);
      return;
    }

    const nextChar = pendingCharsRef.current.shift();
    if (!nextChar) {
      telegraphTimerRef.current = null;
      setIsKeyPressed(false);
      return;
    }

    const pattern = encodeCharToMorse(nextChar);
    setIsKeyPressed(true);
    playActivitySound("nav-switch", isMuted);
    setMorseStream((prev) => `${prev} ${pattern}`.trim().slice(-42));

    telegraphTimerRef.current = window.setTimeout(() => {
      setIsKeyPressed(false);
      if (isSubmittingRef.current) {
        pendingCharsRef.current = [];
        telegraphTimerRef.current = null;
        return;
      }
      telegraphTimerRef.current = window.setTimeout(
        () => pumpTelegraphQueueRef.current(),
        120,
      );
    }, 95);
  }, [isMuted]);

  useEffect(() => {
    pumpTelegraphQueueRef.current = pumpTelegraphQueue;
  }, [pumpTelegraphQueue]);

  const enqueueTextForTelegraph = (newChar: string, isSecret: boolean) => {
    if (isSubmittingRef.current) return;
    const effectiveChar = isSecret
      ? String.fromCharCode(65 + Math.floor(Math.random() * 26))
      : newChar;
    pendingCharsRef.current.push(effectiveChar);
    if (telegraphTimerRef.current === null) {
      pumpTelegraphQueue();
    }
  };

  const handleUsernameChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    const val = e.target.value;
    if (val.length > username.length) {
      enqueueTextForTelegraph(val.slice(-1), false);
    }
    setUsername(val);
    setErrorMessage(null);
  };

  const handlePasswordChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (isSubmitting) return;
    const val = e.target.value;
    if (val.length > password.length) {
      enqueueTextForTelegraph(val.slice(-1), !showPassword);
    }
    setPassword(val);
    setErrorMessage(null);
  };

  // کلیک روی دکمه تایید/ورود:
  // ۱. توقف فوری ادامه مخابره متن عقب‌مانده
  // ۲. قفل شدن فوری دکمه ورود (disabled)
  // ۳. ارسال درخواست ثبت به سمت بازرس بدون تغییر زودهنگام عکس بازرس
  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmittingRef.current) return;

    if (!username.trim() || !password.trim()) {
      setErrorMessage("لطفاً شناسه کاربری و گذرواژه را وارد کنید.");
      return;
    }

    // ۱) توقف کامل تلگراف متن و تخلیه صف کاراکترهای عقب‌مانده
    isSubmittingRef.current = true;
    if (telegraphTimerRef.current !== null) {
      window.clearTimeout(telegraphTimerRef.current);
      telegraphTimerRef.current = null;
    }
    pendingCharsRef.current = [];
    setIsKeyPressed(false);
    setTelegraphHalted(true);

    // ۲) غیرفعال شدن فوری دکمه ورود و ارسال درخواست ثبت
    setIsSubmitting(true);
    setDispatchInTransit(true);
    setArrivedAtInspector(false);
    setErrorMessage(null);

    // بازرس تا زمان رسیدن درخواست در حالت قبلی (idle) باقی می‌ماند
    setInspectorState("idle");
    setMorseStream("• — •  [درخواست ثبت ارسال شد]");
    playActivitySound("send-mail", isMuted);

    // ۳) شبیه‌سازی مسیر رسیدن بسته درخواست از تلگراف به بازرس (1200ms)
    transitTimerRef.current = window.setTimeout(() => {
      // اکنون درخواست به بازرس رسیده است -> تغییر تصویر بازرس به حالت بررسی
      setDispatchInTransit(false);
      setArrivedAtInspector(true);
      setInspectorState("inspecting");
      playActivitySound("archive-item", isMuted);

      // ۴) بررسی نهایی بازرس
      verifyTimerRef.current = window.setTimeout(() => {
        const isValid = password.trim().length >= 4;
        if (isValid) {
          setInspectorState("approved");
          playActivitySound("star-on", isMuted);
          window.setTimeout(() => {
            onLoginSuccess(username.trim());
          }, 550);
        } else {
          setInspectorState("rejected");
          setErrorMessage("اطلاعات ورود توسط بازرس تأیید نشد.");
          // بازگرداندن امکان تلاش مجدد در صورت خطا
          isSubmittingRef.current = false;
          setIsSubmitting(false);
          setTelegraphHalted(false);
          setArrivedAtInspector(false);
        }
      }, 950);
    }, 1200);
  };

  // انتخاب تصویر بازرس فقط بر اساس وضعیت تاییدشده پس از رسیدن درخواست
  const currentInspectorSrc = inspectorImages?.[inspectorState];

  return (
    <form onSubmit={handleSubmit} className="ustmb-login-card" dir="rtl">
      {/* بخش بازرس تلگراف: تصویر تا قبل از رسیدن درخواست ثابت (idle) می‌ماند */}
      <div className="ustmb-inspector-stage">
        <div
          className={`ustmb-inspector-frame ustmb-inspector-frame--${inspectorState}`}
        >
          {currentInspectorSrc ? (
            <img
              src={currentInspectorSrc}
              alt="بازرس تلگراف دانشگاه"
              className="ustmb-inspector-img"
            />
          ) : (
            <div className="ustmb-inspector-badge-fallback">
              <ShieldCheck size={28} />
            </div>
          )}
        </div>

        <div className="ustmb-inspector-status-text">
          {!isSubmitting && "بازرس در انتظار دریافت درخواست"}
          {isSubmitting &&
            !arrivedAtInspector &&
            "درخواست در مسیر انتقال به بازرس..."}
          {arrivedAtInspector &&
            inspectorState === "inspecting" &&
            "درخواست به بازرس رسید • در حال بررسی..."}
          {arrivedAtInspector &&
            inspectorState === "approved" &&
            "درخواست تأیید شد • خوش آمدید"}
          {inspectorState === "rejected" && "درخواست رد شد"}
        </div>

        {/* مسیر حرکت بسته درخواست ثبت به سمت بازرس */}
        <div className="ustmb-dispatch-wire">
          <motion.div
            className="ustmb-dispatch-packet"
            initial={false}
            animate={{
              x: dispatchInTransit ? ["0%", "-100%"] : "0%",
              opacity: dispatchInTransit ? 1 : 0,
            }}
            transition={{ duration: 1.15, ease: "easeInOut" }}
          />
        </div>
      </div>

      {/* نوار مورس و وضعیت توقف فوری هنگام تایید */}
      <div
        className={`ustmb-morse-bar ${
          telegraphHalted ? "ustmb-morse-bar--halted" : ""
        }`}
      >
        <span
          className={`ustmb-morse-lamp ${
            isKeyPressed ? "ustmb-morse-lamp--on" : ""
          }`}
        />
        <span className="ustmb-morse-code">
          {morseStream || "آماده مخابره کد مورس..."}
        </span>
      </div>

      {/* فیلد نام کاربری */}
      <label className="ustmb-field-group">
        <span className="ustmb-field-label">شناسه دانشجویی / سازمانی</span>
        <div className="ustmb-input-wrap">
          <User size={16} className="ustmb-input-icon" />
          <input
            type="text"
            value={username}
            onChange={handleUsernameChange}
            disabled={isSubmitting}
            placeholder="مثلاً: 40123456"
            className="ustmb-input"
          />
        </div>
      </label>

      {/* فیلد گذرواژه */}
      <label className="ustmb-field-group">
        <span className="ustmb-field-label">گذرواژه سامانه</span>
        <div className="ustmb-input-wrap">
          <Lock size={16} className="ustmb-input-icon" />
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={handlePasswordChange}
            disabled={isSubmitting}
            placeholder="••••••••"
            className="ustmb-input"
          />
          <button
            type="button"
            disabled={isSubmitting}
            onClick={() => setShowPassword((prev) => !prev)}
            className="ustmb-eye-btn"
            aria-label="تغییر نمایش گذرواژه"
          >
            {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
          </button>
        </div>
      </label>

      {errorMessage && (
        <div className="ustmb-login-error" role="alert">
          {errorMessage}
        </div>
      )}

      {/* دکمه ورود: بلافاصله پس از کلیک disabled می‌شود */}
      <button
        type="submit"
        disabled={isSubmitting}
        aria-disabled={isSubmitting}
        className={`ustmb-login-submit ${
          isSubmitting ? "ustmb-login-submit--disabled" : ""
        }`}
      >
        <Send size={16} />
        <span>
          {!isSubmitting && "تأیید و ورود به سامانه"}
          {isSubmitting &&
            !arrivedAtInspector &&
            "در حال ارسال درخواست ثبت..."}
          {arrivedAtInspector &&
            inspectorState === "inspecting" &&
            "در حال بررسی بازرس..."}
          {arrivedAtInspector &&
            inspectorState === "approved" &&
            "ورود تأیید شد"}
        </span>
      </button>
    </form>
  );
};