import React, { useRef, useState, useLayoutEffect, useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AutoScroller, Feedback } from "@dnd-kit/dom";
import { RestrictToElement } from "@dnd-kit/dom/modifiers";
import { DragDropProvider } from "@dnd-kit/react";
import { isSortable, useSortable } from "@dnd-kit/react/sortable";
import {
  Search, Star, Check, Pin, Trash2, Pencil, Send, Ban,
  ArchiveRestore, ShieldCheck, Clock3, Plus, X, ArrowUpDown, Filter, GripVertical,
  Archive, MailOpen, Mail, ShieldAlert, ChevronDown, FolderInput, Copy, Tags,
  Paperclip, Download, Printer,
} from "lucide-react";
import {
  OverflowActions,
  type OverflowActionItem,
  type OverflowActionGroup,
} from "../ui/overflow-actions";
import type { MailFolder, CustomFolder } from "../../types/mail";
import type {
  FavoriteContact,
  MailCategory,
  MailMessage,
  StoryOrigin,
} from "../../types/mail";
import { FolderPickerModal } from "./FolderPickerModal";
import { LabelPickerModal } from "./LabelPickerModal";
import { MAIL_LABELS } from "../../data/mockSections";
import { FavoriteContacts } from "./FavoriteContacts";
import { PluckedTab } from "./PluckedTab";
import { CategoryGlassSelect } from "./CategoryGlassSelect";
import { playActivitySound } from "../../utils/soundEffects";
import { parseMessageTimestamp } from "../../utils/mailSort";

interface MessageListProps {
  contacts: FavoriteContact[];
  selectedContactEmail: string | null;
  onSelectContact: (email: string | null) => void;
  unreadByEmail: Record<string, number>;
  storyCountByEmail: Record<string, number>;
  storyUnreadByEmail: Record<string, number>;
  onAddContact: () => void;
  onOpenStories: (email: string, origin: StoryOrigin) => void;
  onQuickCompose: (email: string) => void;
  messages: MailMessage[];
  categoryCountMessages: MailMessage[];
  selectedMessageId: string;
  onSelectMessage: (id: string) => void;
  onDeselectMessage?: () => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  onReorderMessages: (draggedId: string, targetId: string) => void;
  activeCategory: MailCategory;
  onSelectCategory: (cat: MailCategory) => void;
  localSearch: string;
  onLocalSearchChange: (val: string) => void;
  isMuted?: boolean;
  activeFolder: MailFolder;
  onDeleteMessageForever: (id: string) => void;
  onRestoreMessage: (id: string) => void;
  onEditDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onSendNow: (id: string) => void;
  onCancelScheduled: (id: string) => void;
  onRemoveReminder: (id: string) => void;
  onEmptyFolder: () => void;
  onNewDraft: (origin?: { x: number; y: number }) => void;
  onBulkMarkRead: (ids: string[], unread: boolean) => void;
  onBulkArchive: (ids: string[]) => void;
  onBulkTrash: (ids: string[]) => void;
  onBulkDeleteForever: (ids: string[]) => void;
  onBulkRestore: (ids: string[]) => void;
  onBulkJunk: (ids: string[]) => void;
  onBulkStar: (ids: string[], starred: boolean) => void;
  onBulkPriority: (ids: string[], high: boolean) => void;
  customFolders?: CustomFolder[];
  folderTitle?: string;
  onBulkMoveFolder: (ids: string[], folder: MailFolder) => void;
  onBulkCopyFolder: (ids: string[], folder: MailFolder) => void;
  onBulkToggleLabel: (ids: string[], labelId: string) => void;
  onForwardAsAttachment: (ids: string[]) => void;
  /** Hide the favourite-contacts strip (sidebar owns it while collapsed). */
  hideFavoriteContacts?: boolean;
}

const FOLDER_META: Record<string, { title: string; empty: string }> = {
  inbox: { title: "صندوق ورودی", empty: "نامه‌ای در صندوق ورودی نیست" },
  drafts: { title: "پیش‌نویس‌ها", empty: "پیش‌نویسی ذخیره نشده است" },
  sent: { title: "ارسال‌شده‌ها", empty: "نامه‌ای ارسال نکرده‌اید" },
  outbox: { title: "صندوق خروجی", empty: "صف ارسال خالی است" },
  junk: { title: "هرزنامه", empty: "هیچ نامه‌ی هرزنامه‌ای یافت نشد" },
  trash: { title: "زباله‌دان", empty: "زباله‌دان خالی است" },
  archive: { title: "بایگانی", empty: "بایگانی خالی است" },
  starred: { title: "ستاره‌دار", empty: "نامه‌ی ستاره‌داری نیست" },
  faculty: { title: "ارشد و دکتری", empty: "نامه‌ای یافت نشد" },
  reminders: { title: "یادآورها", empty: "یادآوری تنظیم نشده است" },
};

const CATEGORY_LABELS: { id: MailCategory; label: string }[] = [
  { id: "all", label: "همه مکاتبات" },
  { id: "educational", label: "آموزشی" },
  { id: "research", label: "پژوهشی" },
  { id: "admin", label: "اداری" },
];

const SORT_OPTIONS: { id: string; label: string }[] = [
  { id: "newest", label: "جدیدترین" },
  { id: "oldest", label: "قدیمی‌ترین" },
  { id: "unread", label: "خوانده‌نشده‌ها" },
  { id: "sender", label: "فرستنده (الفبا)" },
  { id: "subject", label: "موضوع (الفبا)" },
];

const FILTER_OPTIONS: { id: string; label: string }[] = [
  { id: "all", label: "همه نامه‌ها" },
  { id: "unread", label: "خوانده‌نشده" },
  { id: "starred", label: "ستاره‌دار" },
  { id: "attachment", label: "دارای پیوست" },
  { id: "priority", label: "اولویت بالا" },
];

const restrictMessageToList = RestrictToElement.configure({
  element: (operation) =>
    operation.source?.element?.closest(".m01-cards-stack") ?? null,
});

interface SelectedCardShapeProps {
  width: number;
  height: number;
}

const SelectedCardShape: React.FC<SelectedCardShapeProps> = ({
  width,
  height,
}) => {
  if (width <= 0 || height <= 0) return null;

  const s = 1.25;
  const R = 15;
  const W = width;
  const H = height;

  const d = [
    `M ${s + R} ${s}`,
    `L ${W - 44} ${s}`,
    `Q ${W - 36} ${s} ${W - 36} ${s + 8}`,
    `L ${W - 36} 15`,
    `A 21 21 0 0 0 ${W - 15} 36`,
    `L ${W - s - 8} 36`,
    `Q ${W - s} 36 ${W - s} 44`,
    `L ${W - s} ${H - s - R}`,
    `A ${R} ${R} 0 0 1 ${W - s - R} ${H - s}`,
    `L ${s + R} ${H - s}`,
    `A ${R} ${R} 0 0 1 ${s} ${H - s - R}`,
    `L ${s} ${s + R}`,
    `A ${R} ${R} 0 0 1 ${s + R} ${s}`,
    "Z",
  ].join(" ");

  return (
    <svg
      aria-hidden="true"
      width={W}
      height={H + 6}
      viewBox={`0 0 ${W} ${H + 6}`}
      className="m01-selected-shape-svg"
    >
      <path
        d={d}
        transform="translate(0, 5)"
        className="m01-selected-shape-shadow"
      />
      <path d={d} className="m01-selected-shape-body" />
    </svg>
  );
};

