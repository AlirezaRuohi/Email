import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  X, Send, Save, Paperclip, Eye, Clock3, ChevronDown, Pencil,
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
  Link2, Table, Code, AlignRight, AlignCenter, AlignLeft, FileUp,
} from "lucide-react";

export interface ComposeDraft {
  id?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  isHighPriority: boolean;
  schedule: "now" | "end-of-day" | "next-week";
  priority?: "normal" | "important" | "urgent" | "critical";
  sensitivity?: "normal" | "internal" | "confidential";
  requestReadReceipt?: boolean;
  requestDeliveryReceipt?: boolean;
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
  onPreview?: (draft: ComposeDraft) => void;
}

const SCHEDULE_LABELS: Record<ComposeDraft["schedule"], string> = {
  now: "ارسال فوری",
  "end-of-day": "انتهای وقت اداری امروز",
  "next-week": "شنبه هفته آینده ۰۸:۰۰",
};

const PRIORITY_OPTIONS: { value: NonNullable<ComposeDraft["priority"]>; label: string; className: string }[] = [
  { value: "critical", label: "حیاتی", className: "is-critical" },
  { value: "urgent", label: "فوری", className: "is-urgent" },
  { value: "important", label: "مهم", className: "is-important" },
  { value: "normal", label: "عادی", className: "is-normal" },
];

const SENSITIVITY_OPTIONS: { value: NonNullable<ComposeDraft["sensitivity"]>; label: string }[] = [
  { value: "normal", label: "عادی" },
  { value: "internal", label: "داخلی" },
  { value: "confidential", label: "محرمانه" },
];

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
    priority: "normal",
    sensitivity: "normal",
    requestReadReceipt: false,
    requestDeliveryReceipt: false,
  };
};

