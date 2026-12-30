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
  Trash2,
  ShieldAlert,
  ShieldCheck,
  Archive,
  ArchiveRestore,
  Send,
  Ban,
  Pencil,
} from "lucide-react";
import type { MailFolder, MailMessage } from "../../types/mail";
import { EmptyReaderState } from "./EmptyReaderState";
import { printLetter } from "../../utils/printLetter";
import { sanitizeHtml } from "../../utils/sanitizeHtml";
import { useSectionData } from "../../services/sectionStore";
import {
  OverflowActions,
  type OverflowActionItem,
} from "../ui/overflow-actions";


const WordTargetText: React.FC<{
  text: string;
  className: string;
  enabled: boolean;
}> = ({ text, className, enabled }) => {
  const [activeWord, setActiveWord] = React.useState<number | null>(null);
  const parts = text.split(/(\s+)/);

  if (!enabled) return <p className={className}>{text}</p>;

  let wordIndex = 0;
  return (
    <p className={`${className} m01-word-target-line`}>
      {parts.map((part, index) => {
        if (/^\s+$/.test(part)) return <React.Fragment key={index}>{part}</React.Fragment>;
        const currentIndex = wordIndex++;
        return (
          <span
            key={index}
            className={`m01-word-target ${activeWord === currentIndex ? "is-targeted" : ""}`}
            onPointerEnter={() => setActiveWord(currentIndex)}
            onPointerLeave={() => setActiveWord(null)}
          >
            {part}
          </span>
        );
      })}
    </p>
  );
};

interface MessageReaderProps {
  message: MailMessage | undefined;
  folder: MailFolder;
  /** Other messages in the same normalized subject thread. */
  threadMessages?: MailMessage[];
  onSelectThreadMessage?: (id: string) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onActionFeedback: (actionLabel: string) => void;
  onComposeClick?: (origin?: { x: number; y: number }) => void;
  hasMessages?: boolean;
  wordTargetEnabled?: boolean;
  onReply: (mode: "reply" | "replyAll") => void;
  onForward: () => void;
  onDelete: (forever?: boolean) => void;
  onJunk: () => void;
  onRestore: () => void;
  onArchive: () => void;
  onSendNow: () => void;
  onCancelScheduled: () => void;
  onEditDraft: () => void;
}

