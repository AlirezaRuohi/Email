import React, { useState, useMemo, useRef, useEffect } from "react";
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
  const [backgroundSparks, setBackgroundSparks] = useState<
    Array<{ id: number; x: number; y: number }>
  >([]);
  const sparkIdRef = useRef(0);
  const sparkTimersRef = useRef<Map<number, number>>(new Map());

  const { isMuted, toggleMute, playUiButtonClick } = useTelegraphAudio();

  useEffect(() => {
    return () => {
      sparkTimersRef.current.forEach((timer) => window.clearTimeout(timer));
      sparkTimersRef.current.clear();
    };
  }, []);

  const handleBackgroundClick = (event: React.MouseEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;

    // Spark only on the exposed dotted canvas, never on cards or controls.
    const clickedCanvas =
      target === event.currentTarget ||
      target.classList.contains("m01-workspace");
    if (
      !clickedCanvas ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    ) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const id = ++sparkIdRef.current;
    setBackgroundSparks((current) => [
      ...current.slice(-5),
      { id, x: event.clientX - bounds.left, y: event.clientY - bounds.top },
    ]);

    const timer = window.setTimeout(() => {
      setBackgroundSparks((current) => current.filter((spark) => spark.id !== id));
      sparkTimersRef.current.delete(id);
    }, 520);
    sparkTimersRef.current.set(id, timer);
  };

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
    <div
      dir="rtl"
      className={`m01-shell ${isNightShift ? "utl-night" : ""}`}
      onClick={handleBackgroundClick}
    >
      <div className="m01-click-spark-layer" aria-hidden="true">
        {backgroundSparks.map((spark) => (
          <span
            key={spark.id}
            className="m01-click-spark-burst"
            style={{ left: spark.x, top: spark.y }}
          >
            {Array.from({ length: 8 }, (_, index) => (
              <span
                key={index}
                className={`m01-click-spark-ray m01-click-spark-ray--${index % 2 === 0 ? "blue" : "yellow"}`}
                style={{ "--spark-angle": `${index * 45}deg` } as React.CSSProperties}
              />
            ))}
            <span className="m01-click-spark-core" />
          </span>
        ))}
      </div>
      <AppHeader
        userName={userName}
        searchQuery={globalSearch}
        onSearchChange={setGlobalSearch}
        isNightShift={isNightShift}
        onToggleNightShift={onToggleNightShift}
        isMuted={isMuted}
        onToggleMute={toggleMute}
        onUiClick={() => playUiButtonClick("default")}
      />

      <main className="m01-workspace">
        <InboxSidebar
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
          inboxCount={27}
          onNavigate={(section, item) =>
            triggerToast(`بخش «${section} / ${item}» در حال آماده‌سازی است`)
          }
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
    </div>
  );
};