interface MessageCardItemProps {
  msg: MailMessage;
  index: number;
  isSelected: boolean;
  isChecked: boolean;
  isUnselecting: boolean;
  isKeptDeselected: boolean;
  mainTickIncluded: boolean;
  senderStoryCount: number;
  senderUnreadCount: number;
  senderOnline?: boolean;
  onToggleMainTick: () => void;
  onRightClickDeselect: (id: string) => void;
  isDragging: boolean;
  dragDisabled: boolean;
  onSelectMessage: (id: string) => void;
  onToggleChecked: (id: string) => void;
  onToggleStar: (id: string, e: React.MouseEvent) => void;
  isDraggingRef: React.MutableRefObject<boolean>;
  isMuted: boolean;
  revealDirection: "left" | "right" | "center";
  folder: MailFolder;
  onDeleteMessageForever: (id: string) => void;
  onRestoreMessage: (id: string) => void;
  onEditDraft: (id: string) => void;
  onDeleteDraft: (id: string) => void;
  onSendNow: (id: string) => void;
  onCancelScheduled: (id: string) => void;
  onRemoveReminder: (id: string) => void;
}

const MessageCardItem: React.FC<MessageCardItemProps> = ({
  msg,
  index,
  isSelected,
  isChecked,
  isUnselecting,
  isKeptDeselected,
  mainTickIncluded,
  senderStoryCount,
  senderUnreadCount,
  senderOnline,
  onToggleMainTick,
  onRightClickDeselect,
  isDragging,
  dragDisabled,
  onSelectMessage,
  onToggleChecked,
  onToggleStar,
  isDraggingRef,
  isMuted,
  revealDirection,
  folder,
  onDeleteMessageForever,
  onRestoreMessage,
  onEditDraft,
  onDeleteDraft,
  onSendNow,
  onCancelScheduled,
  onRemoveReminder,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const {
    ref: setSortableRef,
    handleRef: setSortableHandleRef,
  } = useSortable({
    id: msg.id,
    index,
    disabled: dragDisabled,
    modifiers: [restrictMessageToList],
  });
  const setCardRef = React.useCallback(
    (element: HTMLDivElement | null) => {
      cardRef.current = element;
      setSortableRef(element);
    },
    [setSortableRef],
  );
  const [cardSize, setCardSize] = useState<{ w: number; h: number }>({
    w: 0,
    h: 0,
  });

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;

    const measure = () => {
      const rect = el.getBoundingClientRect();
      const w = Math.round(rect.width * 100) / 100 || el.offsetWidth;
      const h = Math.round(rect.height * 100) / 100 || el.offsetHeight;
      setCardSize((prev) => (prev.w === w && prev.h === h ? prev : { w, h }));
    };

    measure();

    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(el);
      return () => observer.disconnect();
    }
  }, [isSelected]);

  const cardSelected = isSelected && mainTickIncluded;
  const receivedFolders = ["inbox", "starred", "faculty", "archive", "junk", "trash"];
  const showReadStyle = !msg.isUnread && receivedFolders.includes(folder);
  const shapeReady = cardSize.w > 0 && cardSize.h > 0;
  const shaped = (cardSelected || isUnselecting || isKeptDeselected) && shapeReady;
  const [hasRevealed, setHasRevealed] = useState(false);

  const avatarCircle = (
    <>
      <div className="m01-msg-avatar">{msg.senderInitials}</div>
      {senderOnline && (
        <span
          className="m01-msg-avatar-presence m01-msg-avatar-presence--online"
          title="آنلاین"
        />
      )}
    </>
  );

  useEffect(() => {
    const element = cardRef.current;
    if (!element) return;
    if (typeof IntersectionObserver === "undefined") {
      // No observer support: reveal on the next frame instead of synchronously
      // inside the effect body (avoids a cascading render).
      const frame = requestAnimationFrame(() => setHasRevealed(true));
      return () => cancelAnimationFrame(frame);
    }
    const scrollRoot = element.closest(".m01-cards-stack");
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        const rootTop = scrollRoot?.getBoundingClientRect().top ?? 0;
        if (entry.isIntersecting || entry.boundingClientRect.top < rootTop) {
          setHasRevealed(true);
          observer.unobserve(element);
        }
      });
    }, { root: scrollRoot, threshold: 0.08, rootMargin: "0px 0px -8% 0px" });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div
      ref={setCardRef}
      draggable={false}
      onClick={() => {
        if (isDraggingRef.current) return;
        playActivitySound("select-card", isMuted);
        onSelectMessage(msg.id);
      }}
      style={{
        zIndex: isDragging ? 999 : isSelected ? 2 : 1,
      }}
      className={`m01-msg-card ${
        cardSelected ? "m01-msg-card--selected" : ""
      } ${isChecked && !cardSelected ? "m01-msg-card--ticked" : ""} ${shaped ? "m01-msg-card--shaped" : ""} ${showReadStyle ? "m01-msg-card--read" : ""} ${
        isKeptDeselected ? "m01-msg-card--kept-deselected" : ""
      } ${
        isDragging ? "m01-msg-card--dragging" : ""
      } ${hasRevealed ? "m01-msg-card--revealed" : "m01-msg-card--reveal-pending"} m01-msg-card--from-${revealDirection}` }
    >
      <AnimatePresence initial={false}>
        {(cardSelected || isKeptDeselected) && shapeReady && (
          <motion.div
            key="selected-shape"
            className={`m01-selected-shape-wrap ${
              isKeptDeselected ? "m01-selected-shape-wrap--plain" : ""
            }`}
            initial={false}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0, transition: { duration: 0.24, ease: "easeOut" } }}
          >
            <SelectedCardShape width={cardSize.w} height={cardSize.h} />
          </motion.div>
        )}
      </AnimatePresence>

      {(cardSelected || isKeptDeselected) && (
        <button
          type="button"
          className={`m01-corner-check-badge ${
            isKeptDeselected ? "m01-corner-check-badge--empty" : ""
          }`}
          aria-label={isKeptDeselected ? "انتخاب این نامه" : "حذف این نامه از انتخاب‌ها"}
          title={isKeptDeselected ? "انتخاب این نامه" : "حذف این نامه از انتخاب‌ها"}
          onPointerDown={(event) => event.stopPropagation()}
          onClick={(event) => {
            event.stopPropagation();
            if (isKeptDeselected) {
              onSelectMessage(msg.id);
            } else {
              onToggleMainTick();
            }
          }}
          onContextMenu={(event) => {
            event.preventDefault();
            event.stopPropagation();
            onRightClickDeselect(msg.id);
          }}
        >
          {!isKeptDeselected && (
            <Check size={15} strokeWidth={3.2} color="#FFFFFF" />
          )}
        </button>
      )}

      <div className="m01-msg-card-right">
        {!cardSelected && !isKeptDeselected && (
          <button
            type="button"
            className={`m01-msg-check ${isChecked ? "is-checked" : ""}`}
            aria-pressed={isChecked}
            aria-label={isChecked ? "حذف از انتخاب‌ها" : "انتخاب این نامه"}
            title={isChecked ? "حذف از انتخاب‌ها" : "انتخاب این نامه"}
            onPointerDown={(event) => event.stopPropagation()}
            onClick={(event) => {
              event.stopPropagation();
              onToggleChecked(msg.id);
            }}
            onContextMenu={(event) => {
              event.preventDefault();
              event.stopPropagation();
              onRightClickDeselect(msg.id);
            }}
          >
            {isChecked && <Check size={12} strokeWidth={4.5} color="#111111" />}
          </button>
        )}
        <div className="m01-msg-avatar-wrap">{avatarCircle}</div>
        <div className="m01-msg-texts">
          <div className="m01-msg-sender">
            <span>
              {(msg.folder === "sent" || msg.folder === "outbox" || msg.folder === "drafts") &&
                (msg.toRecipients?.length ?? 0) > 0
                ? `به: ${msg.toRecipients?.join("، ")}`
                : msg.senderName}
            </span>
            {folder === "inbox" && senderStoryCount > 1 && (
              <span className="m01-msg-sender-count">
                {senderStoryCount.toLocaleString("fa-IR")} پیام
              </span>
            )}
          </div>
          <div className="m01-msg-subject">
            {msg.isUnread && <span className="m01-msg-unread-dot" aria-hidden="true" />}
            {msg.isUnread && senderUnreadCount > 0 && (
              <span
                className="m01-msg-unread-count"
                aria-label={`${senderUnreadCount.toLocaleString("fa-IR")} خوانده‌نشده`}
              >
                {senderUnreadCount.toLocaleString("fa-IR")}
              </span>
            )}
            {msg.subject}
          </div>
          <div className="m01-msg-preview">{msg.preview}</div>
        </div>
      </div>

      <div className="m01-msg-card-left">
        <div className="m01-msg-time-row">
          <span className="m01-msg-time">{msg.timestamp}</span>
          <button
            ref={setSortableHandleRef}
            type="button"
            className="m01-msg-drag-handle"
            aria-label="جابجایی نامه"
            title="برای جابه‌جایی بکشید"
            onClick={(event) => event.stopPropagation()}
          >
            <GripVertical size={15} aria-hidden="true" />
          </button>
        </div>
        {msg.folder === "outbox" && (
          <span className={`m01-outbox-pill m01-outbox-pill--${msg.outboxState ?? "queued"}`}>
            {msg.outboxState === "failed"
              ? "ارسال ناموفق"
              : msg.outboxState === "scheduled"
                ? `زمان‌بندی‌شده ${msg.scheduledFor ?? ""}`
                : "در صف ارسال"}
          </span>
        )}
        <div className="m01-msg-tags">
          {msg.isHighPriority ? (
            <span className="m01-tag-priority">
              <Pin size={10} />
              <span>{msg.categoryLabel} • اولویت بالا</span>
            </span>
          ) : (
            <span className="m01-tag-normal">{msg.categoryLabel}</span>
          )}
          <motion.button
            type="button"
            whileTap={{ scale: 0.8 }}
            onPointerDown={(e) => e.stopPropagation()}
            onClick={(e) => {
              playActivitySound(msg.isStarred ? "star-off" : "star-on", isMuted);
              onToggleStar(msg.id, e);
            }}
            aria-label="ستاره‌دار کردن"
            className="m01-star-btn"
          >
            <Star
              size={16}
              fill={msg.isStarred ? "#FFD400" : "none"}
              color={msg.isStarred ? "#111111" : showReadStyle ? "#C4C9D4" : "#6B7280"}
            />
          </motion.button>
        </div>
        <div className="m01-msg-row-actions" onClick={(e) => e.stopPropagation()}>
          {(folder === "trash" || folder === "junk") && (
            <>
              <button type="button" className="m01-row-action" title="بازیابی" aria-label="بازیابی نامه" onClick={() => onRestoreMessage(msg.id)}>
                <ArchiveRestore size={14} />
              </button>
              <button type="button" className="m01-row-action m01-row-action--danger" title="حذف همیشگی" aria-label="حذف همیشگی" onClick={() => onDeleteMessageForever(msg.id)}>
                <Trash2 size={14} />
              </button>
            </>
          )}
          {folder === "junk" && (
            <button type="button" className="m01-row-action" title="این هرزنامه نیست" aria-label="این هرزنامه نیست" onClick={() => onRestoreMessage(msg.id)}>
              <ShieldCheck size={14} />
            </button>
          )}
          {folder === "drafts" && (
            <>
              <button type="button" className="m01-row-action" title="ادامه نگارش" aria-label="ادامه نگارش" onClick={() => onEditDraft(msg.id)}>
                <Pencil size={14} />
              </button>
              <button type="button" className="m01-row-action m01-row-action--danger" title="دور انداختن" aria-label="دور انداختن پیش‌نویس" onClick={() => onDeleteDraft(msg.id)}>
                <Trash2 size={14} />
              </button>
            </>
          )}
          {folder === "outbox" && (
            <>
              <button type="button" className="m01-row-action" title="ارسال فوری" aria-label="ارسال فوری" onClick={() => onSendNow(msg.id)}>
                <Send size={14} />
              </button>
              <button type="button" className="m01-row-action m01-row-action--danger" title="لغو ارسال" aria-label="لغو ارسال" onClick={() => onCancelScheduled(msg.id)}>
                <Ban size={14} />
              </button>
            </>
          )}
          {folder === "reminders" && (
            <button type="button" className="m01-row-action" title="لغو یادآور" aria-label="لغو یادآور" onClick={() => onRemoveReminder(msg.id)}>
              <Clock3 size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

export const MessageList: React.FC<MessageListProps> = ({
  contacts,
  selectedContactEmail,
  onSelectContact,
  unreadByEmail,
  storyCountByEmail,
  storyUnreadByEmail,
  onAddContact,
  onOpenStories,
  onQuickCompose,
  messages,
  categoryCountMessages,
  selectedMessageId,
  onSelectMessage,
  onDeselectMessage,
  onToggleStar,
  onReorderMessages,
  activeCategory,
  onSelectCategory,
  localSearch,
  onLocalSearchChange,
  isMuted = false,
  activeFolder,
  onDeleteMessageForever,
  onRestoreMessage,
  onEditDraft,
  onDeleteDraft,
  onSendNow,
  onCancelScheduled,
  onRemoveReminder,
  onEmptyFolder,
  onNewDraft,
  onBulkMarkRead,
  onBulkArchive,
  onBulkTrash,
  onBulkDeleteForever,
  onBulkRestore,
  onBulkJunk,
  onBulkStar,
  onBulkPriority,
  customFolders = [],
  folderTitle,
  onBulkMoveFolder,
  onBulkCopyFolder,
  onBulkToggleLabel,
  onForwardAsAttachment,
  hideFavoriteContacts = false,
}) => {
  const categories = CATEGORY_LABELS.map((tab) => ({
    ...tab,
    count:
      tab.id === "all"
        ? categoryCountMessages.length
        : categoryCountMessages.filter((message) => message.category === tab.id).length,
  }));
  const filterOptions = React.useMemo(
    () =>
      FILTER_OPTIONS.map((option) => ({
        ...option,
        count:
          option.id === "all"
            ? messages.length
            : messages.filter((message) => {
                if (option.id === "unread") return message.isUnread;
                if (option.id === "starred") return message.isStarred;
                if (option.id === "attachment") return message.attachments.length > 0;
                return Boolean(message.isHighPriority);
              }).length,
      })),
    [messages],
  );

  const isDraggingRef = useRef(false);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [checkedIds, setCheckedIds] = useState<Set<string>>(() => new Set());
  const [sortMode, setSortMode] = useState<string>("newest");
  const [sortReversed, setSortReversed] = useState<boolean>(false);
  const [filterMode, setFilterMode] = useState<string>("all");
  const [excludedSelectedId, setExcludedSelectedId] = useState<string | null>(null);
  const [unselectingId, setUnselectingId] = useState<string | null>(null);
  const [keptSelectedId, setKeptSelectedId] = useState<string | null>(null);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [folderPickerMode, setFolderPickerMode] = useState<"move" | "copy" | null>(null);
  const [labelPickerOpen, setLabelPickerOpen] = useState(false);
  const [advSearchOpen, setAdvSearchOpen] = useState(false);
  const [advSender, setAdvSender] = useState("");
  const [advSubject, setAdvSubject] = useState("");
  const [advLabel, setAdvLabel] = useState("");
  const [advOnlyAttachment, setAdvOnlyAttachment] = useState(false);
  const [advOnlyUnread, setAdvOnlyUnread] = useState(false);
  const [advOnlyStarred, setAdvOnlyStarred] = useState(false);
  const [advOnlyPriority, setAdvOnlyPriority] = useState(false);
  const unselectTimerRef = useRef<number | null>(null);

  const hasAdvFilters = Boolean(
    advSender.trim() ||
      advSubject.trim() ||
      advLabel ||
      advOnlyAttachment ||
      advOnlyUnread ||
      advOnlyStarred ||
      advOnlyPriority,
  );

  const resetAdvFilters = () => {
    setAdvSender("");
    setAdvSubject("");
    setAdvLabel("");
    setAdvOnlyAttachment(false);
    setAdvOnlyUnread(false);
    setAdvOnlyStarred(false);
    setAdvOnlyPriority(false);
  };

  const markUnselecting = (id: string) => {
    setUnselectingId(id);
    if (unselectTimerRef.current !== null) {
      window.clearTimeout(unselectTimerRef.current);
    }
    unselectTimerRef.current = window.setTimeout(() => {
      setUnselectingId(null);
      unselectTimerRef.current = null;
    }, 300);
  };

  const visibleMessages = React.useMemo(() => {
    const senderQ = advSender.trim().toLowerCase();
    const subjectQ = advSubject.trim().toLowerCase();
    const filtered = messages.filter((message) => {
      if (filterMode === "unread" && !message.isUnread) return false;
      if (filterMode === "starred" && !message.isStarred) return false;
      if (filterMode === "attachment" && message.attachments.length === 0) return false;
      if (filterMode === "priority" && !message.isHighPriority) return false;
      if (senderQ && !`${message.senderName} ${message.senderEmail}`.toLowerCase().includes(senderQ)) return false;
      if (subjectQ && !message.subject.toLowerCase().includes(subjectQ)) return false;
      if (advLabel && !message.labels?.includes(advLabel)) return false;
      if (advOnlyAttachment && message.attachments.length === 0) return false;
      if (advOnlyUnread && !message.isUnread) return false;
      if (advOnlyStarred && !message.isStarred) return false;
      if (advOnlyPriority && !message.isHighPriority) return false;
      return true;
    });
    if (sortMode === "newest") return filtered;
    const list = [...filtered];
    if (sortMode === "oldest") {
      list.sort(
        (a, b) =>
          parseMessageTimestamp(a.timestamp) - parseMessageTimestamp(b.timestamp),
      );
    } else if (sortMode === "unread") {
      list.sort(
        (a, b) =>
          Number(b.isUnread) - Number(a.isUnread) ||
          parseMessageTimestamp(b.timestamp) - parseMessageTimestamp(a.timestamp),
      );
    } else if (sortMode === "sender") {
      list.sort((a, b) => a.senderName.localeCompare(b.senderName, "fa"));
    } else if (sortMode === "subject") {
      list.sort((a, b) => a.subject.localeCompare(b.subject, "fa"));
    }
    if (sortReversed && sortMode !== "newest" && sortMode !== "oldest") {
      list.reverse();
    }
    return list;
  }, [
    messages,
    sortMode,
    sortReversed,
    filterMode,
    advSender,
    advSubject,
    advLabel,
    advOnlyAttachment,
    advOnlyUnread,
    advOnlyStarred,
    advOnlyPriority,
  ]);

  const REVERSIBLE_SORT_IDS = new Set(["unread", "sender", "subject"]);

  const handleSortSelect = (id: string) => {
    setSortMode(id);
    setSortReversed(false);
  };

  const handleSortReverseSelect = (id: string) => {
    setSortMode(id);
    setSortReversed(REVERSIBLE_SORT_IDS.has(id));
  };

  const effectiveCheckedIds = React.useMemo(() => {
    const set = new Set(checkedIds);
    if (
      selectedMessageId &&
      excludedSelectedId !== selectedMessageId &&
      messages.some((message) => message.id === selectedMessageId)
    ) {
      set.add(selectedMessageId);
    }
    return set;
  }, [checkedIds, selectedMessageId, excludedSelectedId, messages]);

  const handleToggleMainTick = () => {
    if (!selectedMessageId) return;
    playActivitySound("star-off", isMuted);
    setCheckedIds((prev) => {
      const next = new Set(prev);
      next.delete(selectedMessageId);
      return next;
    });
    setExcludedSelectedId(selectedMessageId);
    markUnselecting(selectedMessageId);
    setKeptSelectedId(null);
    onDeselectMessage?.();
  };

  const handleRightClickDeselect = (id: string) => {
    if (!effectiveCheckedIds.has(id)) return;
    playActivitySound("star-off", isMuted);
    setCheckedIds((prev) => {
      if (!prev.has(id)) return prev;
      const next = new Set(prev);
      next.delete(id);
      return next;
    });
    if (id === selectedMessageId) {
      setExcludedSelectedId(id);
      markUnselecting(id);
      setKeptSelectedId(id);
      return;
    }
    setKeptSelectedId((prev) => (prev === id ? null : prev));
  };

  const keptSelectedVisible =
    keptSelectedId !== null &&
    messages.some((message) => message.id === keptSelectedId);
  const isKeptDeselected = Boolean(selectedMessageId) && keptSelectedVisible;

  const contactsByEmail = React.useMemo(
    () => new Map(contacts.map((contact) => [contact.email, contact])),
    [contacts],
  );

  const prevSelectedRef = useRef(selectedMessageId);
  useLayoutEffect(() => {
    const prev = prevSelectedRef.current;
    prevSelectedRef.current = selectedMessageId;
    if (prev && prev !== selectedMessageId) {
      markUnselecting(prev);
      setKeptSelectedId(null);
    }
  }, [selectedMessageId]);

  const checkedCount = messages.reduce(
    (count, message) => count + (effectiveCheckedIds.has(message.id) ? 1 : 0),
    0,
  );
  const manualCheckedCount = messages.reduce(
    (count, message) => count + (checkedIds.has(message.id) ? 1 : 0),
    0,
  );

  const clearAllChecked = () => {
    setCheckedIds(new Set());
    setExcludedSelectedId(selectedMessageId || null);
    setKeptSelectedId(null);
  };

  const [previousManualCount, setPreviousManualCount] = useState(manualCheckedCount);
  if (previousManualCount !== manualCheckedCount) {
    setPreviousManualCount(manualCheckedCount);
    if (manualCheckedCount === 0) {
      setQuickMenuOpen(false);
      setOverflowOpen(false);
    }
  }

  const selectedMessages = messages.filter((message) =>
    effectiveCheckedIds.has(message.id),
  );
  const selectedIds = selectedMessages.map((message) => message.id);
  const allSelectedRead =
    selectedMessages.length > 0 &&
    selectedMessages.every((message) => !message.isUnread);
  const allSelectedStarred =
    selectedMessages.length > 0 &&
    selectedMessages.every((message) => message.isStarred);
  const allSelectedPriority =
    selectedMessages.length > 0 &&
    selectedMessages.every((message) => Boolean(message.isHighPriority));
  const labelsOfSelected: Record<string, boolean> = {};
  MAIL_LABELS.forEach((label) => {
    labelsOfSelected[label.id] =
      selectedMessages.length > 0 &&
      selectedMessages.every((message) => message.labels?.includes(label.id));
  });

  const applyQuickSelect = (kind: "all" | "unread" | "read" | "starred" | "invert") => {
    const nextIds = visibleMessages
      .filter((message) => {
        if (kind === "all") return true;
        if (kind === "unread") return message.isUnread;
        if (kind === "read") return !message.isUnread;
        if (kind === "starred") return message.isStarred;
        return !effectiveCheckedIds.has(message.id);
      })
      .map((message) => message.id);
    const nextSet = new Set(nextIds);
    setCheckedIds(nextSet);
    if (selectedMessageId && !nextSet.has(selectedMessageId)) {
      setExcludedSelectedId(selectedMessageId);
      setKeptSelectedId(selectedMessageId);
    } else {
      setExcludedSelectedId(null);
      setKeptSelectedId(null);
    }
  };

  const folderIs = (folder: MailFolder) => activeFolder === folder;

  const readUnreadAction: OverflowActionItem = allSelectedRead
    ? {
        id: "bulk-unread",
        label: "خوانده‌نشده",
        icon: <Mail size={14} />,
        onClick: () => onBulkMarkRead(selectedIds, true),
        className: "m01-bulk-action",
        ariaLabel: "علامت‌گذاری به‌عنوان خوانده‌نشده",
      }
    : {
        id: "bulk-read",
        label: "خوانده‌شده",
        icon: <MailOpen size={14} />,
        onClick: () => onBulkMarkRead(selectedIds, false),
        className: "m01-bulk-action",
        ariaLabel: "علامت‌گذاری به‌عنوان خوانده‌شده",
      };

  const archiveAction: OverflowActionItem | null = folderIs("drafts")
    ? null
    : folderIs("trash") || folderIs("junk")
      ? {
          id: "bulk-restore",
          label: "بازیابی",
          icon: <ArchiveRestore size={14} />,
          onClick: () => onBulkRestore(selectedIds),
          className: "m01-bulk-action",
          ariaLabel: "بازیابی نامه‌های انتخاب‌شده",
        }
      : folderIs("archive")
        ? {
            id: "bulk-unarchive",
            label: "انتقال به صندوق ورودی",
            icon: <MailOpen size={14} />,
            onClick: () => onBulkRestore(selectedIds),
            className: "m01-bulk-action",
            ariaLabel: "انتقال به صندوق ورودی",
          }
        : {
            id: "bulk-archive",
            label: "بایگانی",
            icon: <Archive size={14} />,
            onClick: () => onBulkArchive(selectedIds),
            className: "m01-bulk-action",
            ariaLabel: "بایگانی نامه‌های انتخاب‌شده",
          };

  const deleteAction: OverflowActionItem =
    folderIs("trash") || folderIs("junk") || folderIs("drafts")
      ? {
          id: "bulk-delete-forever",
          label: folderIs("drafts") ? "حذف پیش‌نویس‌ها" : "حذف همیشگی",
          icon: <Trash2 size={14} />,
          onClick: () => onBulkDeleteForever(selectedIds),
          className: "m01-bulk-action m01-bulk-action--danger",
          ariaLabel: "حذف همیشگی نامه‌های انتخاب‌شده",
        }
      : {
          id: "bulk-trash",
          label: "حذف",
          icon: <Trash2 size={14} />,
          onClick: () => onBulkTrash(selectedIds),
          className: "m01-bulk-action m01-bulk-action--danger",
          ariaLabel: "انتقال نامه‌های انتخاب‌شده به زباله‌دان",
        };

  const escapeHtml = (value: string) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");

  const bulkDownloadEml = () => {
    selectedMessages.forEach((message) => {
      const body = [
        message.greeting,
        ...message.bodyParagraphs,
        message.signature,
      ]
        .filter(Boolean)
        .join("\n\n");
      const eml = [
        `From: ${message.senderName} <${message.senderEmail}>`,
        ...(message.toRecipients?.length
          ? [`To: ${message.toRecipients.join(", ")}`]
          : []),
        `Subject: ${message.subject}`,
        `Date: ${message.timestamp}`,
        `Message-ID: <${message.id}@email.local>`,
        "MIME-Version: 1.0",
        'Content-Type: text/plain; charset="UTF-8"',
        "Content-Transfer-Encoding: 8bit",
        "",
        body,
      ].join("\r\n");
      const url = URL.createObjectURL(
        new Blob([eml], { type: "message/rfc822;charset=utf-8" }),
      );
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `${message.id}.eml`;
      anchor.click();
      URL.revokeObjectURL(url);
    });
  };

  const bulkPrint = () => {
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const articles = selectedMessages
      .map((message) => {
        const paragraphs = [
          message.greeting,
          ...message.bodyParagraphs,
          message.signature,
        ]
          .filter(Boolean)
          .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
          .join("");
        return `<article style="margin-bottom:24px"><h2>${escapeHtml(message.subject)}</h2><p>از: ${escapeHtml(message.senderName)} (${escapeHtml(message.senderEmail)}) — ${escapeHtml(message.timestamp)}</p>${paragraphs}</article>`;
      })
      .join("");
    printWindow.document.write(
      `<!DOCTYPE html><html dir="rtl" lang="fa"><head><meta charset="utf-8"><title>چاپ مکاتبات</title></head><body>${articles}<script>window.onload = function () { window.print(); }</script></body></html>`,
    );
    printWindow.document.close();
  };

  const statusItems: OverflowActionItem[] = [];
  if (!folderIs("drafts")) {
    statusItems.push({
      id: "bulk-star",
      label: allSelectedStarred ? "برداشتن ستاره" : "افزودن ستاره",
      icon: <Star size={14} />,
      onClick: () => onBulkStar(selectedIds, !allSelectedStarred),
      className: "m01-bulk-action",
      ariaLabel: "افزودن یا برداشتن ستاره",
    });
    statusItems.push({
      id: "bulk-priority",
      label: allSelectedPriority ? "لغو اولویت بالا" : "تعیین اولویت بالا",
      icon: <Pin size={14} />,
      onClick: () => onBulkPriority(selectedIds, !allSelectedPriority),
      className: "m01-bulk-action",
      ariaLabel: "تغییر اولویت بالا",
    });
    statusItems.push({
      id: "bulk-unread",
      label: "علامت‌گذاری به عنوان خوانده‌نشده",
      icon: <Mail size={14} />,
      onClick: () => onBulkMarkRead(selectedIds, true),
      className: "m01-bulk-action",
      ariaLabel: "علامت‌گذاری به‌عنوان خوانده‌نشده",
    });
  }
  if (folderIs("junk")) {
    statusItems.push({
      id: "bulk-not-spam",
      label: "هرزنامه نیست",
      icon: <ShieldCheck size={14} />,
      onClick: () => onBulkRestore(selectedIds),
      className: "m01-bulk-action",
      ariaLabel: "این نامه‌ها هرزنامه نیستند",
    });
  } else if (!folderIs("drafts") && !folderIs("trash")) {
    statusItems.push({
      id: "bulk-junk",
      label: "گزارش هرزنامه (اسپم)",
      icon: <ShieldAlert size={14} />,
      onClick: () => onBulkJunk(selectedIds),
      className: "m01-bulk-action",
      ariaLabel: "گزارش هرزنامه",
    });
  }

  const overflowGroups: OverflowActionGroup[] = [
    {
      id: "organize",
      label: "سازمان‌دهی و انتقال",
      items: [
        {
          id: "bulk-move-folder",
          label: "انتقال به پوشه...",
          icon: <FolderInput size={14} />,
          onClick: () => setFolderPickerMode("move"),
          className: "m01-bulk-action",
          ariaLabel: "انتقال به پوشه",
        },
        {
          id: "bulk-copy-folder",
          label: "کپی به پوشه...",
          icon: <Copy size={14} />,
          onClick: () => setFolderPickerMode("copy"),
          className: "m01-bulk-action",
          ariaLabel: "کپی به پوشه",
        },
        {
          id: "bulk-labels",
          label: "برچسب‌گذاری...",
          icon: <Tags size={14} />,
          onClick: () => setLabelPickerOpen(true),
          className: "m01-bulk-action",
          ariaLabel: "برچسب‌گذاری",
        },
      ],
    },
    ...(statusItems.length > 0
      ? [
          {
            id: "status",
            label: "وضعیت و نشان‌گذاری",
            items: statusItems,
          },
        ]
      : []),
    {
      id: "others",
      label: "اقدامات دیگر",
      items: [
        {
          id: "bulk-forward-attachment",
          label: "هدایت به عنوان پیوست",
          icon: <Paperclip size={14} />,
          onClick: () => onForwardAsAttachment(selectedIds),
          className: "m01-bulk-action",
          ariaLabel: "هدایت به عنوان پیوست",
        },
        {
          id: "bulk-download-eml",
          label: "دانلود مکاتبات (.eml)",
          icon: <Download size={14} />,
          onClick: bulkDownloadEml,
          className: "m01-bulk-action",
          ariaLabel: "دانلود مکاتبات با فرمت eml",
        },
        {
          id: "bulk-print",
          label: "چاپ مکاتبات",
          icon: <Printer size={14} />,
          onClick: bulkPrint,
          className: "m01-bulk-action",
          ariaLabel: "چاپ مکاتبات",
        },
      ],
    },
  ];

  const primaryDockActions = [
    readUnreadAction,
    ...(archiveAction ? [archiveAction] : []),
    deleteAction,
  ];

  const handleToggleChecked = (id: string) => {
    playActivitySound(checkedIds.has(id) ? "star-off" : "star-on", isMuted);
    setCheckedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  return (
    <section className="m01-list-column">
      {!hideFavoriteContacts && (
      <FavoriteContacts
        contacts={contacts}
        selectedContactEmail={selectedContactEmail}
        onSelectContact={(email) => {
          playActivitySound("select-card", isMuted);
          onSelectContact(email);
        }}
        storyUnreadByEmail={storyUnreadByEmail}
        onAddContact={onAddContact}
        onUiSound={(tone) =>
          playActivitySound(tone === "toggle" ? "tab-switch" : "default", isMuted)
        }
        onOpenStories={(email) => {
          playActivitySound("select-card", isMuted);
          onOpenStories(email, "contacts");
        }}
      />
      )}

      <AnimatePresence initial={false}>
        {activeFolder === "inbox" && selectedContactEmail && (
          <motion.div
            key="contact-filter-banner"
            className="m01-contact-filter-banner"
            initial={{ opacity: 0, y: -14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.97 }}
            transition={{ duration: 0.24, ease: "easeOut" }}
          >
          <div className="m01-contact-filter-info">
            <span className="m01-contact-filter-title">
              مکاتبات با{" "}
              {contacts.find((contact) => contact.email === selectedContactEmail)
                ?.name ?? selectedContactEmail}
            </span>
            <span className="m01-contact-filter-sub">
              {contacts.find((contact) => contact.email === selectedContactEmail)
                ?.role ?? ""}
              {contacts.find((contact) => contact.email === selectedContactEmail)
                ? " • "
                : ""}
              {selectedContactEmail}
            </span>
          </div>
          <div className="m01-contact-filter-actions">
            <button
              type="button"
              className="m01-contact-filter-close"
              onClick={() => onSelectContact(null)}
            >
              <X size={13} strokeWidth={2.6} />
              <span>لغو فیلتر</span>
            </button>
            <button
              type="button"
              className="m01-contact-filter-compose"
              onClick={() => onQuickCompose(selectedContactEmail)}
            >
              <Plus size={13} strokeWidth={2.6} />
              <span>مکاتبه سریع</span>
            </button>
          </div>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="m01-inbox-title-row">
        <h2 className="m01-inbox-title">{folderTitle ?? FOLDER_META[activeFolder]?.title ?? "مکاتبات"}</h2>
        {activeFolder === "inbox" ? (
          <span className="m01-inbox-red-badge">
            {messages.filter((message) => message.isUnread).length.toLocaleString("fa-IR")}
          </span>
        ) : (
          <span className={`m01-inbox-count-badge ${activeFolder === "trash" || activeFolder === "junk" ? "m01-inbox-count-badge--muted" : ""}`}>
            {messages.length.toLocaleString("fa-IR")}
          </span>
        )}
        {activeFolder === "trash" && (
          <span className="m01-folder-note">نامه‌های زباله‌دان پس از ۳۰ روز خودکار پاک می‌شوند</span>
        )}
        {activeFolder === "drafts" && (
          <button
            type="button"
            className="m01-folder-action"
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              onNewDraft({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
            }}
          >
            <Plus size={13} />
            <span>نگارش جدید</span>
          </button>
        )}
        {(activeFolder === "trash" || activeFolder === "junk") && messages.length > 0 && (
          <button type="button" className="m01-folder-action m01-folder-action--danger" onClick={onEmptyFolder}>
            <Trash2 size={13} />
            <span>{activeFolder === "trash" ? "خالی کردن زباله‌دان" : "خالی کردن هرزنامه"}</span>
          </button>
        )}

        <div className="m01-title-actions">
          <CategoryGlassSelect
            options={SORT_OPTIONS}
            value={sortMode}
            isMuted={isMuted}
            icon={<ArrowUpDown size={13} strokeWidth={2.6} />}
            onSelect={handleSortSelect}
            onReverseSelect={handleSortReverseSelect}
          />
          <CategoryGlassSelect
            options={filterOptions}
            value={filterMode}
            isMuted={isMuted}
            icon={<Filter size={13} strokeWidth={2.6} />}
            onSelect={setFilterMode}
          />
        </div>
      </div>



      {(activeFolder === "inbox" || activeFolder === "starred" || activeFolder === "faculty") && (
        <div className="m01-tabs-row" role="tablist" aria-label="دسته‌بندی مکاتبات">
          {categories.map((tab) => {
            const isActive = activeCategory === tab.id;
            return (
              <PluckedTab
                key={tab.id}
                label={`${tab.label} (${tab.count})`}
                isActive={isActive}
                onSelect={() => {
                  playActivitySound("tab-switch", isMuted);
                  onSelectCategory(tab.id);
                }}
              />
            );
          })}
        </div>
      )}

      <div className="m01-local-search">
        <Search size={15} className="m01-local-search-icon" />
        <input
          type="text"
          data-local-search-input="true"
          value={localSearch}
          onChange={(e) => onLocalSearchChange(e.target.value)}
          placeholder="جست‌وجو در صندوق... (/)"
          className="m01-local-search-input"
        />
        <button
          type="button"
          className={`m01-sec-icon-btn ${advSearchOpen || hasAdvFilters ? "m01-sec-icon-btn--star is-starred" : ""}`}
          aria-expanded={advSearchOpen}
          aria-label="جست‌وجوی پیشرفته"
          title="فیلترهای جست‌وجوی پیشرفته"
          onClick={() => setAdvSearchOpen((open) => !open)}
        >
          <Filter size={13} />
        </button>
      </div>

      {advSearchOpen && (
        <div className="m01-adv-search-panel" aria-label="جست‌وجوی پیشرفته">
          <label className="m01-adv-search-field">
            <span>فرستنده</span>
            <input
              type="text"
              value={advSender}
              onChange={(e) => setAdvSender(e.target.value)}
              placeholder="نام یا ایمیل فرستنده..."
            />
          </label>
          <label className="m01-adv-search-field">
            <span>موضوع</span>
            <input
              type="text"
              value={advSubject}
              onChange={(e) => setAdvSubject(e.target.value)}
              placeholder="بخشی از موضوع..."
            />
          </label>
          <label className="m01-adv-search-field" style={{ gridColumn: "1 / -1" }}>
            <span>برچسب</span>
            <select value={advLabel} onChange={(e) => setAdvLabel(e.target.value)}>
              <option value="">همه برچسب‌ها</option>
              {MAIL_LABELS.map((label) => (
                <option key={label.id} value={label.id}>
                  {label.name}
                </option>
              ))}
            </select>
          </label>
          <div className="m01-adv-search-toggles">
            <button
              type="button"
              className={`m01-section-chip ${advOnlyUnread ? "is-active" : ""}`}
              onClick={() => setAdvOnlyUnread((v) => !v)}
            >
              خوانده‌نشده
            </button>
            <button
              type="button"
              className={`m01-section-chip ${advOnlyStarred ? "is-active" : ""}`}
              onClick={() => setAdvOnlyStarred((v) => !v)}
            >
              ستاره‌دار
            </button>
            <button
              type="button"
              className={`m01-section-chip ${advOnlyAttachment ? "is-active" : ""}`}
              onClick={() => setAdvOnlyAttachment((v) => !v)}
            >
              دارای پیوست
            </button>
            <button
              type="button"
              className={`m01-section-chip ${advOnlyPriority ? "is-active" : ""}`}
              onClick={() => setAdvOnlyPriority((v) => !v)}
            >
              اولویت بالا
            </button>
            {hasAdvFilters && (
              <button
                type="button"
                className="m01-section-chip"
                onClick={resetAdvFilters}
              >
                پاک‌کردن فیلترها
              </button>
            )}
          </div>
        </div>
      )}

      {messages.length === 0 && (
        <div className="m01-folder-empty">
          <span>{FOLDER_META[activeFolder]?.empty ?? "موردی یافت نشد"}</span>
        </div>
      )}

      <DragDropProvider
        plugins={(plugins) =>
          plugins.map((plugin) => {
            if (plugin === Feedback) {
              return Feedback.configure({ dropAnimation: null });
            }
            if (plugin === AutoScroller) {
              return AutoScroller.configure({ threshold: { x: 0, y: 0.2 } });
            }
            return plugin;
          })
        }
        onDragStart={({ operation }) => {
          const source = operation.source;
          if (!isSortable(source)) return;

          const id = String(source.id);
          isDraggingRef.current = true;
          setDraggingId(id);
          playActivitySound("select-card", isMuted);
        }}
        onDragEnd={(event) => {
          const source = event.operation.source;
          if (!event.canceled && isSortable(source)) {
            const draggedId = String(source.id);
            const target = visibleMessages[source.index];
            if (source.index !== source.initialIndex && target) {
              playActivitySound("reorder-swap", isMuted);
              onReorderMessages(draggedId, target.id);
            }
          }

          setDraggingId(null);
          window.setTimeout(() => {
            isDraggingRef.current = false;
          }, 50);
        }}
      >
        <div
          className={`m01-cards-stack m01-custom-scroll ${
            draggingId ? "m01-cards-stack--dragging" : ""
          }`}
          style={{ overflowAnchor: "none" }}
          onScroll={(event) => {
            if (event.currentTarget.scrollLeft !== 0) {
              event.currentTarget.scrollLeft = 0;
            }
          }}
        >
          {visibleMessages.map((msg, index) => (
            <MessageCardItem
              key={msg.id}
              msg={msg}
              index={index}
              isSelected={msg.id === selectedMessageId}
              isChecked={effectiveCheckedIds.has(msg.id)}
              isUnselecting={unselectingId === msg.id}
              isKeptDeselected={isKeptDeselected && keptSelectedId === msg.id}
              mainTickIncluded={effectiveCheckedIds.has(msg.id)}
              senderStoryCount={storyCountByEmail[msg.senderEmail] ?? 0}
              senderUnreadCount={unreadByEmail[msg.senderEmail] ?? 0}
              senderOnline={contactsByEmail.get(msg.senderEmail)?.isOnline}
              onToggleMainTick={handleToggleMainTick}
              onRightClickDeselect={handleRightClickDeselect}
              isDragging={draggingId === msg.id}
              dragDisabled={sortMode !== "newest" || filterMode !== "all"}
              onSelectMessage={(id) => {
                setExcludedSelectedId(null);
                setKeptSelectedId(null);
                onSelectMessage(id);
              }}
              onToggleChecked={handleToggleChecked}
              onToggleStar={onToggleStar}
              isDraggingRef={isDraggingRef}
              isMuted={isMuted}
              revealDirection={index % 3 === 0 ? "right" : index % 3 === 1 ? "left" : "center"}
              folder={activeFolder}
              onDeleteMessageForever={onDeleteMessageForever}
              onRestoreMessage={onRestoreMessage}
              onEditDraft={onEditDraft}
              onDeleteDraft={onDeleteDraft}
              onSendNow={onSendNow}
              onCancelScheduled={onCancelScheduled}
              onRemoveReminder={onRemoveReminder}
            />
          ))}
        </div>
      </DragDropProvider>

      <AnimatePresence>
        {manualCheckedCount >= 1 && (
          <motion.div
            key="bulk-dock"
            className="m01-bulk-dock"
            initial={{ y: 90, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 90, opacity: 0 }}
            transition={{ type: "spring", stiffness: 420, damping: 32 }}
          >
            {(quickMenuOpen || overflowOpen) && (
              <div
                className="m01-bulk-backdrop"
                onClick={() => {
                  setQuickMenuOpen(false);
                  setOverflowOpen(false);
                }}
              />
            )}
            <div className="m01-bulk-dock-counter">
              <span className="m01-bulk-counter-check" aria-hidden="true">
                <Check size={13} strokeWidth={3} color="#FFFFFF" />
              </span>
              <button
                type="button"
                className="m01-bulk-counter"
                aria-expanded={quickMenuOpen}
                onClick={() => {
                  setQuickMenuOpen((open) => !open);
                  setOverflowOpen(false);
                }}
              >
                <span>
                  {checkedCount.toLocaleString("fa-IR")} پیام انتخاب شد
                </span>
                <ChevronDown
                  size={13}
                  strokeWidth={2.6}
                  style={{
                    transform: quickMenuOpen ? "rotate(180deg)" : undefined,
                  }}
                />
              </button>
            </div>
            <div className="m01-bulk-dock-divider" aria-hidden="true" />
            <OverflowActions
              primaryActions={primaryDockActions}
              overflowGroups={overflowGroups}
              expanded={overflowOpen}
              onExpandedChange={(expanded) => {
                setOverflowOpen(expanded);
                if (expanded) setQuickMenuOpen(false);
              }}
              size="sm"
              openLabel="عملیات بیشتر"
              closeLabel="بستن عملیات"
              toggleLabel="بیشتر"
              toggleCloseLabel="بستن"
              collapseOnAction
              classNames={{
                root: "m01-bulk-overflow-root",
                track: "m01-bulk-actions-track",
                overflowMenu: "m01-bulk-menu",
                overflowGroupLabel: "m01-bulk-menu-group-label",
                overflowAction: "m01-bulk-menu-action",
                toggle: "m01-bulk-toggle m01-bulk-toggle--dark",
              }}
            />
            <button
              type="button"
              className="m01-bulk-clear m01-bulk-clear--labeled"
              aria-label="لغو انتخاب‌ها"
              title="لغو انتخاب‌ها"
              onClick={clearAllChecked}
            >
              <X size={14} strokeWidth={2.8} />
              <span className="m01-dock-label">لغو</span>
            </button>
            {quickMenuOpen && (
              <div className="m01-quick-select-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    applyQuickSelect("all");
                    setQuickMenuOpen(false);
                  }}
                >
                  همه
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    applyQuickSelect("unread");
                    setQuickMenuOpen(false);
                  }}
                >
                  خوانده‌نشده‌ها
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    applyQuickSelect("read");
                    setQuickMenuOpen(false);
                  }}
                >
                  خوانده‌شده‌ها
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    applyQuickSelect("starred");
                    setQuickMenuOpen(false);
                  }}
                >
                  ستاره‌دارها
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    applyQuickSelect("invert");
                    setQuickMenuOpen(false);
                  }}
                >
                  معکوس کردن انتخاب
                </button>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {folderPickerMode && (
        <FolderPickerModal
          mode={folderPickerMode}
          count={selectedIds.length}
          customFolders={customFolders}
          onClose={() => setFolderPickerMode(null)}
          onSelect={(folder) => {
            if (folderPickerMode === "move") onBulkMoveFolder(selectedIds, folder);
            else onBulkCopyFolder(selectedIds, folder);
            setFolderPickerMode(null);
          }}
        />
      )}
      {labelPickerOpen && (
        <LabelPickerModal
          labels={MAIL_LABELS}
          labelsOfSelected={labelsOfSelected}
          onClose={() => setLabelPickerOpen(false)}
          onToggle={(labelId) => onBulkToggleLabel(selectedIds, labelId)}
        />
      )}
    </section>
  );
};
