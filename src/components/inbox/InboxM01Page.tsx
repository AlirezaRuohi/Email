import React, { useState, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AppHeader } from "../shared/AppHeader";
import { InboxSidebar } from "./InboxSidebar";
import { MessageList } from "./MessageList";
import { MessageReader } from "./MessageReader";
import { FAVORITE_CONTACTS, INITIAL_MESSAGES } from "../../data/mockMessages";
import type {
  MailCategory,
  MailFolder,
  MailMessage,
  SidebarSectionId,
} from "../../types/mail";
import { useTelegraphAudio } from "../../hooks/useTelegraphAudio";
import "../../styles/inbox.css";

interface InboxM01PageProps {
  userName?: string;
  isNightShift: boolean;
  onToggleNightShift: () => void;
  onLogout: () => void;
}

export const InboxM01Page: React.FC<InboxM01PageProps> = ({
  userName = "محمد حسینی",
  isNightShift,
  onToggleNightShift,
  onLogout,
}) => {
  const [messages, setMessages] = useState<MailMessage[]>(INITIAL_MESSAGES);
  const [selectedMessageId, setSelectedMessageId] = useState<string>(
    INITIAL_MESSAGES[0].id,
  );
  const [activeFolder, setActiveFolder] = useState<
    MailFolder | SidebarSectionId
  >("inbox");
  const [activeCategory, setActiveCategory] = useState<MailCategory>("all");
  const [selectedContactEmail, setSelectedContactEmail] = useState<
    string | null
  >(null);
  const [globalSearch, setGlobalSearch] = useState("");
  const [localSearch, setLocalSearch] = useState("");
  const [toastText, setToastText] = useState<string | null>(null);
  const [isReaderSettingsOpen, setIsReaderSettingsOpen] = useState(false);
  const [wordTargetEnabled, setWordTargetEnabled] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem("email-word-target-enabled") !== "false";
    } catch {
      return true;
    }
  });
  const { isMuted, toggleMute, playUiButtonClick } = useTelegraphAudio();

  React.useEffect(() => {
    try {
      window.localStorage.setItem("email-word-target-enabled", String(wordTargetEnabled));
    } catch {
      // Keep the setting usable for this session if storage is unavailable.
    }
  }, [wordTargetEnabled]);

  const triggerToast = (label: string) => {
    playUiButtonClick("default");
    setToastText(label);
    setTimeout(() => setToastText(null), 2400);
  };

  const filteredMessages = useMemo(() => {
    return messages.filter((msg) => {
      if (activeFolder === "starred" && !msg.isStarred) return false;
      if (activeFolder === "faculty" && !msg.isHighPriority) return false;
      if (
        activeFolder !== "starred" &&
        activeFolder !== "faculty" &&
        (msg.folder ?? "inbox") !== activeFolder
      ) return false;
      if (activeCategory !== "all" && msg.category !== activeCategory)
        return false;
      if (selectedContactEmail && msg.senderEmail !== selectedContactEmail)
        return false;

      const haystack =
        `${msg.senderName} ${msg.senderEmail} ${msg.subject} ${msg.preview}`.toLocaleLowerCase();
      const searchTerms = `${globalSearch} ${localSearch}`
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
    activeCategory,
    selectedContactEmail,
    globalSearch,
    localSearch,
  ]);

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

  // Keep the reader synchronized with the currently visible message list.
  const activeMessage = useMemo(
    () =>
      filteredMessages.find((message) => message.id === selectedMessageId) ??
      filteredMessages[0],
    [selectedMessageId, filteredMessages],
  );

  const handleToggleStar = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    playUiButtonClick("toggle");
    setMessages((prev) =>
      prev.map((m) => (m.id === id ? { ...m, isStarred: !m.isStarred } : m)),
    );
  };

  return (
    <div dir="rtl" className={`m01-shell ${isNightShift ? "utl-night" : ""}`}>
      <AppHeader
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        onUiClick={() => playUiButtonClick("default")}
      />

      <main className="m01-workspace">
        <InboxSidebar
          userName={userName}
          isNightShift={isNightShift}
          onToggleNightShift={onToggleNightShift}
          onToggleMute={toggleMute}
          isMuted={isMuted}
          activeFolder={activeFolder}
          onSelectFolder={(folder) => {
            playUiButtonClick("default");
            setActiveFolder(folder);
          }}
          onComposeClick={() => triggerToast("پنجره نگارش مکاتبه جدید باز شد")}
          onLogout={() => {
            playUiButtonClick("toggle");
            onLogout();
          }}
          inboxCount={messages.filter((message) => (message.folder ?? "inbox") === "inbox").length}
          onNavigate={(section, item) => {
            if (section === "تنظیمات" && item === "ترجیحات عمومی") {
              playUiButtonClick("default");
              setIsReaderSettingsOpen(true);
              return;
            }
            triggerToast(`بخش «${section} / ${item}» در حال آماده‌سازی است`);
          }}
        />

        <MessageList
          onReorderMessages={handleReorderMessages}
          contacts={FAVORITE_CONTACTS}
          selectedContactEmail={selectedContactEmail}
          onSelectContact={(mail) => {
            playUiButtonClick("default");
            setSelectedContactEmail(mail);
          }}
          messages={filteredMessages}
          selectedMessageId={activeMessage?.id ?? ""}
          onSelectMessage={(id) => {
            playUiButtonClick("default");
            setSelectedMessageId(id);
            setMessages((prev) =>
              prev.map((m) => (m.id === id ? { ...m, isUnread: false } : m)),
            );
          }}
          onToggleStar={handleToggleStar}
          activeCategory={activeCategory}
          onSelectCategory={(cat) => {
            playUiButtonClick("default");
            setActiveCategory(cat);
          }}
          localSearch={localSearch}
          onLocalSearchChange={setLocalSearch}
        />

        {/* خط‌چین عمودی بین ستون پیام‌ها و پنل خواندن پیام */}
        <div className="m01-dashed-divider" aria-hidden="true" />

        <MessageReader
          message={activeMessage}
          onToggleStar={handleToggleStar}
          onActionFeedback={triggerToast}
          hasMessages={filteredMessages.length > 0}
          wordTargetEnabled={wordTargetEnabled}
        />
      </main>

      <AnimatePresence>
        {toastText && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            className="m01-toast"
          >
            {toastText}
          </motion.div>
        )}
      </AnimatePresence>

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

              <div className="m01-reader-settings-footer">
                <span>{wordTargetEnabled ? "این قابلیت فعال است" : "این قابلیت غیرفعال است"}</span>
                <button type="button" onClick={() => setIsReaderSettingsOpen(false)}>بستن</button>
              </div>
            </motion.section>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