export const ComposeWindow: React.FC<ComposeWindowProps> = ({
  request,
  onClose,
  onSend,
  onSaveDraft,
  onDiscard,
  onPreview,
}) => {
  const [draft, setDraft] = useState<ComposeDraft>(() => buildInitialDraft(request));
  const [showCc, setShowCc] = useState(request.mode === "draft" && !!request.draft?.cc);
  const [showBcc, setShowBcc] = useState(false);
  const [recipientInput, setRecipientInput] = useState("");
  const [attachments, setAttachments] = useState<string[]>([]);
  const [isMaximized, setIsMaximized] = useState(false);
  const bodyRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    bodyRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const update = (patch: Partial<ComposeDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const recipients = useMemo(
    () => draft.to.split(/[,;]+/).map((address) => address.trim()).filter(Boolean),
    [draft.to],
  );

  const wordCount = useMemo(() => draft.body.trim().split(/\s+/).filter(Boolean).length, [draft.body]);

  const addRecipient = () => {
    const token = recipientInput.trim().replace(/,+$/, "");
    if (!token) return;
    if (!recipients.includes(token)) update({ to: [...recipients, token].join(", ") });
    setRecipientInput("");
  };

  const removeRecipient = (address: string) => {
    update({ to: recipients.filter((item) => item !== address).join(", ") });
  };

  const commitDraft = (): ComposeDraft => ({
    ...draft,
    isHighPriority: draft.isHighPriority || draft.priority === "urgent" || draft.priority === "critical",
  });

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
          aria-label="مکاتبه جدید"
          className={`m01-compose-panel ${isMaximized ? "is-maximized" : ""}`}
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 12, scale: 0.98 }}
          transition={{ duration: 0.2 }}
        >
          <div className="m01-compose-topbar" />

          <header className="m01-compose-head">
            <div className="m01-compose-window-buttons">
              <button type="button" className="m01-compose-win-btn m01-compose-win-btn--close" onClick={onClose} aria-label="بستن">
                <X size={13} />
              </button>
              <button
                type="button"
                className="m01-compose-win-btn"
                onClick={() => setIsMaximized((value) => !value)}
                aria-label={isMaximized ? "بازگرداندن اندازه" : "تمام‌صفحه"}
              >
                ⛶
              </button>
              <span className="m01-compose-saved-pill">
                <span className="m01-compose-saved-dot" />
                ذخیره خودکار: فعال
              </span>
            </div>
            <div className="m01-compose-heading">
              <span className="m01-compose-heading-text">
                <strong>مکاتبه جدید</strong>
                <small>
                  پیش‌نویس ذخیره نشده • {wordCount.toLocaleString("fa-IR")} کلمه • زمان تخمینی مطالعه:{" "}
                  {Math.max(1, Math.ceil(wordCount / 200)).toLocaleString("fa-IR")} دقیقه
                </small>
              </span>
              <span className="m01-compose-heading-icon">✉</span>
            </div>
          </header>

          <div className="m01-compose-toolbar">
            <button type="button" className="m01-compose-pill m01-compose-pill--primary" onClick={() => onSend(commitDraft())}>
              <Send size={12} />
              <span>ارسال نامه</span>
            </button>
            <button type="button" className="m01-compose-pill m01-compose-pill--primary" onClick={() => onSaveDraft(draft)}>
              <Save size={12} />
              <span>ذخیره پیش‌نویس</span>
            </button>
            <button type="button" className="m01-compose-pill m01-compose-pill--accent" onClick={() => setAttachments((prev) => [...prev, `پیوست-${prev.length + 1}.pdf`])}>
              <Paperclip size={12} />
              <span>پیوست فایل</span>
            </button>
            <button
              type="button"
              className="m01-compose-pill"
              onClick={() => onPreview?.(draft)}
            >
              <Eye size={12} />
              <span>پیش‌نمایش</span>
            </button>
          </div>

          <div className="m01-compose-fields">
            <div className="m01-compose-row">
              <label>فرستنده (From)</label>
              <div className="m01-compose-from">
                <span className="m01-compose-from-avatar">مح</span>
                <span className="m01-compose-from-name">محمد حسینی (فرستنده تک دانشگاهی)</span>
                <span dir="ltr" className="m01-compose-from-address">&lt; m.hosseini@ustmb.ac.ir &gt;</span>
                <ChevronDown size={12} />
              </div>
            </div>

            <div className="m01-compose-row">
              <label htmlFor="compose-to">گیرنده (To)</label>
              <div className={`m01-compose-recipients ${recipients.length === 0 && !recipientInput ? "is-empty" : ""}`}>
                {recipients.map((address) => (
                  <span key={address} className="m01-compose-recipient-chip">
                    {address}
                    <button type="button" onClick={() => removeRecipient(address)} aria-label={`حذف گیرنده ${address}`}>
                      <X size={10} />
                    </button>
                  </span>
                ))}
                <input
                  id="compose-to"
                  type="text"
                  dir="ltr"
                  value={recipientInput}
                  onChange={(event) => {
                    const value = event.target.value;
                    if (value.endsWith(",") || value.endsWith(";")) {
                      setRecipientInput(value);
                      requestAnimationFrame(addRecipient);
                    } else {
                      setRecipientInput(value);
                    }
                  }}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") {
                      event.preventDefault();
                      addRecipient();
                    }
                  }}
                  onBlur={addRecipient}
                  placeholder={recipients.length ? "گیرنده بعدی..." : "نشانی ایمیل گیرنده را وارد کنید (مثلاً: amini@ustmb.ac.ir)"}
                />
              </div>
            </div>

            {showCc && (
              <div className="m01-compose-row">
                <label htmlFor="compose-cc">رونوشت (Cc)</label>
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

            {showBcc ? (
              <div className="m01-compose-row">
                <label htmlFor="compose-bcc">مخفی (Bcc)</label>
                <input
                  id="compose-bcc"
                  type="text"
                  dir="ltr"
                  value={draft.bcc}
                  onChange={(event) => update({ bcc: event.target.value })}
                  placeholder="bcc@ustmb.ac.ir"
                />
              </div>
            ) : (
              <div className="m01-compose-row m01-compose-row--link">
                <label />
                <div className="m01-compose-link-row">
                  <button type="button" className="m01-compose-link-btn" onClick={() => setShowCc((value) => !value)}>
                    {showCc ? "− حذف رونوشت (Cc)" : "+ افزودن رونوشت (Cc)"}
                  </button>
                  <button type="button" className="m01-compose-link-btn" onClick={() => setShowBcc(true)}>
                    + افزودن رونوشت مخفی (Bcc)
                  </button>
                </div>
              </div>
            )}

            <div className="m01-compose-row">
              <label htmlFor="compose-subject">موضوع (Subject)</label>
              <div className="m01-compose-subject-wrap">
                <Pencil size={12} className="m01-compose-subject-icon" />
                <input
                  id="compose-subject"
                  type="text"
                  value={draft.subject}
                  onChange={(event) => update({ subject: event.target.value })}
                  placeholder="موضوع نامه را وارد کنید..."
                />
              </div>
            </div>
          </div>

          <div className="m01-compose-flags">
            <div className="m01-compose-flags-group">
              <span className="m01-compose-flags-label">فوریت/اولویت:</span>
              {PRIORITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`m01-compose-flag ${option.className} ${draft.priority === option.value ? "is-on" : ""}`}
                  onClick={() => update({ priority: option.value })}
                  aria-pressed={draft.priority === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="m01-compose-flags-group">
              <span className="m01-compose-flags-label">حساسیت:</span>
              {SENSITIVITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`m01-compose-flag ${draft.sensitivity === option.value ? "is-on" : ""}`}
                  onClick={() => update({ sensitivity: option.value })}
                  aria-pressed={draft.sensitivity === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <div className="m01-compose-flags-group">
              <label className="m01-compose-check">
                <input
                  type="checkbox"
                  checked={!!draft.requestReadReceipt}
                  onChange={(event) => update({ requestReadReceipt: event.target.checked })}
                />
                درخواست رسید خواندن خودکار
              </label>
              <label className="m01-compose-check">
                <input
                  type="checkbox"
                  checked={!!draft.requestDeliveryReceipt}
                  onChange={(event) => update({ requestDeliveryReceipt: event.target.checked })}
                />
                درخواست رسید تحویل خودکار
              </label>
            </div>
          </div>

          <div className="m01-compose-editor">
            <div className="m01-compose-editor-toolbar" aria-hidden="true">
              <span className="m01-compose-editor-font">Vazirmatn</span>
              <span className="m01-compose-editor-size">14pt</span>
              <span className="m01-compose-editor-sep" />
              <button type="button" tabIndex={-1}><Bold size={12} /></button>
              <button type="button" tabIndex={-1}><Italic size={12} /></button>
              <button type="button" tabIndex={-1}><Underline size={12} /></button>
              <button type="button" tabIndex={-1}><Strikethrough size={12} /></button>
              <span className="m01-compose-editor-sep" />
              <button type="button" tabIndex={-1}><AlignRight size={12} /></button>
              <button type="button" tabIndex={-1}><AlignCenter size={12} /></button>
              <button type="button" tabIndex={-1}><AlignLeft size={12} /></button>
              <span className="m01-compose-editor-sep" />
              <button type="button" tabIndex={-1}><List size={12} /></button>
              <button type="button" tabIndex={-1}><ListOrdered size={12} /></button>
              <button type="button" tabIndex={-1}><Link2 size={12} /></button>
              <button type="button" tabIndex={-1}><Table size={12} /></button>
              <button type="button" tabIndex={-1}><Code size={12} /></button>
            </div>
            <textarea
              ref={bodyRef}
              value={draft.body}
              onChange={(event) => update({ body: event.target.value })}
              className="m01-compose-body"
              placeholder="متن نامه خود را اینجا بنویسید..."
              aria-label="متن نامه"
            />
            <div className="m01-compose-counter">
              <span>✓ ذخیره خودکار: فعال</span>
              <span>
                {wordCount.toLocaleString("fa-IR")} کلمه • {draft.body.length.toLocaleString("fa-IR")} کاراکتر
              </span>
            </div>
          </div>

          <div className="m01-compose-dropzone">
            <span className="m01-compose-dropzone-title">پیوست‌ها و مدارک</span>
            <span className="m01-compose-dropzone-hint">
              کشیدن و رها کردن فایل در این کادر — فرمت‌های مجاز: PDF، DOCX، XLSX، JPG، PNG (حداکثر ۲۵ مگابایت)
            </span>
            {attachments.map((name) => (
              <span key={name} className="m01-compose-attachment-chip">
                <Paperclip size={11} />
                {name}
                <button
                  type="button"
                  onClick={() => setAttachments((prev) => prev.filter((item) => item !== name))}
                  aria-label={`حذف پیوست ${name}`}
                >
                  <X size={10} />
                </button>
              </span>
            ))}
            <button
              type="button"
              className="m01-compose-dropzone-btn"
              onClick={() => setAttachments((prev) => [...prev, `فایل-${prev.length + 1}.pdf`])}
            >
              <FileUp size={12} />
              <span>انتخاب فایل</span>
            </button>
          </div>

          <footer className="m01-compose-footer">
            <span className="m01-compose-footer-status">
              <span className="m01-compose-saved-dot" />
              ذخیره خودکار: فعال • زمان ارسال: {SCHEDULE_LABELS[draft.schedule]}
            </span>
            <div className="m01-compose-actions">
              <div className="m01-compose-schedule">
                <Clock3 size={12} />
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
              {onDiscard && (
                <button type="button" className="m01-compose-btn m01-compose-btn--danger" onClick={() => onDiscard(draft.id)}>
                  <X size={13} />
                  <span>دور انداختن</span>
                </button>
              )}
              <button type="button" className="m01-compose-btn" onClick={() => onSaveDraft(draft)}>
                <Save size={13} />
                <span>ذخیره پیش‌نویس</span>
              </button>
              <button type="button" className="m01-compose-btn m01-compose-btn--primary" onClick={() => onSend(commitDraft())}>
                <Send size={13} />
                <span>ارسال نامه</span>
              </button>
            </div>
          </footer>
        </motion.section>
      </motion.div>
    </AnimatePresence>
  );
};
