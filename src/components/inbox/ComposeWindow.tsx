import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X, Paperclip, Star, Clock3, Trash2, Send } from "lucide-react";

export interface ComposeDraft {
  id?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  isHighPriority: boolean;
  schedule: "now" | "end-of-day" | "next-week";
}

export interface ComposeRequest {
  mode: "new" | "reply" | "replyAll" | "forward" | "draft" | "template";
  to?: string;
  cc?: string;
  subject?: string;
  body?: string;
  draftId?: string;
  draft?: ComposeDraft;
}

interface ComposeWindowProps {
  request: ComposeRequest;
  onClose: () => void;
  onSend: (draft: ComposeDraft) => void;
  onSaveDraft: (draft: ComposeDraft) => void;
  onDiscard?: (draftId?: string) => void;
}

const buildInitialDraft = (request: ComposeRequest): ComposeDraft => {
  if (request.mode === "draft" && request.draft) return request.draft;
  const bodyPrefix =
    request.mode === "forward"
      ? `\n\n——— پیام ارجاع‌شده ———\n${request.body ?? ""}`
      : request.mode === "reply" || request.mode === "replyAll"
        ? `\n\n——— در پاسخ به ———\n${request.body ?? ""}`
        : (request.body ?? "");
  const subjectPrefix =
    request.mode === "reply" || request.mode === "replyAll"
      ? "پاسخ: "
      : request.mode === "forward"
        ? "ارجاع: "
        : "";
  return {
    id: request.mode === "draft" ? request.draftId : undefined,
    to: request.to ?? "",
    cc: request.mode === "replyAll" ? (request.cc ?? "") : "",
    bcc: "",
    subject: `${subjectPrefix}${request.subject ?? ""}`,
    body: bodyPrefix,
    isHighPriority: false,
    schedule: "now",
  };
};

const SCHEDULE_LABELS: Record<ComposeDraft["schedule"], string> = {
  now: "ارسال فوری",
  "end-of-day": "زمان‌بندی: انتهای وقت اداری امروز",
  "next-week": "زمان‌بندی: شنبه هفته آینده ۰۸:۰۰",
};

export const ComposeWindow: React.FC<ComposeWindowProps> = ({
  request,
  onClose,
  onSend,
  onSaveDraft,
  onDiscard,
}) => {
  const [draft, setDraft] = useState<ComposeDraft>(() => buildInitialDraft(request));
  const [showCc, setShowCc] = useState(request.mode === "draft" && !!request.draft?.cc);
  const [attachments, setAttachments] = useState<string[]>([]);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bodyRef.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  const update = (patch: Partial<ComposeDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const missingRecipient = !draft.to.trim();

  return (
    <AnimatePresence>
      <motion.div
        className="m01-compose-backdrop"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) onClose();
        }}
      >
        <motion.section
          role="dialog"
          aria-modal="true"
          aria-label="نگارش مکاتبه"
          className="m01-compose-panel"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.2 }}
        >
          <header className="m01-compose-head">
            <div className="m01-compose-title">
              <span className="m01-compose-title-icon">
                <Send size={14} />
              </span>
              <h2>
                {request.mode === "draft"
                  ? "ادامه نگارش پیش‌نویس"
                  : request.mode === "reply" || request.mode === "replyAll"
                    ? "پاسخ به نامه"
                    : request.mode === "forward"
                      ? "ارجاع نامه"
                      : request.mode === "template"
                        ? "نگارش از روی قالب"
                        : "مکاتبه جدید"}
              </h2>
            </div>
            <div className="m01-compose-head-actions">
              <button
                type="button"
                className={`m01-compose-priority ${draft.isHighPriority ? "is-on" : ""}`}
                onClick={() => update({ isHighPriority: !draft.isHighPriority })}
                aria-pressed={draft.isHighPriority}
                title="اولویت بالا"
              >
                <Star size={14} />
                <span>اولویت بالا</span>
              </button>
              <button type="button" className="m01-compose-close" onClick={onClose} aria-label="بستن پنجره نگارش">
                <X size={16} />
              </button>
            </div>
          </header>

          <div className="m01-compose-fields">
            <div className="m01-compose-row">
              <label htmlFor="compose-to">به</label>
              <input
                id="compose-to"
                type="text"
                dir="ltr"
                value={draft.to}
                onChange={(event) => update({ to: event.target.value })}
                placeholder="recipient@ustmb.ac.ir"
                className={missingRecipient ? "m01-compose-input--pending" : ""}
              />
            </div>
            <div className="m01-compose-row m01-compose-row--cc-toggle">
              <button
                type="button"
                className="m01-compose-cc-toggle"
                onClick={() => setShowCc((visible) => !visible)}
              >
                {showCc ? "− حذف رونوشت" : "+ افزودن رونوشت"}
              </button>
            </div>
            {showCc && (
              <div className="m01-compose-row">
                <label htmlFor="compose-cc">رونوشت</label>
                <input
                  id="compose-cc"
                  type="text"
                  dir="ltr"
                  value={draft.cc}
                  onChange={(event) => update({ cc: event.target.value })}
                  placeholder="cc@ustmb.ac.ir"
                />
              </div>
            )}
            <div className="m01-compose-row">
              <label htmlFor="compose-subject">موضوع</label>
              <input
                id="compose-subject"
                type="text"
                value={draft.subject}
                onChange={(event) => update({ subject: event.target.value })}
                placeholder="موضوع نامه را بنویسید"
              />
            </div>
          </div>

          <textarea
            ref={bodyRef}
            value={draft.body}
            onChange={(event) => update({ body: event.target.value })}
            className="m01-compose-body m01-custom-scroll"
            placeholder="متن نامه..."
            aria-label="متن نامه"
          />

          <div className="m01-compose-attachments">
            {attachments.map((name) => (
              <span key={name} className="m01-compose-attachment-chip">
                <Paperclip size={12} />
                {name}
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((item) => item !== name))}
                  aria-label={`حذف پیوست ${name}`}
                >
                  ×
                </button>
              </span>
            ))}
            <button
              type="button"
              className="m01-compose-add-attachment"
              onClick={() => setAttachments((prev) => [...prev, `پیوست-${prev.length + 1}.pdf`])}
            >
              <Paperclip size={13} />
              <span>افزودن پیوست</span>
            </button>
          </div>

          <footer className="m01-compose-footer">
            <div className="m01-compose-schedule">
              <Clock3 size={14} />
              <select
                value={draft.schedule}
                onChange={(event) => update({ schedule: event.target.value as ComposeDraft["schedule"] })}
                aria-label="زمان ارسال"
              >
                {(Object.keys(SCHEDULE_LABELS) as ComposeDraft["schedule"][]).map((key) => (
                  <option key={key} value={key}>
                    {SCHEDULE_LABELS[key]}
                  </option>
                ))}
              </select>
            </div>
            <div className="m01-compose-actions">
              {onDiscard && (
                <button
                  type="button"
                  className="m01-compose-btn m01-compose-btn--danger"
                  onClick={() => onDiscard(draft.id)}
                >
                  <Trash2 size={14} />
                  <span>دور انداختن</span>
                </button>
              )}
              <button
                type="button"
                className="m01-compose-btn"
                onClick={() => onSaveDraft(draft)}
              >
                <span>ذخیره پیش‌نویس</span>
              </button>
              <button
                type="button"
                className="m01-compose-btn m01-compose-btn--primary"
                onClick={() => onSend(draft)}
              >
                <Send size={14} />
                <span>ارسال</span>
              </button>
            </div>
          </footer>
        </motion.section>
      </motion.div>
    </AnimatePresence>
  );
};
