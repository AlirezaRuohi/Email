import React from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Star,
  Zap,
  FileText,
  FileSpreadsheet,
  Download,
  Eye,
  Reply,
  ReplyAll,
  Forward,
  Printer,
  Tag,
} from "lucide-react";
import type { MailMessage } from "../../types/mail";
import { EmptyReaderState } from "./EmptyReaderState";


const WordTargetText: React.FC<{
  text: string;
  className: string;
  enabled: boolean;
}> = ({ text, className, enabled }) => {
  const [cursor, setCursor] = React.useState<{
    x: number; y: number; width: number; height: number; targeted: boolean; visible: boolean;
  }>({ x: 0, y: 0, width: 30, height: 30, targeted: false, visible: false });
  const lineRef = React.useRef<HTMLParagraphElement>(null);
  const parts = text.split(/(\\s+)/);

  const handlePointerMove = (event: React.PointerEvent<HTMLParagraphElement>) => {
    if (!enabled || event.pointerType === "touch" || !lineRef.current) return;
    const bounds = lineRef.current.getBoundingClientRect();
    setCursor((current) => current.targeted ? { ...current, visible: true } : {
      ...current,
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      visible: true,
    });
  };

  const handleWordEnter = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (!enabled || event.pointerType === "touch" || !lineRef.current) return;
    const lineBounds = lineRef.current.getBoundingClientRect();
    const wordBounds = event.currentTarget.getBoundingClientRect();
    setCursor({
      x: wordBounds.left - lineBounds.left + wordBounds.width / 2,
      y: wordBounds.top - lineBounds.top + wordBounds.height / 2,
      width: Math.max(24, wordBounds.width + 14),
      height: Math.max(24, wordBounds.height + 10),
      targeted: true,
      visible: true,
    });
  };

  const handleWordLeave = (event: React.PointerEvent<HTMLSpanElement>) => {
    if (!lineRef.current) return;
    const bounds = lineRef.current.getBoundingClientRect();
    setCursor((current) => ({
      ...current,
      x: event.clientX - bounds.left,
      y: event.clientY - bounds.top,
      width: 30,
      height: 30,
      targeted: false,
    }));
  };

  if (!enabled) return <p className={className}>{text}</p>;

  return (
    <p
      ref={lineRef}
      className={`${className} m01-target-cursor-line`}
      onPointerMove={handlePointerMove}
      onPointerLeave={() => setCursor((current) => ({ ...current, visible: false, targeted: false }))}
    >
      {parts.map((part, index) => (
        /^\\s+$/.test(part) ? (
          <React.Fragment key={index}>{part}</React.Fragment>
        ) : (
          <span
            key={index}
            className="m01-target-cursor-word"
            onPointerEnter={handleWordEnter}
            onPointerLeave={handleWordLeave}
          >
            {part}
          </span>
        )
      ))}
      <motion.span
        aria-hidden="true"
        className={`m01-target-cursor-reticle ${cursor.targeted ? "is-targeted" : ""} ${cursor.visible ? "is-visible" : ""}`}
        animate={{
          x: cursor.x - cursor.width / 2,
          y: cursor.y - cursor.height / 2,
          width: cursor.width,
          height: cursor.height,
          rotate: cursor.targeted ? 0 : 0,
          opacity: cursor.visible ? 1 : 0,
          scale: cursor.targeted ? 1 : 0.9,
        }}
        transition={{ type: "spring", stiffness: 420, damping: 30, mass: 0.55 }}
      >
        <span className="m01-target-cursor-dot" />
      </motion.span>
    </p>
  );
};

interface MessageReaderProps {
  message: MailMessage | undefined;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onActionFeedback: (actionLabel: string) => void;
  onComposeClick?: () => void;
  hasMessages?: boolean;
  wordTargetEnabled?: boolean;
}

