import React, { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mail, FileEdit, CheckCircle2, Send, Building2 } from "lucide-react";

type CourierStep = "delivering" | "reading" | "writing" | "dispatching";

const STEP_META: Record<
  CourierStep,
  { badge: string; desc: string }
> = {
  delivering: {
    badge: "مرحله ۰۱ • تحویل پیک",
    desc: "پیک نامه را از دبیرخانه تحویل گرفت و به گیرنده می‌رساند...",
  },
  reading: {
    badge: "مرحله ۰۲ • مطالعه متن",
    desc: "گیرنده در حال بررسی و مطالعه متن مکاتبه است...",
  },
  writing: {
    badge: "مرحله ۰۳ • نگارش پاسخ",
    desc: "نگارش پاسخ رسمی و ثبت مُهر تأیید...",
  },
  dispatching: {
    badge: "مرحله ۰۴ • ارسال مجدد",
    desc: "پیک دوان‌دوان پاسخ را به واحد مقصد می‌رساند...",
  },
};

export const CourierLoopStage: React.FC = () => {
  const [step, setStep] = useState<CourierStep>("delivering");
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const sequence: CourierStep[] = [
      "delivering",
      "reading",
      "writing",
      "dispatching",
    ];
    let idx = 0;

    const timer = setInterval(() => {
      idx = (idx + 1) % sequence.length;
      setStep(sequence[idx]);
      if (idx === 0) setCycle((c) => c + 1);
    }, 2800);

    return () => clearInterval(timer);
  }, []);

  const envelopeLeft =
    step === "delivering"
      ? "18%"
      : step === "reading" || step === "writing"
      ? "50%"
      : "84%";

  return (
    <div className="m01-courier-bar" aria-live="polite">
      <div className="m01-courier-status">
        <span className="m01-courier-live-dot" />
        <span className="m01-courier-step-pill">{STEP_META[step].badge}</span>
        <AnimatePresence mode="wait">
          <motion.span
            key={`${step}-${cycle}`}
            initial={{ opacity: 0, y: 3 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -3 }}
            transition={{ duration: 0.2 }}
            className="m01-courier-desc"
          >
            {STEP_META[step].desc}
          </motion.span>
        </AnimatePresence>
      </div>

      {/* مسیر تراز افقی حلقه بی‌نهایت پیک */}
      <div className="m01-courier-track">
        <div className="m01-track-node">
          <Send size={13} />
          <span>دبیرخانه</span>
        </div>

        <div className="m01-track-rail">
          <div className="m01-track-center-node">
            <FileEdit size={13} />
            <span>بررسی گیرنده</span>
          </div>

          <motion.div
            className="m01-courier-runner"
            animate={{ left: envelopeLeft }}
            transition={{ duration: 1.1, ease: "easeInOut" }}
          >
            <motion.div
              animate={
                step === "delivering" || step === "dispatching"
                  ? { y: [0, -3, 0] }
                  : { y: 0 }
              }
              transition={{ duration: 0.3, repeat: Infinity }}
              className="m01-courier-envelope"
            >
              {step === "dispatching" ? (
                <CheckCircle2 size={13} />
              ) : (
                <Mail size={13} />
              )}
            </motion.div>
          </motion.div>
        </div>

        <div className="m01-track-node">
          <Building2 size={13} />
          <span>واحد مقصد</span>
        </div>
      </div>
    </div>
  );
};