export const MessageReader: React.FC<MessageReaderProps> = ({
  message,
  folder,
  threadMessages = [],
  onSelectThreadMessage,
  onToggleStar,
  onActionFeedback,
  onComposeClick,
  hasMessages = false,
  wordTargetEnabled = false,
  onReply,
  onForward,
  onDelete,
  onJunk,
  onRestore,
  onArchive,
  onSendNow,
  onCancelScheduled,
  onEditDraft,
}) => {
  const [overflowOpen, setOverflowOpen] = React.useState(false);
  const { preferences } = useSectionData();
  const [allowRemoteOnce, setAllowRemoteOnce] = React.useState(false);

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

  const primaryReaderActions: OverflowActionItem[] = [
    {
      id: "reader-reply",
      label: "پاسخ",
      icon: <Reply size={14} />,
      onClick: () => onReply("reply"),
      className: "m01-footer-btn",
      ariaLabel: "پاسخ",
    },
    {
      id: "reader-reply-all",
      label: "پاسخ به همه",
      icon: <ReplyAll size={14} />,
      onClick: () => onReply("replyAll"),
      className: "m01-footer-btn",
      ariaLabel: "پاسخ به همه",
    },
    {
      id: "reader-forward",
      label: "ارجاع",
      icon: <Forward size={14} />,
      onClick: onForward,
      className: "m01-footer-btn",
      ariaLabel: "ارجاع",
    },
    {
      id: "reader-delete",
      label: "حذف",
      icon: <Trash2 size={14} />,
      onClick: () => onDelete(false),
      className: "m01-footer-btn m01-footer-btn--danger",
      ariaLabel: "حذف",
    },
    {
      id: "reader-print",
      label: "چاپ",
      icon: <Printer size={14} />,
      onClick: () => printLetter(message),
      className: "m01-footer-btn",
      ariaLabel: "چاپ",
    },
  ];

  const overflowReaderActions: OverflowActionItem[] = [
    {
      id: "reader-archive",
      label: "بایگانی",
      icon: <Archive size={14} />,
      onClick: onArchive,
      className: "m01-footer-btn",
      ariaLabel: "بایگانی",
    },
    {
      id: "reader-junk",
      label: "هرزنامه",
      icon: <ShieldAlert size={14} />,
      onClick: onJunk,
      className: "m01-footer-btn",
      ariaLabel: "گزارش هرزنامه",
    },
  ];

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
            {(folder === "sent" || folder === "outbox" || folder === "drafts") &&
              (message.toRecipients?.length ?? 0) > 0 && (
                <div className="m01-reader-meta m01-reader-recipients" dir="ltr">
                  {`به: ${message.toRecipients?.join(", ")}`}
                </div>
              )}
          </div>
        </div>

        <div className="m01-reader-badges">
          <span className="m01-tag-normal m01-reader-category">
            {message.categoryLabel}
          </span>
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

          {threadMessages.length > 1 && onSelectThreadMessage && (
            <div className="m01-thread-strip" aria-label="رشته گفتگو">
              <span className="m01-thread-strip-title">
                رشته گفتگو ({threadMessages.length.toLocaleString("fa-IR")} پیام مرتبط)
              </span>
              <div className="m01-thread-items">
                {threadMessages.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className={`m01-thread-item ${item.id === message.id ? "is-current" : ""}`}
                    onClick={() => onSelectThreadMessage(item.id)}
                  >
                    <span>{item.senderName}</span>
                    <span className="m01-section-muted">{item.timestamp}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* باکس پیام با اسکرول اختصاصی در صورت طولانی شدن */}
          <div
            className={`m01-letter-grid-box m01-custom-scroll ${
              wordTargetEnabled ? "m01-letter-grid-box--reading" : ""
            }`}
          >
            {message.bodyHtml?.trim() ? (
              <>
                {preferences.showImages !== "always" &&
                  !allowRemoteOnce &&
                  /<img\b[^>]*src=["']https?:\/\//i.test(message.bodyHtml) && (
                    <div className="m01-thread-strip" style={{ marginBottom: 8 }}>
                      <span className="m01-section-muted">
                        تصاویر خارجی برای حفظ حریم خصوصی مسدود شده‌اند.
                      </span>
                      <button
                        type="button"
                        className="m01-thread-item"
                        onClick={() => setAllowRemoteOnce(true)}
                      >
                        نمایش تصاویر این پیام
                      </button>
                    </div>
                  )}
                <div
                  className="m01-rich-body"
                  dangerouslySetInnerHTML={{
                    __html: sanitizeHtml(message.bodyHtml, {
                      allowRemoteImages:
                        preferences.showImages === "always" || allowRemoteOnce,
                    }),
                  }}
                />
              </>
            ) : (
              <>
                <WordTargetText text={greeting} className="m01-letter-greeting" enabled={wordTargetEnabled} />
                {message.bodyParagraphs.map((para, idx) => (
                  <WordTargetText
                    key={idx}
                    text={para}
                    className="m01-letter-paragraph"
                    enabled={wordTargetEnabled}
                  />
                ))}
              </>
            )}
            {message.tables?.map((table, tableIndex) => (
              <div key={tableIndex} className="m01-letter-table-wrap">
                {table.caption ? (
                  <p className="m01-letter-table-caption">{table.caption}</p>
                ) : null}
                <table className="m01-letter-table">
                  <thead>
                    <tr>
                      {table.head.map((cell, cellIndex) => (
                        <th key={cellIndex}>{cell}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {table.rows.map((row, rowIndex) => (
                      <tr key={rowIndex}>
                        {row.map((cell, cellIndex) => (
                          <td key={cellIndex}>{cell}</td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
              {message.attachments.map((att, attIndex) => {
                const findStoredAttachment = () =>
                  message.attachmentFiles?.find((file) => file.id && file.id === att.id) ??
                  message.attachmentFiles?.[attIndex] ??
                  message.attachmentFiles?.find((file) => file.name === att.name);
                return (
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
                    <button
                      type="button"
                      onClick={() => {
                        const stored = findStoredAttachment();
                        if (stored?.file) {
                          const url = URL.createObjectURL(stored.file);
                          const anchor = document.createElement("a");
                          anchor.href = url;
                          anchor.download = stored.file.name;
                          anchor.click();
                          window.setTimeout(() => URL.revokeObjectURL(url), 1000);
                          onActionFeedback(`دانلود ${att.name}`);
                          return;
                        }
                        if (stored?.blobUrl) {
                          const anchor = document.createElement("a");
                          anchor.href = stored.blobUrl;
                          anchor.download = stored.name;
                          anchor.click();
                          onActionFeedback(`دانلود ${att.name}`);
                          return;
                        }
                        onActionFeedback(
                          `فایل «${att.name}» در این نسخهٔ نمایشی ذخیره نشده است`,
                        );
                      }}
                      className="m01-btn-download"
                    >
                      <Download size={13} />
                      <span>دانلود</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const stored = findStoredAttachment();
                        if (stored?.file) {
                          const url = URL.createObjectURL(stored.file);
                          window.open(url, "_blank", "noopener,noreferrer");
                          window.setTimeout(() => URL.revokeObjectURL(url), 30000);
                          onActionFeedback(`پیش‌نمایش ${att.name}`);
                          return;
                        }
                        if (stored?.blobUrl) {
                          window.open(stored.blobUrl, "_blank", "noopener,noreferrer");
                          onActionFeedback(`پیش‌نمایش ${att.name}`);
                          return;
                        }
                        onActionFeedback(
                          `پیش‌نمایش «${att.name}» نیازمند فایل واقعی پیوست است`,
                        );
                      }}
                      className="m01-btn-preview"
                    >
                      <Eye size={13} />
                      <span>پیش‌نمایش</span>
                    </button>
                    <span className="m01-att-size">({att.size})</span>
                  </div>
                </div>
                );
              })}
            </div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* دکمه‌های اقدام پایین نامه — بسته به پوشه‌ی جاری */}      <div className="m01-reader-footer">
        {folder === "trash" && (
          <>
            <button type="button" onClick={onRestore} className="m01-footer-btn">
              <ArchiveRestore size={14} />
              <span>بازیابی به صندوق ورودی</span>
            </button>
            <button type="button" onClick={() => onDelete(true)} className="m01-footer-btn m01-footer-btn--danger">
              <Trash2 size={14} />
              <span>حذف همیشگی</span>
            </button>
          </>
        )}
        {folder === "junk" && (
          <>
            <button type="button" onClick={onRestore} className="m01-footer-btn">
              <ShieldCheck size={14} />
              <span>این هرزنامه نیست</span>
            </button>
            <button type="button" onClick={() => onDelete(true)} className="m01-footer-btn m01-footer-btn--danger">
              <Trash2 size={14} />
              <span>حذف همیشگی</span>
            </button>
          </>
        )}
        {folder === "drafts" && (
          <>
            <button type="button" onClick={onEditDraft} className="m01-footer-btn">
              <Pencil size={14} />
              <span>ادامه نگارش</span>
            </button>
            <button type="button" onClick={() => onDelete(true)} className="m01-footer-btn m01-footer-btn--danger">
              <Trash2 size={14} />
              <span>دور انداختن</span>
            </button>
          </>
        )}
        {folder === "outbox" && (
          <>
            <button type="button" onClick={onSendNow} className="m01-footer-btn">
              <Send size={14} />
              <span>ارسال فوری</span>
            </button>
            <button type="button" onClick={onCancelScheduled} className="m01-footer-btn m01-footer-btn--danger">
              <Ban size={14} />
              <span>لغو ارسال</span>
            </button>
          </>
        )}
        {(folder === "inbox" || folder === "starred" || folder === "faculty") && (
          <>
            {overflowOpen && (
              <div
                className="m01-bulk-backdrop"
                onClick={() => setOverflowOpen(false)}
              />
            )}
            <OverflowActions
              primaryActions={primaryReaderActions}
              overflowActions={overflowReaderActions}
              expanded={overflowOpen}
              onExpandedChange={setOverflowOpen}
              size="sm"
              openLabel="عملیات بیشتر"
              closeLabel="بستن عملیات"
              collapseOnAction
              classNames={{
                root: "m01-reader-overflow-root",
                track: "m01-reader-overflow-track",
                overflowMenu: "m01-reader-footer-menu",
                overflowAction: "m01-reader-footer-menu-item",
                toggle: "m01-footer-btn m01-reader-footer-toggle",
              }}
            />
          </>
        )}
        {folder === "archive" && (
          <>
            <button type="button" onClick={onRestore} className="m01-footer-btn">
              <ArchiveRestore size={14} />
              <span>بازگردانی به صندوق ورودی</span>
            </button>
            <button type="button" onClick={() => onDelete(false)} className="m01-footer-btn m01-footer-btn--danger">
              <Trash2 size={14} />
              <span>حذف</span>
            </button>
          </>
        )}
        {(folder === "sent" || folder === "reminders") && (
          <>
            <button type="button" onClick={onForward} className="m01-footer-btn">
              <Forward size={14} />
              <span>ارجاع</span>
            </button>
            {folder === "reminders" && (
              <button type="button" onClick={onRestore} className="m01-footer-btn">
                <ArchiveRestore size={14} />
                <span>لغو یادآور</span>
              </button>
            )}
            <button type="button" onClick={() => onDelete(false)} className="m01-footer-btn m01-footer-btn--danger">
              <Trash2 size={14} />
              <span>حذف</span>
            </button>
          </>
        )}
        {!(folder === "inbox" || folder === "starred" || folder === "faculty") && (
          <button
            type="button"
            onClick={() => printLetter(message)}
            className="m01-footer-btn"
          >
            <Printer size={14} />
            <span>چاپ</span>
          </button>
        )}
      </div>
    </section>
  );
};