export const MessageReader: React.FC<MessageReaderProps> = ({
  message,
  onToggleStar,
  onActionFeedback,
  onComposeClick,
  hasMessages = false,
  wordTargetEnabled = false,
}) => {
  if (!message) {
    return (
      <section className="m01-reader-column">
        <EmptyReaderState hasMessages={hasMessages} onComposeClick={onComposeClick} />
      </section>
    );
  }

  const department = message.senderDepartment ?? message.senderDept ?? "";
  const code = message.letterCode ?? message.letterNumber ?? "";
  const greeting = message.greeting ?? message.bodyGreeting ?? "";
  const signature = message.signature ?? message.bodySignOff ?? "";

  return (
    <section className="m01-reader-column">
      {/* هدر فرستنده */}
      <div className="m01-reader-header">
        <div className="m01-reader-sender-info">
          <div className="m01-reader-avatar">{message.senderInitials}</div>
          <div>
            <div className="m01-reader-sender-name">
              {message.senderName} — {department}
            </div>
            <div className="m01-reader-meta">
              شماره مکاتبه: {code} • {message.timestamp}
            </div>
          </div>
        </div>

        <div className="m01-reader-badges">
          {message.isHighPriority && (
            <span className="m01-priority-pill">
              <Zap size={12} />
              <span>اولویت بالا</span>
            </span>
          )}
          <button
            type="button"
            onClick={(e) => onToggleStar(message.id, e)}
            className="m01-star-btn"
            aria-label="نشان کردن نامه"
          >
            <Star
              size={17}
              fill={message.isStarred ? "#FFD400" : "none"}
              color={message.isStarred ? "#111111" : "#6B7280"}
            />
          </button>
        </div>
      </div>

      {/* بدنه اصلی: تیتر -> باکس متن پیام (اسکرول‌خور) -> لیست پیوست‌ها (اسکرول وقتی بیش از ۲ تا باشد) */}
      <AnimatePresence mode="wait">
        <motion.div
          key={message.id}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="m01-reader-body-wrap"
        >
          <h2 className="m01-reader-subject">{message.subject}</h2>

          {/* باکس پیام با اسکرول اختصاصی در صورت طولانی شدن */}
          <div className="m01-letter-grid-box m01-custom-scroll">
            <WordTargetText text={greeting} className="m01-letter-greeting" enabled={wordTargetEnabled} />
            {message.bodyParagraphs.map((para, idx) => (
              <WordTargetText
                key={idx}
                text={para}
                className="m01-letter-paragraph"
                enabled={wordTargetEnabled}
              />
            ))}
            <WordTargetText text={signature} className="m01-letter-signature" enabled={wordTargetEnabled} />
          </div>

          {/* کارت‌های پیوست: نمایش تا ۲ کارت و فعال شدن اسکرول برای بیش از ۲ کارت */}
          {message.attachments.length > 0 && (
            <div
              className={`m01-attachments-list m01-custom-scroll ${
                message.attachments.length > 2
                  ? "m01-attachments-list--scrollable"
                  : ""
              }`}
            >
              {message.attachments.map((att) => (
                <div key={att.id} className="m01-attachment-card">
                  <div className="m01-att-right">
                    <span
                      className={`m01-att-icon ${
                        att.type === "xlsx"
                          ? "m01-att-icon--green"
                          : "m01-att-icon--red"
                      }`}
                    >
                      {att.type === "xlsx" ? (
                        <FileSpreadsheet size={16} />
                      ) : (
                        <FileText size={16} />
                      )}
                    </span>
                    <span className="m01-att-name">{att.name}</span>
                  </div>

                  <div className="m01-att-left">
                    {att.type === "pdf" && (
                      <>
                        <button
                          type="button"
                          onClick={() => onActionFeedback(`دانلود ${att.name}`)}
                          className="m01-btn-download"
                        >
                          <Download size={13} />
                          <span>دانلود</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            onActionFeedback(`پیش‌نمایش ${att.name}`)
                          }
                          className="m01-btn-preview"
                        >
                          <Eye size={13} />
                          <span>پیش‌نمایش</span>
                        </button>
                      </>
                    )}
                    <span className="m01-att-size">({att.size})</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* دکمه‌های اقدام پایین نامه */}
      <div className="m01-reader-footer">
        <button
          type="button"
          onClick={() => onActionFeedback("پاسخ به فرستنده")}
          className="m01-footer-btn"
        >
          <Reply size={14} />
          <span>پاسخ</span>
        </button>
        <button
          type="button"
          onClick={() => onActionFeedback("پاسخ به همه")}
          className="m01-footer-btn"
        >
          <ReplyAll size={14} />
          <span>پاسخ به همه</span>
        </button>
        <button
          type="button"
          onClick={() => onActionFeedback("ارجاع نامه")}
          className="m01-footer-btn"
        >
          <Forward size={14} />
          <span>ارجاع</span>
        </button>
        <button
          type="button"
          onClick={() => window.print()}
          className="m01-footer-btn"
        >
          <Printer size={14} />
          <span>چاپ</span>
        </button>
        <button
          type="button"
          onClick={() => onActionFeedback("نشانه‌گذاری شد")}
          className="m01-footer-btn"
        >
          <Tag size={14} />
          <span>نشانه‌گذاری</span>
        </button>
      </div>
    </section>
  );
};
