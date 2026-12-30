import React, { Suspense, lazy, useCallback, useEffect, useState, useMemo, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { InboxSidebar } from "./InboxSidebar";
import { FavoriteContacts } from "./FavoriteContacts";
import { useSidebarPrefs } from "./useSidebarPrefs";
import { deleteAttachment, listAttachmentIds, putAttachment, blobUrlForAttachment } from "../../services/attachmentStore";
import { useSectionData } from "../../services/sectionStore";
import { Mail, Users, FolderOpen } from "lucide-react";
import type { GlassSearchItem, GlassSearchLayer } from "../shared/GlassSearch";
import type { AppNotification } from "../shared/NotificationBell";
import { MessageList } from "./MessageList";
import { AddFavoriteContactModal } from "./AddFavoriteContactModal";
import { MessageReader } from "./MessageReader";
import type { ActiveSection } from "../sections/SectionRouter";
import type { ComposeDraft, ComposeRequest } from "./ComposeWindow";
import { formatScheduledDateTime } from "./composeSchedule";

const ContactStoryViewer = lazy(() =>
  import("./ContactStoryViewer").then((m) => ({ default: m.ContactStoryViewer })),
);
const TemplateGallery = lazy(() =>
  import("./TemplateGallery").then((m) => ({ default: m.TemplateGallery })),
);
const SectionRouter = lazy(() =>
  import("../sections/SectionRouter").then((m) => ({ default: m.SectionRouter })),
);
const ComposeWindow = lazy(() =>
  import("./ComposeWindow").then((m) => ({ default: m.ComposeWindow })),
);
import {
  FAVORITE_CONTACTS,
  INITIAL_MESSAGES,
  FOLDER_MESSAGES,
  INITIAL_TEMPLATES,
} from "../../data/mockMessages";
import { sortMessagesNewestFirst } from "../../utils/mailSort";
import { playActivitySound } from "../../utils/soundEffects";
import type {
  FavoriteContact,
  CustomFolder,
  MailCategory,
  MailFolder,
  MailMessage,
  MailTemplate,
  SidebarSectionId,
  StoryOrigin,
} from "../../types/mail";
import { useTelegraphAudio } from "../../hooks/useTelegraphAudio";
import { SoundContext, installGlobalClickSounds } from "../../context/sound";
import "../../styles/inbox.css";
import "../../styles/sections.css";

interface InboxM01PageProps {
  userName?: string;
  userEmail?: string;
  isNightShift: boolean;
  onToggleNightShift: () => void;
  onLogout: () => void;
}

let localMessageSeq = 0;

const seedLocalMessageSeq = (list: MailMessage[]): number =>
  list.reduce((max, msg) => {
    const localMatch = /^local-(\d+)$/.exec(msg.id);
    const copyMatch = /-copy-(\d+)$/.exec(msg.id);
    const num = localMatch ? Number(localMatch[1]) : copyMatch ? Number(copyMatch[1]) : 0;
    return Math.max(max, num);
  }, 0);

const normalizeThreadSubject = (subject: string): string =>
  (subject ?? "")
    .replace(/^(\s*(پاسخ|ارجاع|re|fwd|fw)\s*[:：]\s*)+/i, "")
    .trim()
    .toLocaleLowerCase();

const MESSAGES_STORAGE_KEY = "ustmb.mail.messages.v1";

const CORRESPONDENCE_CATEGORY_LABELS = {
  educational: "آموزشی",
  research: "پژوهشی",
  admin: "اداری",
} satisfies Record<NonNullable<ComposeDraft["category"]>, string>;

const splitAddresses = (value: string): string[] =>
  value
    .split(/[,;\s]+/)
    .map((address) => address.trim())
    .filter(Boolean);

const buildMessageFromDraft = (
  draft: ComposeDraft,
  folder: MailFolder,
  fallbackUser: { name: string; email: string; role: string },
  explicitId?: string,
): MailMessage => {
  const id = explicitId ?? `local-${(localMessageSeq += 1)}`;
  const category = draft.category ?? "admin";
  const senderName = draft.fromName?.trim() || fallbackUser.name;
  const senderEmail = draft.fromEmail?.trim() || fallbackUser.email;
  const recipients = splitAddresses(draft.to);
  const ccRecipients = splitAddresses(draft.cc);
  const bccRecipients = splitAddresses(draft.bcc);
  const priority = draft.priority ?? (draft.isHighPriority ? "urgent" : "normal");
  const isHighPriority =
    draft.isHighPriority ||
    priority === "important" ||
    priority === "urgent" ||
    priority === "critical";
  const scheduledLabel =
    draft.schedule === "custom" && draft.scheduledAt
      ? formatScheduledDateTime(draft.scheduledAt)
      : draft.schedule === "end-of-day"
        ? "امروز انتهای وقت اداری"
        : draft.schedule === "next-week"
          ? "شنبه هفته آینده ۰۸:۰۰"
          : undefined;
  const built = attachmentsFromDraft(draft, `att-${id}`);
  return {
    id,
    senderName,
    senderDepartment: fallbackUser.role,
    senderDept: fallbackUser.role,
    senderEmail,
    senderInitials: senderName.trim().slice(0, 2) || "مح",
    letterCode:
      folder === "outbox"
        ? draft.schedule === "now"
          ? "در صف ارسال"
          : "زمان‌بندی‌شده"
        : folder === "drafts"
          ? "پیش‌نویس"
          : "—",
    subject: draft.subject || "(بدون موضوع)",
    preview: draft.body.slice(0, 80) || "(بدون متن)",
    greeting: "",
    bodyGreeting: "",
    bodyParagraphs: draft.body.split(/\n{2,}/).filter(Boolean),
    bodyHtml: draft.bodyHtml,
    signature: "",
    bodySignOff: "",
    timestamp: folder === "outbox" && scheduledLabel ? scheduledLabel : "همین حالا",
    category,
    categoryLabel: CORRESPONDENCE_CATEGORY_LABELS[category],
    isHighPriority,
    priority,
    sensitivity: draft.sensitivity ?? "normal",
    requestReadReceipt: Boolean(draft.requestReadReceipt),
    requestDeliveryReceipt: Boolean(draft.requestDeliveryReceipt),
    fromIdentityId: draft.fromIdentityId,
    signatureId: draft.signatureId,
    isStarred: false,
    isUnread: false,
    folder,
    toRecipients: recipients,
    ccRecipients: ccRecipients.length ? ccRecipients : undefined,
    bccRecipients: bccRecipients.length ? bccRecipients : undefined,
    outboxState:
      folder === "outbox" ? (draft.schedule === "now" ? "queued" : "scheduled") : undefined,
    scheduledFor: scheduledLabel,
    attachments: built.list,
    attachmentFiles: built.files,
  };
};

const formatAttachmentBytes = (bytes: number) => {
  if (!bytes) return "—";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

const attachmentsFromDraft = (
  draft: ComposeDraft,
  idPrefix: string,
): { list: MailMessage["attachments"]; files: NonNullable<MailMessage["attachmentFiles"]> } => {
  const source =
    draft.attachmentFiles && draft.attachmentFiles.length > 0
      ? draft.attachmentFiles
      : (draft.attachments ?? []).map((name, index) => ({
          id: `legacy-${index}`,
          name,
          size: 0,
          type: "",
        }));
  const list = source.map((att, index) => {
    const lower = att.name.toLowerCase();
    const type: MailMessage["attachments"][number]["type"] = lower.endsWith(".xlsx")
      ? "xlsx"
      : lower.endsWith(".docx")
        ? "docx"
        : "pdf";
    const stableId =
      (att as { id?: string }).id || `${idPrefix}-${index}`;
    return {
      id: stableId,
      name: att.name,
      size: formatAttachmentBytes(att.size),
      type,
    };
  });
  const files = source.map((att, index) => {
    const stableId =
      (att as { id?: string }).id || `${idPrefix}-${index}`;
    const existingStorageId = (att as { storageId?: string }).storageId;
    return {
      id: stableId,
      storageId: existingStorageId ?? stableId,
      name: att.name,
      size: att.size,
      type: att.type,
      file: (att as { file?: File }).file,
      blobUrl: (att as { blobUrl?: string }).blobUrl,
    };
  });
  return { list, files };
};

export const InboxM01Page: React.FC<InboxM01PageProps> = ({
  userName: propUserName,
  userEmail: propUserEmail,
  isNightShift,
  onToggleNightShift,
  onLogout,
}) => {
  const { profile } = useSectionData();
  const userName = profile.name || propUserName || "محمد حسینی";
  const userEmail = profile.email || propUserEmail || "m.hosseini@ustmb.ac.ir";
  const userRole = profile.role || "کارشناس آموزش";
  const currentUser = useMemo(
    () => ({ name: userName, email: userEmail, role: userRole }),
    [userName, userEmail, userRole],
  );

  const [messages, setMessages] = useState<MailMessage[]>(() => {
    const seed = sortMessagesNewestFirst([...INITIAL_MESSAGES, ...FOLDER_MESSAGES]);
    let initial = seed;
    if (typeof window !== "undefined") {
      try {
        const raw = window.localStorage.getItem(MESSAGES_STORAGE_KEY);
        if (raw) {
          const stored = JSON.parse(raw) as MailMessage[];
          if (Array.isArray(stored) && stored.length > 0) {
            initial = stored;
          }
        }
      } catch {
        /* fallback to seed */
      }
    }
    // Restore the sequence counter above any persisted local-* / -copy-* ids
    // so new messages created after a reload never collide.
    localMessageSeq = Math.max(localMessageSeq, seedLocalMessageSeq(initial));
    return initial;
  });

  const persistedAttachmentIdsRef = useRef<Set<string>>(new Set());

  const getStorageId = (
    messageId: string,
    index: number,
    file: NonNullable<MailMessage["attachmentFiles"]>[number],
  ) => file.storageId ?? file.id ?? `${messageId}::${index}::${file.name}`;

  useEffect(() => {
    const serializable = messages.map((message) => ({
      ...message,
      attachmentFiles: message.attachmentFiles?.map((file, index) => ({
        id: file.id,
        name: file.name,
        size: file.size,
        type: file.type,
        // Stable storageId per attachment (survives deleting earlier items).
        storageId: getStorageId(message.id, index, file),
        blobUrl: undefined,
      })),
    }));
    try {
      window.localStorage.setItem(MESSAGES_STORAGE_KEY, JSON.stringify(serializable));
    } catch {
      /* storage unavailable: the mailbox stays in memory for this session */
    }
    // Persist only newly attached File payloads into IndexedDB (avoid redundant rewrites).
    messages.forEach((message) => {
      message.attachmentFiles?.forEach((file, index) => {
        if (!file.file) return;
        const sid = getStorageId(message.id, index, file);
        if (persistedAttachmentIdsRef.current.has(sid)) return;
        persistedAttachmentIdsRef.current.add(sid);
        void putAttachment(sid, file.file).then((ok) => {
          if (!ok) persistedAttachmentIdsRef.current.delete(sid);
        });
      });
    });
  }, [messages]);

  // Remove attachment payloads whose message/attachment no longer exists.
  const liveAttachmentIds = useMemo(() => {
    const ids = new Set<string>();
    messages.forEach((message) => {
      message.attachmentFiles?.forEach((file, index) => {
        ids.add(getStorageId(message.id, index, file));
      });
    });
    return ids;
  }, [messages]);
  useEffect(() => {
    let cancelled = false;
    void listAttachmentIds().then((stored) => {
      if (cancelled) return;
      stored.forEach((id) => {
        if (!liveAttachmentIds.has(id)) {
          persistedAttachmentIdsRef.current.delete(id);
          void deleteAttachment(id);
        }
      });
    });
    return () => {
      cancelled = true;
    };
  }, [liveAttachmentIds]);
  // After a reload the attachment payloads come back from IndexedDB as object URLs.
  useEffect(() => {
    let cancelled = false;
    const createdUrls: string[] = [];
    const hydrate = async () => {
      const restored: { messageId: string; index: number; blobUrl: string }[] = [];
      for (const message of messages) {
        const files = message.attachmentFiles ?? [];
        for (let index = 0; index < files.length; index += 1) {
          const file = files[index];
          const storageId = file.storageId;
          if (!storageId || file.file || file.blobUrl) continue;
          const url = await blobUrlForAttachment(storageId);
          if (!url) continue;
          createdUrls.push(url);
          persistedAttachmentIdsRef.current.add(storageId);
          restored.push({ messageId: message.id, index, blobUrl: url });
        }
      }
      if (cancelled || restored.length === 0) return;
      setMessages((prev) =>
        prev.map((message) => {
          const hits = restored.filter((item) => item.messageId === message.id);
          if (hits.length === 0) return message;
          return {
            ...message,
            attachmentFiles: message.attachmentFiles?.map((file, index) => {
              const hit = hits.find((item) => item.index === index);
              return hit ? { ...file, blobUrl: hit.blobUrl } : file;
            }),
          };
        }),
      );
    };
    void hydrate();
    return () => {
      cancelled = true;
      createdUrls.forEach((url) => URL.revokeObjectURL(url));
    };
    // Only once on mount: later changes are already in memory.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const [customFolders, setCustomFolders] = useState<CustomFolder[]>(() => {
    try {
      const raw = window.localStorage.getItem("ustmb.mail.customFolders.v1");
      return raw ? (JSON.parse(raw) as CustomFolder[]) : [];
    } catch {
      return [];
    }
  });
  const customFolderSeq = useRef(
    customFolders.reduce((max, folder) => {
      const match = /^custom-(\d+)$/.exec(folder.id);
      return match ? Math.max(max, Number(match[1])) : max;
    }, 0),
  );
  useEffect(() => {
    try {
      window.localStorage.setItem(
        "ustmb.mail.customFolders.v1",
        JSON.stringify(customFolders),
      );
    } catch {
      /* storage unavailable: folders stay for this session */
    }
  }, [customFolders]);
  const {
    prefs: sidebarPrefs,
    toggleCollapsed: toggleSidebarCollapsed,
    setFavoriteContactsMode,
  } = useSidebarPrefs();
  const sidebarCollapsed = sidebarPrefs.collapsed;
  const favoriteContactsMode = sidebarPrefs.favoriteContactsMode;
  const [activeSection, setActiveSection] = useState<ActiveSection | null>(null);
  // Measure the relocated favourites strip so the list column starts below it
  // (both share the same grid cell while the sidebar is collapsed).
  const relocatedContactsRef = useRef<HTMLDivElement>(null);
  const [relocatedContactsHeight, setRelocatedContactsHeight] = useState(0);
  const [isShortcutsOpen, setIsShortcutsOpen] = useState(false);
  const relocatedContactsVisible = sidebarCollapsed && favoriteContactsMode === "move";
  useEffect(() => {
    const node = relocatedContactsRef.current;
    if (!relocatedContactsVisible || !node) {
      setRelocatedContactsHeight(0);
      return;
    }
    const measure = () => setRelocatedContactsHeight(node.getBoundingClientRect().height);
    measure();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, [relocatedContactsVisible]);
  const [templates, setTemplates] = useState<MailTemplate[]>(INITIAL_TEMPLATES);
  const [selectedMessageId, setSelectedMessageId] = useState<string | null>(
    null,
  );
  const [readerSuspended, setReaderSuspended] = useState(false);
  const [favoriteContacts, setFavoriteContacts] =
    useState<FavoriteContact[]>(FAVORITE_CONTACTS);
  const [isAddContactOpen, setIsAddContactOpen] = useState(false);
  const [activeFolder, setActiveFolder] = useState<
    MailFolder | SidebarSectionId
  >("inbox");
  const [activeCategory, setActiveCategory] = useState<MailCategory>("all");
  const [selectedContactEmail, setSelectedContactEmail] = useState<
    string | null
  >(null);
  const [localSearch, setLocalSearch] = useState("");
  const [toastText, setToastText] = useState<string | null>(null);
  const [toastUndo, setToastUndo] = useState<(() => void) | null>(null);
  const toastTimerRef = useRef<number | null>(null);
  const [isReaderSettingsOpen, setIsReaderSettingsOpen] = useState(false);
  const [composeRequest, setComposeRequest] = useState<ComposeRequest | null>(null);
  const [storyContactEmail, setStoryContactEmail] = useState<string | null>(null);
  const [storySlides, setStorySlides] = useState<MailMessage[]>([]);
  const [storyOrigin, setStoryOrigin] = useState<StoryOrigin>("contacts");
  const [seenStoryIds, setSeenStoryIds] = useState<Set<string>>(() => new Set());
  const [composeOrigin, setComposeOrigin] = useState<{ x: number; y: number } | null>(null);
  const [editingTemplateId, setEditingTemplateId] = useState<string | null>(null);
  const [wordTargetEnabled, setWordTargetEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("email-word-target-enabled") !== "false";
    } catch {
      return true;
    }
  });
  const { isMuted, toggleMute, playUiButtonClick } = useTelegraphAudio();

  // Every clickable control in the inbox (including settings, calendar,
  // contacts and dialogs that never received a sound prop) answers with a cue.
  useEffect(
    () => installGlobalClickSounds((activity) => playActivitySound(activity, isMuted)),
    [isMuted, playUiButtonClick],
  );

  React.useEffect(() => {
    try {
      window.localStorage.setItem("email-word-target-enabled", String(wordTargetEnabled));
    } catch {
      // Keep the setting usable for this session if storage is unavailable.
    }
  }, [wordTargetEnabled]);

  const triggerToast = (label: string) => {
    playUiButtonClick("default");
    setToastUndo(null);
    setToastText(label);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      setToastUndo(null);
      toastTimerRef.current = null;
    }, 2400);
  };

  const triggerBulkToast = (label: string, onUndo?: () => void) => {
    setToastUndo(onUndo ?? null);
    setToastText(label);
    if (toastTimerRef.current !== null) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => {
      setToastText(null);
      setToastUndo(null);
      toastTimerRef.current = null;
    }, 5000);
  };

  const runBulkWithUndo = (
    ids: string[],
    label: string,
    mutate: (message: MailMessage) => MailMessage | null,
  ) => {
    const snapshot = messages;
    setMessages((prev) =>
      prev
        .map((message) =>
          ids.includes(message.id) ? mutate(message) : message,
        )
        .filter((message): message is MailMessage => message !== null),
    );
    triggerBulkToast(
      `${ids.length.toLocaleString("fa-IR")} ${label}`,
      () => setMessages(snapshot),
    );
  };

  const handleBulkMarkRead = (ids: string[], unread: boolean) => {
    setMessages((prev) =>
      prev.map((message) =>
        ids.includes(message.id) ? { ...message, isUnread: unread } : message,
      ),
    );
    triggerToast(
      unread
        ? `${ids.length.toLocaleString("fa-IR")} پیام خوانده‌نشده علامت خورد`
        : `${ids.length.toLocaleString("fa-IR")} پیام خوانده‌شده شد`,
    );
  };

  const handleBulkArchive = (ids: string[]) =>
    runBulkWithUndo(ids, "پیام بایگانی شد", (message) => ({
      ...message,
      folder: "archive",
    }));

  const handleBulkTrash = (ids: string[]) =>
    runBulkWithUndo(ids, "پیام به زباله‌دان منتقل شد", (message) => ({
      ...message,
      folder: "trash",
    }));

  const handleBulkDeleteForever = (ids: string[]) =>
    runBulkWithUndo(ids, "پیام برای همیشه حذف شد", () => null);

  const handleBulkRestore = (ids: string[]) =>
    runBulkWithUndo(ids, "پیام به صندوق ورودی بازگشت", (message) => ({
      ...message,
      folder: "inbox",
    }));

  const handleBulkJunk = (ids: string[]) =>
    runBulkWithUndo(ids, "پیام به هرزنامه منتقل شد", (message) => ({
      ...message,
      folder: "junk",
    }));

  const handleBulkStar = (ids: string[], starred: boolean) => {
    setMessages((prev) =>
      prev.map((message) =>
        ids.includes(message.id) ? { ...message, isStarred: starred } : message,
      ),
    );
    triggerToast(
      starred
        ? "ستاره به پیام‌های انتخاب‌شده افزوده شد"
        : "ستاره پیام‌های انتخاب‌شده برداشته شد",
    );
  };

  const handleBulkPriority = (ids: string[], high: boolean) => {
    setMessages((prev) =>
      prev.map((message) =>
        ids.includes(message.id)
          ? { ...message, isHighPriority: high }
          : message,
      ),
    );
    triggerToast(
      high ? "اولویت پیام‌ها به بالا تغییر کرد" : "اولویت پیام‌ها به عادی تغییر کرد",
    );
  };

  const patchMessage = (id: string, patch: Partial<MailMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const removeMessage = (id: string) => {
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const handleSelectFolder = (folder: MailFolder | SidebarSectionId) => {
    playUiButtonClick("default");
    setActiveFolder(folder);
    setSelectedMessageId("");
    // A contact filter only belongs to the inbox list; switching folder
    // should not leave the new folder looking empty.
    if (folder !== "inbox") setSelectedContactEmail(null);
  };

  const handleCreateFolder = (name: string) => {
    customFolderSeq.current += 1;
    setCustomFolders((prev) => [
      ...prev,
      { id: `custom-${customFolderSeq.current}`, name },
    ]);
    triggerToast(`پوشه «${name}» ساخته شد`);
  };

  const handleRenameFolder = (id: CustomFolder["id"], name: string) => {
    setCustomFolders((prev) =>
      prev.map((folder) => (folder.id === id ? { ...folder, name } : folder)),
    );
    triggerToast("نام پوشه به‌روزرسانی شد");
  };

  const handleDeleteFolder = (id: CustomFolder["id"]) => {
    setCustomFolders((prev) => prev.filter((folder) => folder.id !== id));
    setMessages((prev) =>
      prev.map((message) =>
        message.folder === id ? { ...message, folder: "inbox" } : message,
      ),
    );
    if (activeFolder === id) setActiveFolder("inbox");
    triggerToast("پوشه حذف شد؛ نامه‌های آن به صندوق ورودی منتقل شدند");
  };

  const handleBulkMoveFolder = (ids: string[], folder: MailFolder) => {
    runBulkWithUndo(ids, "نامه به پوشه مقصد منتقل شد", (message) => ({
      ...message,
      folder,
    }));
  };

  const handleBulkCopyFolder = (ids: string[], folder: MailFolder) => {
    const snapshot = messages;
    const copies = ids
      .map((id) => messages.find((message) => message.id === id))
      .filter((message): message is MailMessage => Boolean(message))
      .map((message) => ({
        ...message,
        id: `${message.id}-copy-${(localMessageSeq += 1)}`,
        folder,
      }));
    setMessages((prev) => [...prev, ...copies]);
    triggerBulkToast(
      `${copies.length.toLocaleString("fa-IR")} رونوشت به پوشه مقصد اضافه شد`,
      () => setMessages(snapshot),
    );
  };

  const handleBulkToggleLabel = (ids: string[], labelId: string) => {
    runBulkWithUndo(ids, "برچسب‌ها به‌روزرسانی شد", (message) => {
      const current = message.labels ?? [];
      const has = current.includes(labelId);
      return {
        ...message,
        labels: has
          ? current.filter((id) => id !== labelId)
          : [...current, labelId],
      };
    });
  };

  const handleForwardAsAttachment = (ids: string[]) => {
    const targets = messages.filter((message) => ids.includes(message.id));
    if (targets.length === 0) return;
    const first = targets[0];
    setEditingTemplateId(null);
    setComposeRequest({
      mode: "new",
      subject: `انتقال به عنوان پیوست: ${first.subject}`,
      draft: {
        to: "",
        cc: "",
        bcc: "",
        subject: `انتقال به عنوان پیوست: ${first.subject}`,
        body: "",
        isHighPriority: false,
        schedule: "now",
        attachments: targets.map((message) => `${message.id}.eml`),
      },
    });
    triggerToast("پیش‌نویس انتقال به عنوان پیوست باز شد");
  };

  const categoryCountMessages = useMemo(() => {
    const folder = activeFolder as MailFolder;
    return messages.filter((msg) => {
      if (folder === "starred") {
        if (!msg.isStarred) return false;
      } else if (folder === "faculty") {
        if (!msg.isHighPriority) return false;
      } else if (folder === "reminders") {
        if (msg.folder !== "reminders" && !msg.reminderAt) return false;
      } else if ((msg.folder ?? "inbox") !== folder) {
        return false;
      }
      if (selectedContactEmail && msg.senderEmail !== selectedContactEmail)
        return false;

      const haystack =
        `${msg.senderName} ${msg.senderEmail} ${msg.subject} ${msg.preview}`.toLocaleLowerCase();
      const searchTerms = localSearch
        .toLocaleLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean);
      if (!searchTerms.every((term) => haystack.includes(term))) return false;
      return true;
    });
  }, [
    messages,
    activeFolder,
    selectedContactEmail,
    localSearch,
  ]);

  const filteredMessages = useMemo(() => {
    if (activeFolder !== "inbox" || activeCategory === "all") {
      return categoryCountMessages;
    }
    return categoryCountMessages.filter((msg) => msg.category === activeCategory);
  }, [categoryCountMessages, activeFolder, activeCategory]);

  // Reorder only visible messages; filtered-out messages keep their positions.
  const handleReorderMessages = (draggedId: string, targetId: string) => {
    playUiButtonClick("default");
    const visibleIds = filteredMessages.map((message) => message.id);

    setMessages((prev) => {
      const fromIndex = visibleIds.indexOf(draggedId);
      const toIndex = visibleIds.indexOf(targetId);
      if (fromIndex < 0 || toIndex < 0 || fromIndex === toIndex) return prev;

      const reorderedIds = [...visibleIds];
      const [movedId] = reorderedIds.splice(fromIndex, 1);
      reorderedIds.splice(toIndex, 0, movedId);

      const visibleIdSet = new Set(visibleIds);
      let visibleIndex = 0;
      return prev.map((message) => {
        if (!visibleIdSet.has(message.id)) return message;
        const replacementId = reorderedIds[visibleIndex++];
        return prev.find((candidate) => candidate.id === replacementId) ?? message;
      });
    });
  };

  // The reader stays empty until the user picks a message from the list.
  const activeMessage = useMemo(
    () => filteredMessages.find((message) => message.id === selectedMessageId),
    [selectedMessageId, filteredMessages],
  );

  // Conversation threading: gather all messages sharing the normalized subject.
  const activeThreadMessages = useMemo(() => {
    if (!activeMessage) return [];
    const key = normalizeThreadSubject(activeMessage.subject);
    if (!key) return [activeMessage];
    return messages.filter((m) => normalizeThreadSubject(m.subject) === key);
  }, [activeMessage, messages]);

  // Browser history: opening a section, a folder or a message pushes a history
  // entry so Back/Forward move through them instead of leaving the app.
  // A popstate restore changes several state values at once; the "restoring"
  // flag keeps those changes from pushing new history entries (which would
  // wipe the forward entries) while the restore is still in progress.
  const historyPosRef = useRef(0);
  const historyReadyRef = useRef(false);
  const historyRestoringRef = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const state = {
      ustmb: "mail",
      section: activeSection,
      folder: activeSection ? null : activeFolder,
      messageId: activeSection ? null : selectedMessageId,
    };
    try {
      if (historyRestoringRef.current) return;
      if (!historyReadyRef.current) {
        window.history.replaceState({ ...state, pos: 0 }, "");
        historyReadyRef.current = true;
        historyPosRef.current = 0;
        return;
      }
      const nextPos = historyPosRef.current + 1;
      window.history.pushState({ ...state, pos: nextPos }, "");
      historyPosRef.current = nextPos;
    } catch {
      /* history unavailable */
    }
  }, [activeSection, activeFolder, selectedMessageId]);

  useEffect(() => {
    const onPopState = (event: PopStateEvent) => {
      const state = event.state as
        | { ustmb?: string; section?: ActiveSection | null; folder?: string | null; messageId?: string | null; pos?: number }
        | null;
      historyRestoringRef.current = true;
      try {
        if (!state || state.ustmb !== "mail") {
          historyPosRef.current = 0;
          setActiveSection(null);
          setSelectedMessageId(null);
          setActiveFolder("inbox");
        } else {
          historyPosRef.current = typeof state.pos === "number" ? state.pos : 0;
          setActiveSection(state.section ?? null);
          setActiveFolder((state.folder ?? "inbox") as MailFolder);
          setSelectedMessageId(state.messageId ?? null);
        }
      } finally {
        window.setTimeout(() => {
          historyRestoringRef.current = false;
        }, 0);
      }
    };
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  }, []);

  const handleToggleStar = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playUiButtonClick("toggle");
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isStarred: !m.isStarred } : m)),
    );
  };

  const handleSelectMessage = (id: string) => {
    playUiButtonClick("default");
    setReaderSuspended(false);
    const message = messages.find((m) => m.id === id);
    if (message?.folder === "drafts") {
      openDraftComposer(id);
      return;
    }
    setSelectedMessageId(id);
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isUnread: false } : m)),
    );
  };

  const openDraftComposer = (id: string) => {
    const message = messages.find((m) => m.id === id);
    if (!message) return;
    playUiButtonClick("default");
    setEditingTemplateId(null);
    setComposeRequest({
      mode: "draft",
      draftId: message.id,
      draft: {
        id: message.id,
        to: message.toRecipients?.join(", ") ?? "",
        cc: message.ccRecipients?.join(", ") ?? "",
        bcc: message.bccRecipients?.join(", ") ?? "",
        subject: message.subject,
        body: message.bodyParagraphs.join("\n\n"),
        bodyHtml: message.bodyHtml,
        isHighPriority: !!message.isHighPriority,
        priority: message.priority ?? "normal",
        sensitivity: message.sensitivity ?? "normal",
        requestReadReceipt: Boolean(message.requestReadReceipt),
        requestDeliveryReceipt: Boolean(message.requestDeliveryReceipt),
        fromIdentityId: message.fromIdentityId,
        signatureId: message.signatureId,
        schedule: "now",
        category: message.category,
        attachments: message.attachments?.map((att) => att.name) ?? [],
        attachmentFiles: (message.attachmentFiles ?? []).map((file, index) => ({
          id: file.id ?? `restored-${index}`,
          name: file.name,
          size: file.size,
          type: file.type,
          file: file.file,
          blobUrl: file.blobUrl,
        })),
      },
    });
  };

  const openReplyComposer = (mode: "reply" | "replyAll") => {
    if (!activeMessage) return;
    playUiButtonClick("default");
    setEditingTemplateId(null);
    setComposeRequest({
      mode,
      to: activeMessage.senderEmail,
      cc: mode === "replyAll" ? activeMessage.toRecipients?.join(", ") : undefined,
      subject: activeMessage.subject,
      body: `${activeMessage.bodyParagraphs.join("\n\n")}`,
    });
  };

  const openForwardComposer = () => {
    if (!activeMessage) return;
    playUiButtonClick("default");
    setEditingTemplateId(null);
    setComposeRequest({
      mode: "forward",
      subject: activeMessage.subject,
      body: `${activeMessage.senderName}:\n${activeMessage.bodyParagraphs.join("\n\n")}`,
    });
  };

  const handleDelete = (forever?: boolean) => {
    if (!activeMessage) return;
    playUiButtonClick("toggle");
    if (forever) {
      removeMessage(activeMessage.id);
      triggerToast("نامه برای همیشه حذف شد");
    } else {
      patchMessage(activeMessage.id, { folder: "trash" });
      triggerToast("نامه به زباله‌دان منتقل شد");
    }
  };

  const handleJunk = () => {
    if (!activeMessage) return;
    playUiButtonClick("toggle");
    patchMessage(activeMessage.id, { folder: "junk" });
    triggerToast("نامه به هرزنامه منتقل شد");
  };

  const handleArchive = () => {
    if (!activeMessage) return;
    playUiButtonClick("toggle");
    patchMessage(activeMessage.id, { folder: "archive" });
    triggerToast("نامه بایگانی شد");
  };

  const handleRestore = () => {
    if (!activeMessage) return;
    playUiButtonClick("toggle");
    if (activeMessage.folder === "reminders" || activeMessage.reminderAt) {
      patchMessage(activeMessage.id, { folder: "inbox", reminderAt: undefined });
      triggerToast("یادآور لغو شد");
      return;
    }
    patchMessage(activeMessage.id, { folder: "inbox" });
    triggerToast("نامه به صندوق ورودی بازگشت");
  };

  const handleSendNow = (id: string) => {
    playUiButtonClick("default");
    patchMessage(id, { folder: "sent", outboxState: undefined, scheduledFor: undefined, timestamp: "همین حالا" });
    triggerToast("نامه ارسال شد");
  };

  const handleCancelScheduled = (id: string) => {
    playUiButtonClick("toggle");
    patchMessage(id, {
      folder: "drafts",
      outboxState: undefined,
      scheduledFor: undefined,
      letterCode: "پیش‌نویس",
      timestamp: "همین حالا",
    });
    triggerToast("ارسال لغو و به پیش‌نویس‌ها منتقل شد");
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        if (isShortcutsOpen) {
          setIsShortcutsOpen(false);
          return;
        }
        if (
          composeRequest ||
          storyContactEmail ||
          isAddContactOpen ||
          isReaderSettingsOpen
        ) {
          return;
        }
        setSelectedMessageId(null);
        return;
      }

      // Skip single-key mail shortcuts while typing or when a modal/section is open
      const target = event.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);
      if (
        isTyping ||
        event.ctrlKey ||
        event.metaKey ||
        event.altKey ||
        composeRequest ||
        storyContactEmail ||
        isAddContactOpen ||
        isReaderSettingsOpen ||
        activeSection
      ) {
        return;
      }

      const key = event.key.toLowerCase();
      if (event.key === "?") {
        event.preventDefault();
        setIsShortcutsOpen((open) => !open);
      } else if (key === "/") {
        event.preventDefault();
        document
          .querySelector<HTMLInputElement>('[data-local-search-input="true"]')
          ?.focus();
      } else if (key === "c") {
        event.preventDefault();
        setEditingTemplateId(null);
        setComposeOrigin(null);
        setComposeRequest({ mode: "new" });
      } else if (key === "j" || key === "k") {
        if (filteredMessages.length === 0) return;
        event.preventDefault();
        const currentIdx = filteredMessages.findIndex((m) => m.id === selectedMessageId);
        const nextIdx =
          key === "j"
            ? currentIdx < 0
              ? 0
              : Math.min(filteredMessages.length - 1, currentIdx + 1)
            : currentIdx <= 0
              ? 0
              : currentIdx - 1;
        const targetMsg = filteredMessages[nextIdx];
        if (targetMsg) handleSelectMessage(targetMsg.id);
      } else if (key === "r" && activeMessage) {
        event.preventDefault();
        openReplyComposer("reply");
      } else if (key === "e" && activeMessage) {
        event.preventDefault();
        handleArchive();
      } else if (key === "s" && activeMessage) {
        event.preventDefault();
        setMessages((prev) =>
          prev.map((m) => (m.id === activeMessage.id ? { ...m, isStarred: !m.isStarred } : m)),
        );
      } else if ((event.key === "#" || event.key === "Delete") && activeMessage) {
        event.preventDefault();
        handleDelete(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  });

  const notifications = useMemo<AppNotification[]>(() => {
    const items: AppNotification[] = [];
    messages.forEach((message) => {
      const folder = message.folder ?? "inbox";
      if (folder === "outbox") {
        if (message.outboxState === "failed") {
          items.push({
            id: `n-${message.id}`,
            messageId: message.id,
            kind: "outbox",
            title: "ارسال ناموفق",
            description: `نامه «${message.subject}» ارسال نشد`,
            time: message.timestamp,
            isAlert: true,
          });
        } else if (message.outboxState === "scheduled") {
          items.push({
            id: `n-${message.id}`,
            messageId: message.id,
            kind: "outbox",
            title: "ارسال زمان‌بندی‌شده",
            description: `نامه «${message.subject}» ${message.scheduledFor ?? "بعداً"} ارسال می‌شود`,
            time: message.timestamp,
          });
        } else {
          items.push({
            id: `n-${message.id}`,
            messageId: message.id,
            kind: "outbox",
            title: "در صف ارسال",
            description: `نامه «${message.subject}» در انتظار ارسال است`,
            time: message.timestamp,
          });
        }
        return;
      }
      if (message.reminderAt) {
        items.push({
          id: `n-${message.id}`,
          messageId: message.id,
          kind: "reminder",
          title: "یادآور",
          description: message.subject,
          time: message.reminderAt,
          isUnread: message.isUnread,
          isAlert: true,
        });
        return;
      }
      if (folder === "inbox" && message.isUnread) {
        items.push({
          id: `n-${message.id}`,
          messageId: message.id,
          kind: "mail",
          title: message.senderName,
          description: message.subject,
          time: message.timestamp,
          isUnread: true,
          isAlert: true,
        });
      }
    });
    return items.slice(0, 12);
  }, [messages]);

  const handleNotificationArchive = (messageId: string) => {
    const message = messages.find((item) => item.id === messageId);
    if (!message) return;
    playUiButtonClick("toggle");
    const folder = message.folder ?? "inbox";
    if (folder === "outbox") {
      removeMessage(messageId);
      triggerToast("از فهرست اعلان‌ها برداشته شد");
    } else if (message.reminderAt) {
      patchMessage(messageId, { reminderAt: undefined });
      triggerToast("یادآور کنار گذاشته شد");
    } else {
      patchMessage(messageId, { folder: "archive", isUnread: false });
      triggerToast("نامه بایگانی شد");
    }
  };

  const handleNotificationDelete = (messageId: string) => {
    const message = messages.find((item) => item.id === messageId);
    if (!message) return;
    playUiButtonClick("toggle");
    if ((message.folder ?? "inbox") === "outbox") {
      removeMessage(messageId);
      triggerToast("نامه ارسالی کنار گذاشته شد");
      return;
    }
    patchMessage(messageId, { folder: "trash", reminderAt: undefined });
    triggerToast("نامه به زباله‌دان منتقل شد");
  };

  const handleNotificationOpen = (messageId: string) => {
    const message = messages.find((item) => item.id === messageId);
    if (!message) return;
    playUiButtonClick("default");
    setActiveFolder(message.folder ?? "inbox");
    setSelectedContactEmail("");
    setLocalSearch("");
    setSelectedMessageId(messageId);
    patchMessage(messageId, { isUnread: false });
  };


  const handleEmptyFolder = () => {
    playUiButtonClick("toggle");
    const folder = activeFolder as MailFolder;
    setMessages((prev) => prev.filter((m) => m.folder !== folder));
    setSelectedMessageId("");
    triggerToast(folder === "trash" ? "زباله‌دان خالی شد" : "هرزنامه خالی شد");
  };

  const handleSendCompose = (draft: ComposeDraft) => {
    if (!draft.to.trim()) {
      triggerToast("نشانی گیرنده را وارد کنید");
      return;
    }
    if (editingTemplateId) {
      saveTemplateFromDraft(draft);
      return;
    }
    const snapshot = messages;
    const folder: MailFolder = draft.schedule === "now" ? "sent" : "outbox";
    const built = buildMessageFromDraft(draft, folder, currentUser);
    setMessages((prev) => {
      const next = [...prev];
      if (draft.id) {
        const index = next.findIndex((m) => m.id === draft.id);
        if (index >= 0) next.splice(index, 1);
      }
      return [built, ...next];
    });
    setComposeRequest(null);
    if (draft.schedule === "now") {
      // Undo Send window (5s) lets the user pull the letter back into Compose.
      triggerBulkToast("نامه ارسال شد — می‌توانید ظرف ۵ ثانیه آن را لغو کنید", () => {
        setMessages(snapshot);
        setComposeRequest({ mode: "draft", draftId: draft.id, draft });
      });
    } else {
      triggerToast("نامه در صف ارسال زمان‌بندی شد");
    }
  };

  const applyDraftFields = (draft: ComposeDraft, targetId: string): Partial<MailMessage> => {
    const built = attachmentsFromDraft(draft, `att-${targetId}`);
    const priority = draft.priority ?? (draft.isHighPriority ? "urgent" : "normal");
    return {
      subject: draft.subject || "(بدون موضوع)",
      preview: draft.body.slice(0, 80) || "(بدون متن)",
      bodyParagraphs: draft.body.split(/\n{2,}/).filter(Boolean),
      bodyHtml: draft.bodyHtml,
      toRecipients: splitAddresses(draft.to),
      ccRecipients: splitAddresses(draft.cc),
      bccRecipients: splitAddresses(draft.bcc),
      isHighPriority:
        draft.isHighPriority ||
        priority === "important" ||
        priority === "urgent" ||
        priority === "critical",
      priority,
      sensitivity: draft.sensitivity ?? "normal",
      requestReadReceipt: Boolean(draft.requestReadReceipt),
      requestDeliveryReceipt: Boolean(draft.requestDeliveryReceipt),
      fromIdentityId: draft.fromIdentityId,
      signatureId: draft.signatureId,
      category: draft.category ?? "admin",
      categoryLabel: CORRESPONDENCE_CATEGORY_LABELS[draft.category ?? "admin"],
      attachments: built.list,
      attachmentFiles: built.files,
    };
  };

  const handleSaveDraft = (draft: ComposeDraft) => {
    if (editingTemplateId) {
      saveTemplateFromDraft(draft);
      return;
    }
    if (draft.id) {
      patchMessage(draft.id, applyDraftFields(draft, draft.id));
    } else {
      setMessages((prev) => [buildMessageFromDraft(draft, "drafts", currentUser), ...prev]);
    }
    setComposeRequest(null);
    triggerToast("پیش‌نویس ذخیره شد");
  };

  const handleAutoSaveDraft = (draft: ComposeDraft): string => {
    if (draft.id) {
      patchMessage(draft.id, applyDraftFields(draft, draft.id));
      return draft.id;
    }
    const newId = `local-${(localMessageSeq += 1)}`;
    const message = buildMessageFromDraft(draft, "drafts", currentUser, newId);
    setMessages((prev) => [message, ...prev]);
    return newId;
  };

  const handleDiscardCompose = (draftId?: string) => {
    if (draftId && !editingTemplateId) {
      removeMessage(draftId);
      triggerToast("پیش‌نویس دور انداخته شد");
    }
    setComposeRequest(null);
    setEditingTemplateId(null);
  };

  const saveTemplateFromDraft = (draft: ComposeDraft) => {
    const title = draft.subject || "قالب بی‌نام";
    if (editingTemplateId === "new") {
      const newTemplate: MailTemplate = {
        id: `tpl-local-${Date.now()}`,
        title,
        subject: draft.subject,
        body: draft.body,
        categoryLabel: "اداری",
        usageCount: 0,
      };
      setTemplates((prev) => [newTemplate, ...prev]);
      triggerToast("قالب جدید ساخته شد");
    } else {
      setTemplates((prev) =>
        prev.map((template) =>
          template.id === editingTemplateId
            ? { ...template, title, subject: draft.subject, body: draft.body }
            : template,
        ),
      );
      triggerToast("قالب به‌روزرسانی شد");
    }
    setEditingTemplateId(null);
    setComposeRequest(null);
  };

  const searchLayers = useMemo<GlassSearchLayer[]>(() => [
    {
      value: "messages",
      label: "نامه‌ها",
      icon: <Mail size={13} />,
      emptyLabel: "نامه‌ای با این عنوان یا فرستنده",
      items: messages.map((message) => ({
        value: message.id,
        label: message.subject,
        description: message.senderName,
        keywords: [message.senderEmail, message.senderName, message.preview, message.letterCode],
      })),
    },
    {
      value: "contacts",
      label: "مخاطبان",
      icon: <Users size={13} />,
      emptyLabel: "مخاطبی با این نام",
      items: favoriteContacts.map((contact) => ({
        value: contact.email,
        label: contact.name,
        description: contact.role,
        keywords: [contact.email],
      })),
    },
    {
      value: "folders",
      label: "پوشه‌ها",
      icon: <FolderOpen size={13} />,
      emptyLabel: "پوشه‌ای با این نام",
      items: [
        { value: "inbox", label: "صندوق ورودی" },
        { value: "drafts", label: "پیش‌نویس‌ها" },
        { value: "sent", label: "ارسال‌شده‌ها" },
        { value: "outbox", label: "صندوق خروجی" },
        { value: "junk", label: "هرزنامه" },
        { value: "trash", label: "زباله‌دان" },
        { value: "archive", label: "بایگانی" },
        { value: "templates", label: "قالب‌ها" },
        { value: "starred", label: "ستاره‌دار" },
        { value: "reminders", label: "یادآورها" },
      ],
    },
  ], [messages, favoriteContacts]);

  const handleSearchAction = (item: GlassSearchItem, layer: GlassSearchLayer) => {
    playUiButtonClick("default");
    if (layer.value === "messages") {
      const message = messages.find((m) => m.id === item.value);
      if (!message) return;
      setSelectedContactEmail(null);
      setLocalSearch("");
      setActiveFolder(message.folder ?? "inbox");
      setSelectedMessageId(message.id);
      setMessages((prev) => prev.map((m) => (m.id === message.id ? { ...m, isUnread: false } : m)));
      triggerToast(`نامه «${message.subject.slice(0, 24)}...» باز شد`);
      return;
    }
    if (layer.value === "contacts") {
      setSelectedContactEmail(item.value);
      setActiveFolder("inbox");
      triggerToast(`فیلتر بر اساس ${item.label}`);
      return;
    }
    handleSelectFolder(item.value as MailFolder);
  };

  const contactUnreadByEmail = useMemo(() => {
    const counts: Record<string, number> = {};
    messages.forEach((message) => {
      if (
        (message.folder ?? "inbox") === "inbox" &&
        message.isUnread &&
        message.senderEmail
      ) {
        counts[message.senderEmail] = (counts[message.senderEmail] ?? 0) + 1;
      }
    });
    return counts;
  }, [messages]);

  const contactStoryCountByEmail = useMemo(() => {
    const counts: Record<string, number> = {};
    messages.forEach((message) => {
      if ((message.folder ?? "inbox") === "inbox" && message.senderEmail) {
        counts[message.senderEmail] = (counts[message.senderEmail] ?? 0) + 1;
      }
    });
    return counts;
  }, [messages]);

  const contactStoryUnreadByEmail = useMemo(() => {
    const counts: Record<string, number> = {};
    messages.forEach((message) => {
      if (
        (message.folder ?? "inbox") === "inbox" &&
        message.isUnread &&
        message.senderEmail &&
        !seenStoryIds.has(message.id)
      ) {
        counts[message.senderEmail] = (counts[message.senderEmail] ?? 0) + 1;
      }
    });
    return counts;
  }, [messages, seenStoryIds]);

  const markStorySeen = useCallback((messageId: string, origin: StoryOrigin) => {
    setSeenStoryIds((prev) => new Set(prev).add(messageId));
    if (origin === "contacts") return;
    setMessages((prev) =>
      prev.some((message) => message.id === messageId && message.isUnread)
        ? prev.map((message) =>
            message.id === messageId ? { ...message, isUnread: false } : message,
          )
        : prev,
    );
  }, []);

  const handleOpenStories = (email: string, origin: StoryOrigin) => {
    const stories = messages.filter(
      (message) =>
        message.senderEmail === email &&
        (message.folder ?? "inbox") === "inbox" &&
        message.isUnread &&
        (origin === "messages" || !seenStoryIds.has(message.id)),
    );
    if (stories.length === 0) return;
    setStoryOrigin(origin);
    setStorySlides(stories);
    setStoryContactEmail(email);
  };

  const handleViewStoryFullMessage = (messageId: string) => {
    setStoryContactEmail(null);
    // The story viewer can be opened from the contact row; drop the filters so
    // the chosen message is actually visible in the list it opens into.
    setSelectedContactEmail(null);
    setLocalSearch("");
    setActiveCategory("all");
    setActiveFolder("inbox");
    handleSelectMessage(messageId);
  };

  const handleQuickReplyToContact = (contact: FavoriteContact) => {
    playUiButtonClick("default");
    setStoryContactEmail(null);
    setComposeRequest({
      mode: "draft",
      draft: {
        to: contact.email,
        cc: "",
        bcc: "",
        subject: "",
        body: "",
        isHighPriority: false,
        schedule: "now",
      },
    });
  };

  const handleQuickComposeToContact = (email: string) => {
    playUiButtonClick("default");
    setComposeRequest({
      mode: "draft",
      draft: {
        to: email,
        cc: "",
        bcc: "",
        subject: "",
        body: "",
        isHighPriority: false,
        schedule: "now",
      },
    });
  };

  const folderCounts = useMemo(() => {
    const counts: Partial<Record<MailFolder | "reminders", number>> = {};
    const bump = (key: MailFolder | "reminders", by = 1) => {
      counts[key] = (counts[key] ?? 0) + by;
    };
    counts.inbox = 0;
    counts.drafts = 0;
    counts.templates = templates.length;
    messages.forEach((m) => {
      const folder = m.folder ?? "inbox";
      if (folder === "inbox") {
        if (m.isUnread) bump("inbox");
      } else if (folder === "reminders") {
        bump("reminders");
      } else if (folder !== "starred" && folder !== "templates") {
        bump(folder);
      }
      if (m.isStarred) bump("starred");
      if (m.reminderAt && folder !== "reminders") bump("reminders");
    });
    return counts;
  }, [messages, templates]);

  return (
    <SoundContext.Provider
      value={{
        isMuted,
        play: (activity) => playActivitySound(activity, isMuted),
      }}
    >
    <div dir="rtl" className={`m01-shell ${isNightShift ? "utl-night" : ""}`}>
      <main
        className={`m01-workspace ${sidebarCollapsed ? "m01-workspace--sidebar-collapsed" : ""}`}
        style={
          { "--relocated-contacts-height": `${relocatedContactsHeight}px` } as React.CSSProperties
        }
      >
        <InboxSidebar
          userName={userName}
          userEmail={userEmail}
          userRole={userRole}
          searchLayers={searchLayers}
          onSearchAction={handleSearchAction}
          isNightShift={isNightShift}
          onToggleNightShift={onToggleNightShift}
          onToggleMute={toggleMute}
          isMuted={isMuted}
          activeFolder={activeFolder}
          activeSectionItem={activeSection?.item ?? null}
          customFolders={customFolders}
          onSelectFolder={(folder) => {
            setActiveSection(null);
            handleSelectFolder(folder);
          }}
          onProfileAction={(actionId) => {
            playUiButtonClick("default");
            const targets: Record<string, ActiveSection> = {
              profile: { group: "حساب", item: "پروفایل" },
              security: { group: "حساب", item: "امنیت و 2FA" },
              sessions: { group: "حساب", item: "نشست‌های فعال" },
              aliases: { group: "حساب", item: "Aliases" },
              settings: { group: "تنظیمات", item: "حساب‌ها و هویت‌ها" },
            };
            const target = targets[actionId];
            if (target) setActiveSection(target);
          }}
          folderCounts={folderCounts}
          notifications={notifications}
          onNotificationArchive={handleNotificationArchive}
          onNotificationDelete={handleNotificationDelete}
          onNotificationOpen={handleNotificationOpen}
          collapsed={sidebarCollapsed}
          onToggleCollapsed={toggleSidebarCollapsed}
          onComposeClick={(origin) => {
            playUiButtonClick("default");
            setEditingTemplateId(null);
            setComposeOrigin(origin ?? null);
            setComposeRequest({ mode: "new" });
          }}
          onLogout={() => {
            playUiButtonClick("toggle");
            onLogout();
          }}
          onNavigate={(section, item) => {
            playUiButtonClick("default");
            setActiveSection({ group: section, item });
          }}
        />

        {sidebarCollapsed && favoriteContactsMode === "move" && (
          <div className="m01-relocated-contacts" ref={relocatedContactsRef}>
            <FavoriteContacts
              contacts={favoriteContacts}
              selectedContactEmail={selectedContactEmail}
              onSelectContact={(mail) => {
                playUiButtonClick("default");
                setSelectedContactEmail(mail);
                if (mail) setActiveFolder("inbox");
              }}
              storyUnreadByEmail={contactStoryUnreadByEmail}
              onAddContact={() => {
                playUiButtonClick("default");
                setIsAddContactOpen(true);
              }}
              onOpenStories={(email) => handleOpenStories(email, "contacts")}
              onUiSound={(tone) => playUiButtonClick(tone === "toggle" ? "toggle" : "default")}
            />
          </div>
        )}

        {activeSection ? (
          <Suspense fallback={<div className="m01-section-page" style={{ display: "grid", placeItems: "center", padding: 32 }}>در حال بارگذاری…</div>}>
            <SectionRouter
              key={`${activeSection.group}::${activeSection.item}`}
              section={activeSection}
              customFolders={customFolders}
              userName={userName}
              userEmail={userEmail}
              userRole={userRole}
              wordTargetEnabled={wordTargetEnabled}
              onToggleWordTarget={() => setWordTargetEnabled((v) => !v)}
              sidebarCollapsed={sidebarCollapsed}
              onToggleSidebarCollapsed={toggleSidebarCollapsed}
              favoriteContactsMode={favoriteContactsMode}
              onChangeFavoriteContactsMode={setFavoriteContactsMode}
              onCreateFolder={handleCreateFolder}
              onRenameFolder={handleRenameFolder}
              onDeleteFolder={handleDeleteFolder}
              onClose={() => setActiveSection(null)}
              onToast={triggerToast}
            />
          </Suspense>
        ) : activeFolder === "templates" ? (
          <Suspense fallback={null}>
            <TemplateGallery
            templates={templates}
            onUse={(template) => {
              playUiButtonClick("default");
              setTemplates((prev) =>
                prev.map((t) =>
                  t.id === template.id ? { ...t, usageCount: t.usageCount + 1 } : t,
                ),
              );
              setEditingTemplateId(null);
              setComposeRequest({
                mode: "template",
                subject: template.subject,
                body: template.body,
              });
            }}
            onEdit={(template) => {
              playUiButtonClick("default");
              setEditingTemplateId(template.id);
              setComposeRequest({
                mode: "draft",
                draft: {
                  to: "",
                  cc: "",
                  bcc: "",
                  subject: template.subject,
                  body: template.body,
                  isHighPriority: false,
                  schedule: "now",
                },
              });
            }}
            onDelete={(template) => {
              playUiButtonClick("toggle");
              setTemplates((prev) => prev.filter((t) => t.id !== template.id));
              triggerToast(`قالب «${template.title}» حذف شد`);
            }}
              onCreate={() => {
                playUiButtonClick("default");
                setEditingTemplateId("new");
                setComposeRequest({
                  mode: "draft",
                  draft: {
                    to: "",
                    cc: "",
                    bcc: "",
                    subject: "",
                    body: "",
                    isHighPriority: false,
                    schedule: "now",
                  },
                });
              }}
            />
          </Suspense>
        ) : (
          <>
            <MessageList
              onReorderMessages={handleReorderMessages}
              hideFavoriteContacts={sidebarCollapsed && favoriteContactsMode === "move"}
              contacts={favoriteContacts}
              selectedContactEmail={selectedContactEmail}
              onSelectContact={(mail) => {
                playUiButtonClick("default");
                setSelectedContactEmail(mail);
                if (mail) setActiveFolder("inbox");
              }}
              unreadByEmail={contactUnreadByEmail}
              storyCountByEmail={contactStoryCountByEmail}
              storyUnreadByEmail={contactStoryUnreadByEmail}
              onAddContact={() => {
                playUiButtonClick("default");
                setIsAddContactOpen(true);
              }}
              onOpenStories={(email) => handleOpenStories(email, "contacts")}
              onQuickCompose={handleQuickComposeToContact}
              messages={filteredMessages}
              categoryCountMessages={categoryCountMessages}
              selectedMessageId={activeMessage?.id ?? ""}
              onSelectMessage={handleSelectMessage}
              onDeselectMessage={() => setReaderSuspended(true)}
              onToggleStar={handleToggleStar}
              activeCategory={activeCategory}
              onSelectCategory={(cat) => {
                playUiButtonClick("default");
                setActiveCategory(cat);
              }}
              localSearch={localSearch}
              onLocalSearchChange={setLocalSearch}
              activeFolder={activeFolder as MailFolder}
              onDeleteMessageForever={(id) => {
                playUiButtonClick("toggle");
                removeMessage(id);
                triggerToast("نامه برای همیشه حذف شد");
              }}
              onRestoreMessage={(id) => {
                playUiButtonClick("default");
                const message = messages.find((m) => m.id === id);
                patchMessage(id, {
                  folder: "inbox",
                  reminderAt: message?.folder === "reminders" ? undefined : message?.reminderAt,
                });
                triggerToast("نامه به صندوق ورودی بازگشت");
              }}
              onEditDraft={openDraftComposer}
              onDeleteDraft={(id) => {
                playUiButtonClick("toggle");
                removeMessage(id);
                triggerToast("پیش‌نویس دور انداخته شد");
              }}
              onSendNow={handleSendNow}
              onCancelScheduled={handleCancelScheduled}
              onRemoveReminder={(id) => {
                playUiButtonClick("toggle");
                const message = messages.find((m) => m.id === id);
                patchMessage(id, {
                  reminderAt: undefined,
                  folder: message?.folder === "reminders" ? "inbox" : message?.folder,
                });
                triggerToast("یادآور لغو شد");
              }}
              onEmptyFolder={handleEmptyFolder}
              onBulkMarkRead={handleBulkMarkRead}
              onBulkArchive={handleBulkArchive}
              onBulkTrash={handleBulkTrash}
              onBulkDeleteForever={handleBulkDeleteForever}
              onBulkRestore={handleBulkRestore}
              onBulkJunk={handleBulkJunk}
              onBulkStar={handleBulkStar}
              onBulkPriority={handleBulkPriority}
              customFolders={customFolders}
              folderTitle={customFolders.find((folder) => folder.id === activeFolder)?.name}
              onBulkMoveFolder={handleBulkMoveFolder}
              onBulkCopyFolder={handleBulkCopyFolder}
              onBulkToggleLabel={handleBulkToggleLabel}
              onForwardAsAttachment={handleForwardAsAttachment}
              onNewDraft={(origin) => {
                playUiButtonClick("default");
                setEditingTemplateId(null);
                setComposeOrigin(origin ?? null);
                setComposeRequest({ mode: "new" });
              }}
            />

            {/* خط‌چین عمودی بین ستون پیام‌ها و پنل خواندن پیام */}
            <div className="m01-dashed-divider" aria-hidden="true" />

            <MessageReader
              message={readerSuspended ? undefined : activeMessage}
              folder={activeFolder as MailFolder}
              threadMessages={activeThreadMessages}
              onSelectThreadMessage={(id) => {
                setReaderSuspended(false);
                const found = messages.find((m) => m.id === id);
                if (found?.folder) setActiveFolder(found.folder);
                setSelectedMessageId(id);
              }}
              onToggleStar={handleToggleStar}
              onActionFeedback={triggerToast}
              hasMessages={filteredMessages.length > 0}
              wordTargetEnabled={wordTargetEnabled}
              onComposeClick={(origin) => {
                setComposeOrigin(origin ?? null);
                setComposeRequest({ mode: "new" });
              }}
              onReply={openReplyComposer}
              onForward={openForwardComposer}
              onDelete={handleDelete}
              onJunk={handleJunk}
              onRestore={handleRestore}
              onArchive={handleArchive}
              onSendNow={() => activeMessage && handleSendNow(activeMessage.id)}
              onCancelScheduled={() => activeMessage && handleCancelScheduled(activeMessage.id)}
              onEditDraft={() => activeMessage && openDraftComposer(activeMessage.id)}
            />
          </>
        )}
      </main>

      {isAddContactOpen && (
        <AddFavoriteContactModal
          existingEmails={favoriteContacts.map((contact) => contact.email)}
          isMuted={isMuted}
          onClose={() => setIsAddContactOpen(false)}
          onAdd={(picked) => {
            setFavoriteContacts((prev) => [...prev, ...picked]);
            setIsAddContactOpen(false);
            triggerToast("مخاطب به برگزیده‌ها اضافه شد");
          }}
        />
      )}

      <AnimatePresence>
        {toastText && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="m01-toast"
          >
            <span>{toastText}</span>
            {toastUndo && (
              <button
                type="button"
                className="m01-toast-undo"
                onClick={() => {
                  toastUndo();
                  setToastText(null);
                  setToastUndo(null);
                }}
              >
                بازگردانی
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {composeRequest && (
          <Suspense fallback={null}>
            <ComposeWindow
              key="compose"
              request={composeRequest}
              origin={composeOrigin}
              onClose={() => {
                setComposeRequest(null);
                setEditingTemplateId(null);
              }}
              onSend={handleSendCompose}
              onSaveDraft={handleSaveDraft}
              onAutoSaveDraft={editingTemplateId ? undefined : handleAutoSaveDraft}
              onDiscard={handleDiscardCompose}
              isMuted={isMuted}
              templates={templates}
            />
          </Suspense>
        )}
      </AnimatePresence>

      <AnimatePresence>
        {storyContactEmail && storySlides.length > 0 && (
          <Suspense fallback={null}>
            <ContactStoryViewer
              key="contact-story-viewer"
              contact={
                favoriteContacts.find(
                  (contact) => contact.email === storyContactEmail,
                ) ?? {
                  id: storyContactEmail,
                  name: storySlides[0]?.senderName ?? storyContactEmail,
                  role: storySlides[0]?.senderDepartment ?? "",
                  email: storyContactEmail,
                  initials: storySlides[0]?.senderInitials ?? "",
                  badgeColor: "#E8E6F8",
                  isOnline: false,
                }
              }
              stories={storySlides}
              origin={storyOrigin}
              isMuted={isMuted}
              onClose={() => setStoryContactEmail(null)}
              onViewFullMessage={handleViewStoryFullMessage}
              onMarkStorySeen={markStorySeen}
              onQuickReply={handleQuickReplyToContact}
            />
          </Suspense>
        )}
      </AnimatePresence>

      {isShortcutsOpen && (
        <div
          className="m01-section-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="میانبرهای صفحه‌کلید"
          onClick={() => setIsShortcutsOpen(false)}
        >
          <div className="m01-section-modal" onClick={(e) => e.stopPropagation()}>
            <div className="m01-section-modal-header">
              <h3>میانبرهای صفحه‌کلید</h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                aria-label="بستن"
                onClick={() => setIsShortcutsOpen(false)}
              >
                ×
              </button>
            </div>
            <ul className="m01-shortcuts-list">
              <li><span>نامه جدید</span><kbd>C</kbd></li>
              <li><span>جست‌وجو در صندوق</span><kbd>/</kbd></li>
              <li><span>پیام بعدی / قبلی</span><kbd>J / K</kbd></li>
              <li><span>پاسخ به نامه</span><kbd>R</kbd></li>
              <li><span>بایگانی</span><kbd>E</kbd></li>
              <li><span>نشان کردن (ستاره)</span><kbd>S</kbd></li>
              <li><span>انتقال به زباله‌دان</span><kbd>Delete</kbd></li>
              <li><span>نمایش این راهنما</span><kbd>?</kbd></li>
            </ul>
          </div>
        </div>
      )}

      <AnimatePresence>
        {isReaderSettingsOpen && (
          <motion.div
            className="m01-reader-settings-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) setIsReaderSettingsOpen(false);
            }}
          >
            <motion.section
              role="dialog"
              aria-modal="true"
              aria-labelledby="m01-reader-settings-title"
              className="m01-reader-settings-panel"
              initial={{ opacity: 0, y: 12, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 8, scale: 0.98 }}
              transition={{ duration: 0.18 }}
            >
              <div className="m01-reader-settings-heading">
                <div>
                  <h2 id="m01-reader-settings-title">تنظیمات مطالعه</h2>
                  <p>رفتار نمایش متن هنگام خواندن نامه‌ها</p>
                </div>
                <button
                  type="button"
                  className="m01-reader-settings-close"
                  onClick={() => setIsReaderSettingsOpen(false)}
                  aria-label="بستن تنظیمات"
                >
                  ×
                </button>
              </div>

              <div className="m01-reader-setting-row">
                <div>
                  <strong>نشانگر هوشمند کلمات</strong>
                  <p>با حرکت نشانگر روی متن نامه، کلمه زیر آن مشخص می‌شود.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={wordTargetEnabled}
                  className={`m01-reader-setting-switch ${wordTargetEnabled ? "is-on" : ""}`}
                  onClick={() => setWordTargetEnabled((enabled) => !enabled)}
                >
                  <span />
                </button>
              </div>

              <div className="m01-reader-setting-row">
                <div>
                  <strong>سایدبار</strong>
                  <p>جمع و باز شدن سایدبار؛ در حالت جمع‌شده، فضای سایدبار به ستون پیام‌ها می‌رسد.</p>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={sidebarCollapsed}
                  aria-label="جمع کردن سایدبار"
                  className={`m01-reader-setting-switch ${sidebarCollapsed ? "is-on" : ""}`}
                  onClick={toggleSidebarCollapsed}
                >
                  <span />
                </button>
              </div>

              <div className="m01-reader-setting-row">
                <div>
                  <strong>مخاطبان برگزیده</strong>
                  <p>
                    وقتی سایدبار جمع است، نوار مخاطبان برگزیده یا به جای سایدبار
                    می‌رود یا کاملاً پنهان می‌شود.
                  </p>
                  <div className="m01-sidebar-mode-chips" role="group" aria-label="رفتار مخاطبان برگزیده">
                    <button
                      type="button"
                      className={`m01-section-chip ${favoriteContactsMode === "move" ? "is-active" : ""}`}
                      aria-pressed={favoriteContactsMode === "move"}
                      onClick={() => setFavoriteContactsMode("move")}
                    >
                      انتقال به جای سایدبار
                    </button>
                    <button
                      type="button"
                      className={`m01-section-chip ${favoriteContactsMode === "hidden" ? "is-active" : ""}`}
                      aria-pressed={favoriteContactsMode === "hidden"}
                      onClick={() => setFavoriteContactsMode("hidden")}
                    >
                      نمایش داده نشود
                    </button>
                  </div>
                </div>
              </div>

              <div className="m01-reader-settings-footer">
                <span>{wordTargetEnabled ? "این قابلیت فعال است" : "این قابلیت غیرفعال است"}</span>
                <button type="button" onClick={() => setIsReaderSettingsOpen(false)}>بستن</button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
    </SoundContext.Provider>
  );
};
