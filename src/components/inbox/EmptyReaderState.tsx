
import React, { useEffect, useRef } from "react";
import lottie from "lottie-web";
import emailEquilibrium from "../../assets/email-equilibrium.json";
import messageSent from "../../assets/message-sent.json";
import { PenSquare, MailOpen, Inbox } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

interface EmptyReaderStateProps {
  hasMessages?: boolean;
  onComposeClick?: (origin?: { x: number; y: number }) => void;
  isMuted?: boolean;
}

export const EmptyReaderState: React.FC<EmptyReaderStateProps> = ({
  hasMessages = true,
  onComposeClick,
  isMuted = false,
}) => {
  const animationContainer = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const container = animationContainer.current;

    if (!container) return;

    const animation = lottie.loadAnimation({
      container,
      renderer: "svg",
      loop: true,
      autoplay: true,
      animationData: hasMessages ? messageSent : emailEquilibrium,
    });

    return () => {
      animation.destroy();
    };
  }, [hasMessages]);

  return (
    <div className="m01-reader-empty">
      <div
        className="m01-empty-visual-wrap"
        aria-hidden="true"
      >
        <div
          ref={animationContainer}
          className="m01-empty-lottie"
          style={{
            width: "100%",
            height: "100%",
          }}
        />
      </div>

      <div className="m01-empty-texts">
        <div className="m01-empty-status-badge">
          {hasMessages ? (
            <MailOpen size={13} />
          ) : (
            <Inbox size={13} />
          )}

          <span>
            {hasMessages ? "آماده مطالعه" : "فهرست خالی است"}
          </span>
        </div>

        <h3 className="m01-empty-title">
          {hasMessages
            ? "مکاتبه‌ای را از فهرست انتخاب کنید"
            : "هیچ مکاتبه‌ای در این بخش وجود ندارد"}
        </h3>

        <p className="m01-empty-desc">
          {hasMessages
            ? "برای مطالعه متن کامل نامه، مشاهده وضعیت تأیید و دریافت فایل‌های پیوست، روی یکی از مکاتبات موجود در ستون فهرست کلیک کنید."
            : "در حال حاضر مکاتبه‌ای در این پوشه یا مطابق با عبارت جست‌وجوشده یافت نشد. می‌توانید یک مکاتبه جدید ایجاد کنید."}
        </p>
      </div>

      {!hasMessages && onComposeClick && (
        <button
          type="button"
          onClick={(event) => {
            playActivitySound("compose-open", isMuted);
            const rect = event.currentTarget.getBoundingClientRect();
            onComposeClick({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
          }}
          className="m01-empty-cta-btn"
        >
          <PenSquare size={16} />
          <span>نگارش مکاتبه جدید</span>
        </button>
      )}
    </div>
  );
};
