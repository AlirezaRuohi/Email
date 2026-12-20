import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { playActivitySound } from "../../utils/soundEffects";
import {
  X, Send, Save, Paperclip, Eye, ChevronDown, Pencil,
  Bold, Italic, Underline, Strikethrough, List, ListOrdered,
  Link2, Table, Code, AlignRight, AlignCenter, AlignLeft, FileUp,
  Plus, SpellCheck, Settings2, LockKeyhole, Users, FileText, Mail,
} from "lucide-react";
import { FAVORITE_CONTACTS } from "../../data/mockMessages";
import type { MailTemplate } from "../../types/mail";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { TextAlign } from "@tiptap/extension-text-align";
import { Table as TiptapTable, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { Placeholder } from "@tiptap/extensions";
import { ComposeSchedulePicker } from "./ComposeSchedulePicker";
import { isValidScheduledAt, type ComposeSchedule } from "./composeSchedule";

type CorrespondenceCategory = "educational" | "research" | "admin";

export interface ComposeDraft {
  id?: string;
  to: string;
  cc: string;
  bcc: string;
  subject: string;
  body: string;
  isHighPriority: boolean;
  schedule: ComposeSchedule;
  scheduledAt?: string;
  priority?: "normal" | "important" | "urgent" | "critical";
  category?: CorrespondenceCategory;
  sensitivity?: "normal" | "internal" | "confidential";
  requestReadReceipt?: boolean;
  requestDeliveryReceipt?: boolean;
  attachments?: string[];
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
  templates: MailTemplate[];
  /** Viewport center of the trigger button; the panel grows out of this exact spot. */
  origin?: { x: number; y: number } | null;
  isMuted?: boolean;
}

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

const CATEGORY_OPTIONS: { value: CorrespondenceCategory; label: string }[] = [
  { value: "educational", label: "آموزشی" },
  { value: "research", label: "پژوهشی" },
  { value: "admin", label: "اداری" },
];

const escapeHtmlText = (value: string) =>
  value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

const plainTextToHtml = (text: string) => {
  const normalized = text.replace(/\r\n/g, "\n").trim();
  if (!normalized) return "";
  return normalized
    .split(/\n{2,}/)
    .map((block) => `<p>${escapeHtmlText(block).replace(/\n/g, "<br />")}</p>`)
    .join("");
};

const buildInitialDraft = (request: ComposeRequest): ComposeDraft => {
  if (request.mode === "draft" && request.draft) {
    const hasValidScheduledAt = isValidScheduledAt(request.draft.scheduledAt);
    return {
      ...request.draft,
      schedule:
        request.draft.schedule === "custom" && !hasValidScheduledAt
          ? "now"
          : request.draft.schedule,
      scheduledAt: hasValidScheduledAt ? request.draft.scheduledAt : undefined,
      category: request.draft.category ?? "admin",
    };
  }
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
    category: "admin",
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
  templates,
  origin,
  isMuted = false,
}) => {
  const sound = (activity: Parameters<typeof playActivitySound>[0]) =>
    playActivitySound(activity, isMuted);
  const reduceMotion = useReducedMotion();
  const panelRef = useRef<HTMLElement>(null);
  const [originPoint, setOriginPoint] = useState<{ x: number; y: number } | null>(null);

  useLayoutEffect(() => {
    const panel = panelRef.current;
    if (!panel || !origin || reduceMotion) {
      setOriginPoint(null);
      return;
    }
    setOriginPoint({
      x: origin.x - panel.offsetLeft,
      y: origin.y - panel.offsetTop,
    });
  }, [origin, reduceMotion]);

  const [draft, setDraft] = useState<ComposeDraft>(() => buildInitialDraft(request));
  const [showBcc, setShowBcc] = useState(!!request.draft?.bcc);
  const [quickMenu, setQuickMenu] = useState<"contacts" | "templates" | null>(null);
  const [spellCheckEnabled, setSpellCheckEnabled] = useState(true);
  const [recipientInput, setRecipientInput] = useState("");
  const [attachments, setAttachments] = useState<string[]>(
    () => request.draft?.attachments ?? [],
  );
  const [isMaximized, setIsMaximized] = useState(false);
  const [isSchedulePickerOpen, setIsSchedulePickerOpen] = useState(false);
  const recipientInputRef = useRef<HTMLInputElement>(null);
  const lastSyncedBodyRef = useRef(draft.body);

  const editor = useEditor({
    content: plainTextToHtml(draft.body),
    shouldRerenderOnTransaction: true,
    extensions: [
      StarterKit.configure({
        link: {
          openOnClick: false,
          autolink: true,
          defaultProtocol: "https",
        },
      }),
      TextAlign.configure({
        types: ["heading", "paragraph"],
        alignments: ["right", "center", "left"],
      }),
      Placeholder.configure({
        placeholder: "متن نامه خود را اینجا بنویسید…",
      }),
      TiptapTable.configure({ resizable: false }),
      TableRow,
      TableHeader,
      TableCell,
    ],
    editorProps: {
      attributes: {
        class: "m01-compose-body",
        dir: "rtl",
        "aria-label": "متن نامه",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const text = currentEditor.getText({ blockSeparator: "\n\n" });
      lastSyncedBodyRef.current = text;
      setDraft((prev) => (prev.body === text ? prev : { ...prev, body: text }));
    },
  });

  useEffect(() => {
    editor?.commands.focus("end");
  }, [editor]);

  useEffect(() => {
    if (!editor) return;
    editor.view.dom.setAttribute(
      "spellcheck",
      spellCheckEnabled ? "true" : "false",
    );
  }, [editor, spellCheckEnabled]);

  useEffect(() => {
    if (!editor || draft.body === lastSyncedBodyRef.current) return;
    lastSyncedBodyRef.current = draft.body;
    editor.commands.setContent(plainTextToHtml(draft.body), {
      emitUpdate: false,
    });
  }, [draft.body, editor]);

  useEffect(() => {
    editor?.commands.focus(null, { scrollIntoView: false });
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        playActivitySound("section-close", isMuted);
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose, isMuted, editor]);

  const update = (patch: Partial<ComposeDraft>) => setDraft((prev) => ({ ...prev, ...patch }));

  const recipients = useMemo(
    () => draft.to.split(/[,;]+/).map((address) => address.trim()).filter(Boolean),
    [draft.to],
  );

  const wordCount = useMemo(() => draft.body.trim().split(/\s+/).filter(Boolean).length, [draft.body]);
  const readMinutes = Math.max(1, Math.ceil(wordCount / 200));

  const addRecipient = () => {
    const token = recipientInput.trim().replace(/[,;]+$/, "");
    if (!token) return;
    if (!recipients.includes(token)) update({ to: [...recipients, token].join(", ") });
    setRecipientInput("");
  };

  const handleAddRecipient = () => {
    if (recipientInput.trim()) {
      addRecipient();
      return;
    }
    recipientInputRef.current?.focus();
  };

  const addContactRecipient = (email: string) => {
    sound("select-card");
    const pendingRecipient = recipientInput.trim().replace(/[,;]+$/, "");
    const nextRecipients = [...recipients];
    if (pendingRecipient && !nextRecipients.includes(pendingRecipient)) {
      nextRecipients.push(pendingRecipient);
    }
    if (!nextRecipients.includes(email)) nextRecipients.push(email);
    update({ to: nextRecipients.join(", ") });
    setRecipientInput("");
    setQuickMenu(null);
    recipientInputRef.current?.focus();
  };

  const removeRecipient = (address: string) => {
    sound("star-off");
    update({ to: recipients.filter((item) => item !== address).join(", ") });
  };

  const addMockAttachment = () => {
    sound("download-file");
    setAttachments((prev) => [...prev, `فایل-${prev.length + 1}.pdf`]);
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
        transition={{ duration: 0.2, ease: "easeOut" }}
        onMouseDown={(event) => {
          if (event.target === event.currentTarget) {
            playActivitySound("section-close", isMuted);
            onClose();
          }
        }}
      >
        <motion.section
          ref={panelRef}
          role="dialog"
          aria-modal="true"
          aria-label="مکاتبه جدید"
          className={`m01-compose-panel ${isMaximized ? "is-maximized" : ""} ${isSchedulePickerOpen ? "is-schedule-picker-open" : ""}`}
          style={
            originPoint
              ? { transformOrigin: `${originPoint.x}px ${originPoint.y}px` }
              : { transformOrigin: "center center" }
          }
          initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.1 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.1 }}
          transition={{ duration: 0.32, ease: [0.34, 1.3, 0.64, 1] }}
        >
          <div className="m01-compose-topbar" />

          <header className="m01-compose-head">
            <div className="m01-compose-window-buttons">
              <button type="button" className="m01-compose-win-btn m01-compose-win-btn--close" onClick={() => { sound("section-close"); onClose(); }} aria-label="بستن">
                <X size={14} />
              </button>
              <button
                type="button"
                className="m01-compose-win-btn"
                onClick={() => {
                sound("select-card");
                setIsMaximized((value) => !value);
              }}
                aria-label={isMaximized ? "بازگرداندن اندازه" : "تمام‌صفحه"}
              >
                ⛶
              </button>
            </div>
            <div className="m01-compose-heading">
              <span className="m01-compose-heading-text">
                <strong>مکاتبه جدید</strong>
                <small>
                  {wordCount > 0
                    ? `${wordCount.toLocaleString("fa-IR")} کلمه • حدود ${readMinutes.toLocaleString("fa-IR")} دقیقه مطالعه`
                    : "پیش‌نویس تازه"}
                </small>
              </span>
              <span className="m01-compose-heading-icon" aria-hidden="true">
                <Mail size={25} />
                <Pencil size={12} />
              </span>
            </div>
          </header>

          <nav className="m01-compose-commandbar" aria-label="عملیات مکاتبه">
            <button type="button" className="m01-compose-command" disabled title="تنظیمات بیشتر به‌زودی">
              <Settings2 size={14} />
              <span>گزینه‌ها</span>
            </button>
            <button type="button" className="m01-compose-command" disabled title="رمزگذاری PGP در دسترس نیست">
              <LockKeyhole size={14} />
              <span>رمزنگاری PGP</span>
            </button>
            <button
              type="button"
              className={`m01-compose-command ${spellCheckEnabled ? "is-active" : ""}`}
              onClick={() => {
                sound("tab-switch");
                setSpellCheckEnabled((enabled) => !enabled);
              }}
              aria-pressed={spellCheckEnabled}
              title="تغییر بررسی املایی متن"
            >
              <SpellCheck size={14} />
              <span>بررسی املایی</span>
            </button>
            <div className="m01-compose-menu-anchor">
              <button
                type="button"
                className={`m01-compose-command ${quickMenu === "templates" ? "is-active" : ""}`}
                onClick={() => {
                  const open = quickMenu === "templates";
                  sound(open ? "section-close" : "section-open");
                  setQuickMenu(open ? null : "templates");
                }}
                aria-expanded={quickMenu === "templates"}
                aria-haspopup="menu"
              >
                <FileText size={14} />
                <span>قالب‌های آماده</span>
              </button>
              {quickMenu === "templates" && (
                <div className="m01-compose-quick-menu" role="menu" aria-label="قالب‌های آماده">
                  {templates.length ? templates.map((template) => (
                    <button
                      key={template.id}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        const category = CATEGORY_OPTIONS.find(
                          (option) => option.label === template.categoryLabel,
                        )?.value ?? "admin";
                        sound("select-card");
                        update({
                          subject: template.subject,
                          body: template.body,
                          category,
                        });
                        setQuickMenu(null);
                      }}
                    >
                      <strong>{template.title}</strong>
                      <span>{template.categoryLabel}</span>
                    </button>
                  )) : <span className="m01-compose-menu-empty">قالبی ثبت نشده است</span>}
                </div>
              )}
            </div>
            <div className="m01-compose-menu-anchor">
              <button
                type="button"
                className={`m01-compose-command ${quickMenu === "contacts" ? "is-active" : ""}`}
                onClick={() => {
                  const open = quickMenu === "contacts";
                  sound(open ? "section-close" : "section-open");
                  setQuickMenu(open ? null : "contacts");
                }}
                aria-expanded={quickMenu === "contacts"}
                aria-haspopup="menu"
              >
                <Users size={14} />
                <span>مخاطبان</span>
              </button>
              {quickMenu === "contacts" && (
                <div className="m01-compose-quick-menu" role="menu" aria-label="مخاطبان پرکاربرد">
                  {FAVORITE_CONTACTS.map((contact) => (
                    <button
                      key={contact.id}
                      type="button"
                      role="menuitem"
                      onClick={() => addContactRecipient(contact.email)}
                    >
                      <strong>{contact.name}</strong>
                      <span dir="ltr">{contact.email}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
            <button type="button" className="m01-compose-command" onClick={addMockAttachment}>
              <Paperclip size={14} />
              <span>پیوست فایل</span>
            </button>
            <span className="m01-compose-commandbar-spacer" />
            <button type="button" className="m01-compose-command" onClick={() => { sound("download-file"); onSaveDraft(commitDraft()); }}>
              <Save size={14} />
              <span>ذخیره پیش‌نویس</span>
            </button>
            <button type="button" className="m01-compose-command m01-compose-command--primary" onClick={() => { sound("send-mail"); onSend(commitDraft()); }}>
              <Send size={14} />
              <span>{draft.schedule === "now" ? "ارسال مکاتبه" : "ارسال زمان‌بندی‌شده"}</span>
            </button>
          </nav>

          <div className="m01-compose-fields">
            <div className="m01-compose-row">
              <label>فرستنده</label>
              <div className="m01-compose-from">
                <span className="m01-compose-from-avatar">مح</span>
                <span className="m01-compose-from-name">محمد حسینی</span>
                <span dir="ltr" className="m01-compose-from-address">m.hosseini@ustmb.ac.ir</span>
                <ChevronDown size={14} className="m01-compose-from-caret" />
              </div>
            </div>

            <div className="m01-compose-row">
              <label htmlFor="compose-to">گیرنده (To)</label>
              <div className="m01-compose-recipient-line">
                <div className="m01-compose-recipients">
                  {recipients.map((address) => (
                    <span key={address} className="m01-compose-recipient-chip">
                      <span dir="ltr">{address}</span>
                      <button type="button" onClick={() => removeRecipient(address)} aria-label={`حذف گیرنده ${address}`}>
                        <X size={11} />
                      </button>
                    </span>
                  ))}
                  <input
                    ref={recipientInputRef}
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
                    placeholder={recipients.length ? "گیرنده بعدی…" : "نام، آدرس ایمیل یا گروه را وارد کنید…"}
                  />
                </div>
                <button type="button" className="m01-compose-add-recipient" onClick={() => { sound("select-card"); handleAddRecipient(); }}>
                  <Plus size={13} />
                  <span>افزودن گیرنده</span>
                </button>
              </div>
            </div>

            <div className="m01-compose-row">
              <label htmlFor="compose-cc">رونوشت (Cc)</label>
              <input
                id="compose-cc"
                type="text"
                dir="ltr"
                value={draft.cc}
                onChange={(event) => update({ cc: event.target.value })}
                placeholder="افزودن گیرندهٔ رونوشت…"
              />
            </div>

            {showBcc ? (
              <div className="m01-compose-row">
                <label htmlFor="compose-bcc">رونوشت مخفی (Bcc)</label>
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
                <span>رونوشت مخفی (Bcc)</span>
                <button type="button" className="m01-compose-link-btn" onClick={() => { sound("tab-switch"); setShowBcc(true); }}>
                  + افزودن رونوشت مخفی
                </button>
              </div>
            )}

            <div className="m01-compose-row">
              <label htmlFor="compose-subject">موضوع</label>
              <div className="m01-compose-subject-wrap">
                <Pencil size={14} className="m01-compose-subject-icon" />
                <input
                  id="compose-subject"
                  type="text"
                  value={draft.subject}
                  onChange={(event) => update({ subject: event.target.value })}
                  placeholder="موضوع نامه را وارد کنید…"
                />
              </div>
            </div>
          </div>

          <div className="m01-compose-flags">
            <div className="m01-compose-flags-group">
              <span className="m01-compose-flags-label">اولویت:</span>
              {PRIORITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`m01-compose-flag ${option.className} ${draft.priority === option.value ? "is-on" : ""}`}
                  onClick={() => {
                    sound("select-card");
                    update({ priority: option.value });
                  }}
                  aria-pressed={draft.priority === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="m01-compose-flags-sep" />
            <div className="m01-compose-flags-group">
              <span className="m01-compose-flags-label">نوع مکاتبه:</span>
              {CATEGORY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`m01-compose-flag ${draft.category === option.value ? "is-on" : ""}`}
                  onClick={() => {
                    sound("select-card");
                    update({ category: option.value });
                  }}
                  aria-pressed={draft.category === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="m01-compose-flags-sep" />
            <div className="m01-compose-flags-group">
              <span className="m01-compose-flags-label">حساسیت:</span>
              {SENSITIVITY_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  type="button"
                  className={`m01-compose-flag ${draft.sensitivity === option.value ? "is-on" : ""}`}
                  onClick={() => {
                    sound("select-card");
                    update({ sensitivity: option.value });
                  }}
                  aria-pressed={draft.sensitivity === option.value}
                >
                  {option.label}
                </button>
              ))}
            </div>
            <span className="m01-compose-flags-sep" />
            <div className="m01-compose-flags-group">
              <label className="m01-compose-check">
                <input
                  type="checkbox"
                  checked={!!draft.requestReadReceipt}
                  onChange={(event) => {
                  sound("tab-switch");
                  update({ requestReadReceipt: event.target.checked });
                }}
                />
                رسید خواندن
              </label>
              <label className="m01-compose-check">
                <input
                  type="checkbox"
                  checked={!!draft.requestDeliveryReceipt}
                  onChange={(event) => {
                  sound("tab-switch");
                  update({ requestDeliveryReceipt: event.target.checked });
                }}
                />
                رسید تحویل
              </label>
            </div>
          </div>

          <div className="m01-compose-editor">
            <div className="m01-compose-editor-toolbar">
              <span className="m01-compose-editor-font">Vazirmatn</span>
              <span className="m01-compose-editor-size">14pt</span>
              <span className="m01-compose-editor-sep" />
              <button
                type="button"
                className={editor?.isActive("bold") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleBold().run();
                }}
                title="ضخیم"
                aria-pressed={editor?.isActive("bold") ?? false}
              >
                <Bold size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("italic") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleItalic().run();
                }}
                title="ایتالیک"
                aria-pressed={editor?.isActive("italic") ?? false}
              >
                <Italic size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("underline") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleUnderline().run();
                }}
                title="زیرخط"
                aria-pressed={editor?.isActive("underline") ?? false}
              >
                <Underline size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("strike") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleStrike().run();
                }}
                title="خط‌خورده"
                aria-pressed={editor?.isActive("strike") ?? false}
              >
                <Strikethrough size={14} />
              </button>
              <span className="m01-compose-editor-sep" />
              <button
                type="button"
                className={editor?.isActive({ textAlign: "right" }) ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().setTextAlign("right").run();
                }}
                title="راست‌چین"
                aria-pressed={editor?.isActive({ textAlign: "right" }) ?? false}
              >
                <AlignRight size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive({ textAlign: "center" }) ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().setTextAlign("center").run();
                }}
                title="وسط‌چین"
                aria-pressed={editor?.isActive({ textAlign: "center" }) ?? false}
              >
                <AlignCenter size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive({ textAlign: "left" }) ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().setTextAlign("left").run();
                }}
                title="چپ‌چین"
                aria-pressed={editor?.isActive({ textAlign: "left" }) ?? false}
              >
                <AlignLeft size={14} />
              </button>
              <span className="m01-compose-editor-sep" />
              <button
                type="button"
                className={editor?.isActive("bulletList") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleBulletList().run();
                }}
                title="فهرست نقطه‌ای"
                aria-pressed={editor?.isActive("bulletList") ?? false}
              >
                <List size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("orderedList") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleOrderedList().run();
                }}
                title="فهرست شماره‌دار"
                aria-pressed={editor?.isActive("orderedList") ?? false}
              >
                <ListOrdered size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("link") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  if (!editor) return;
                  const previousHref =
                    (editor.getAttributes("link").href as string | undefined) ?? "";
                  const url = window.prompt(
                    "نشانی لینک (برای حذف، خالی بگذارید):",
                    previousHref || "https://",
                  );
                  if (url === null) return;
                  sound("select-card");
                  if (!url.trim()) {
                    editor.chain().focus().extendMarkRange("link").unsetLink().run();
                    return;
                  }
                  editor
                    .chain()
                    .focus()
                    .extendMarkRange("link")
                    .setLink({ href: url.trim() })
                    .run();
                }}
                title="درج لینک"
                aria-pressed={editor?.isActive("link") ?? false}
              >
                <Link2 size={14} />
              </button>
              <button
                type="button"
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor
                    ?.chain()
                    .focus()
                    .insertTable({ rows: 3, cols: 3, withHeaderRow: true })
                    .run();
                }}
                title="درج جدول"
              >
                <Table size={14} />
              </button>
              <button
                type="button"
                className={editor?.isActive("code") ? "is-active" : ""}
                disabled={!editor}
                onClick={() => {
                  sound("select-card");
                  editor?.chain().focus().toggleCode().run();
                }}
                title="کد"
                aria-pressed={editor?.isActive("code") ?? false}
              >
                <Code size={14} />
              </button>
            </div>
            <EditorContent editor={editor} className="m01-compose-editor-content" />
            <div className="m01-compose-counter">
              <span>{wordCount.toLocaleString("fa-IR")} کلمه</span>
              <span>{draft.body.length.toLocaleString("fa-IR")} کاراکتر</span>
            </div>
          </div>

          <div className="m01-compose-dropzone">
            <span className="m01-compose-dropzone-title">پیوست‌ها</span>
            <span className="m01-compose-dropzone-hint">
              فایل را اینجا رها کنید — PDF، DOCX، XLSX، JPG، PNG (حداکثر ۲۵MB)
            </span>
            {attachments.map((name) => (
              <span key={name} className="m01-compose-attachment-chip">
                <Paperclip size={12} />
                <span dir="ltr">{name}</span>
                <button
                  type="button"
                  onClick={() => {
                sound("star-off");
                setAttachments((prev) => prev.filter((item) => item !== name));
              }}
                  aria-label={`حذف پیوست ${name}`}
                >
                  <X size={11} />
                </button>
              </span>
            ))}
            <button
              type="button"
              className="m01-compose-dropzone-btn"
              onClick={addMockAttachment}
            >
              <FileUp size={13} />
              <span>انتخاب فایل</span>
            </button>
          </div>

          <footer className="m01-compose-footer">
            <div className="m01-compose-footer-meta">
              <button type="button" className="m01-compose-btn m01-compose-btn--cancel" onClick={() => { sound("section-close"); onClose(); }}>
                <X size={14} />
                <span>انصراف</span>
              </button>
              <span className="m01-compose-footer-status">
                <span className="m01-compose-saved-dot" />
                ذخیره‌نشده
              </span>
            </div>
            <div className="m01-compose-actions">
              <ComposeSchedulePicker
                schedule={draft.schedule}
                scheduledAt={draft.scheduledAt}
                onChange={update}
                onOpenChange={setIsSchedulePickerOpen}
                isMuted={isMuted}
              />
              {onPreview && (
                <button type="button" className="m01-compose-btn" onClick={() => { sound("nav-switch"); onPreview(draft); }}>
                  <Eye size={14} />
                  <span>پیش‌نمایش</span>
                </button>
              )}
              {onDiscard && request.mode === "draft" && (
                <button type="button" className="m01-compose-btn m01-compose-btn--danger" onClick={() => { sound("star-off"); onDiscard(draft.id); }}>
                  <X size={14} />
                  <span>دور انداختن</span>
                </button>
              )}
              <button type="button" className="m01-compose-btn" onClick={() => { sound("download-file"); onSaveDraft(commitDraft()); }}>
                <Save size={14} />
                <span>ذخیره پیش‌نویس</span>
              </button>
              <button type="button" className="m01-compose-btn m01-compose-btn--primary" onClick={() => { sound("send-mail"); onSend(commitDraft()); }}>
                <Send size={14} />
                <span>{draft.schedule === "now" ? "ارسال نامه" : "ارسال زمان‌بندی‌شده"}</span>
              </button>
            </div>
          </footer>
        </motion.section>
      </motion.div>
    </AnimatePresence>
  );
};
