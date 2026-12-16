import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlarmClock, Archive, Bell, ChevronLeft, GripVertical, Inbox,
  MailWarning, Send, Trash2, type LucideIcon,
} from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";

export interface AppNotification {
  id: string;
  messageId: string;
  kind: "mail" | "outbox" | "reminder";
  title: string;
  description: string;
  time: string;
  isUnread?: boolean;
  /** Drives the bell color + badge; passive items (queued/scheduled) never tint the bell. */
  isAlert?: boolean;
}

interface NotificationBellProps {
  items: AppNotification[];
  isMuted?: boolean;
  onArchive: (messageId: string) => void;
  onDelete: (messageId: string) => void;
  onOpen: (messageId: string) => void;
}

const KIND_META: Record<AppNotification["kind"], { icon: LucideIcon; className: string }> = {
  mail: { icon: Inbox, className: "m01-notif-kind--mail" },
  outbox: { icon: Send, className: "m01-notif-kind--outbox" },
  reminder: { icon: AlarmClock, className: "m01-notif-kind--reminder" },
};

const POPOVER_WIDTH = 320;
const POPOVER_GAP = 10;
const VIEWPORT_MARGIN = 12;

export const NotificationBell: React.FC<NotificationBellProps> = ({
  items,
  isMuted = false,
  onArchive,
  onDelete,
  onOpen,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [placement, setPlacement] = useState<{ left: number; bottom: number; maxHeight: number } | null>(null);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const alertCount = items.filter((item) => item.isAlert).length;

  useEffect(() => {
    if (!isOpen) {
      setPlacement(null);
      return;
    }
    const update = () => {
      const rect = anchorRef.current?.getBoundingClientRect();
      if (!rect) return;
      const width = Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2);
      const left = Math.max(VIEWPORT_MARGIN, Math.min(rect.left, window.innerWidth - width - VIEWPORT_MARGIN));
      const maxHeight = Math.max(200, rect.top - VIEWPORT_MARGIN - POPOVER_GAP);
      setPlacement({
        left,
        bottom: window.innerHeight - rect.top + POPOVER_GAP,
        maxHeight,
      });
    };
    update();
    window.addEventListener("resize", update);
    return () => window.removeEventListener("resize", update);
  }, [isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      setIsOpen(false);
      setActiveId(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsOpen(false);
        setActiveId(null);
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen]);

  const close = () => {
    setIsOpen(false);
    setActiveId(null);
  };

  const handleOpen = (messageId: string) => {
    onOpen(messageId);
    close();
  };

  return (
    <div className="m01-notif-anchor" ref={anchorRef}>
      <button
        type="button"
        onClick={() => {
          playActivitySound(isOpen ? "section-close" : "section-open", isMuted);
          setIsOpen((value) => !value);
          setActiveId(null);
        }}
        title="اعلان‌ها"
        aria-label={`اعلان‌ها${alertCount ? ` (${alertCount} اعلان)` : ""}`}
        aria-expanded={isOpen}
        className={`m01-icon-btn ${alertCount ? "m01-notif-trigger--active" : ""}`}
      >
        <Bell size={16} />
        {alertCount > 0 && (
          <span className="m01-notif-badge">
            {alertCount > 9 ? "۹+" : alertCount.toLocaleString("fa-IR")}
          </span>
        )}
      </button>

      {createPortal(
        <AnimatePresence>
          {isOpen && placement && (
            <motion.div
              ref={popoverRef}
              className="m01-notif-popover"
              role="dialog"
              aria-label="اعلان‌ها"
              style={{
                position: "fixed",
                left: placement.left,
                bottom: placement.bottom,
                width: Math.min(POPOVER_WIDTH, window.innerWidth - VIEWPORT_MARGIN * 2),
                maxHeight: placement.maxHeight,
              }}
              initial={{ opacity: 0, y: -8, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -6, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              <header className="m01-notif-head">
                <strong>اعلان‌ها</strong>
                <span className="m01-notif-head-count">
                  {items.length.toLocaleString("fa-IR")} مورد
                </span>
              </header>

              {items.length === 0 ? (
                <div className="m01-notif-empty">
                  <Bell size={22} />
                  <strong>اعلان جدیدی وجود ندارد</strong>
                  <p>نامه‌های ناخوانده، یادآورها و وضعیت ارسال‌ها اینجا نمایش داده می‌شوند.</p>
                </div>
              ) : (
                <ul className="m01-notif-list">
                  {items.map((item) => {
                    const isActive = activeId === item.id;
                    const KindIcon = KIND_META[item.kind].icon;
                    return (
                      <li
                        key={item.id}
                        className={`m01-notif-row ${item.isUnread ? "is-unread" : ""}`}
                      >
                        <motion.div
                          className="m01-notif-content"
                          animate={{ x: isActive ? 52 : 0 }}
                          transition={{ duration: 0.22, ease: [0.23, 1, 0.32, 1] }}
                          onClick={() => handleOpen(item.messageId)}
                        >
                          <div className="m01-notif-top">
                            <span className={`m01-notif-title ${KIND_META[item.kind].className}`}>
                              <KindIcon size={12} />
                              <span>{item.title}</span>
                              {item.isUnread && <span className="m01-notif-unread-dot" />}
                            </span>
                            <span className="m01-notif-time">{item.time}</span>
                          </div>
                          <p className="m01-notif-desc">{item.description}</p>
                        </motion.div>

                        <div className="m01-notif-controls">
                          {isActive ? (
                            <>
                              <button
                                type="button"
                                className="m01-notif-ctl-btn"
                                title={item.kind === "outbox" ? "برداشتن از فهرست" : item.kind === "reminder" ? "کنار گذاشتن یادآور" : "بایگانی"}
                                aria-label="بایگانی"
                                onClick={() => {
                                  onArchive(item.messageId);
                                  close();
                                }}
                              >
                                <Archive size={14} />
                              </button>
                              <button
                                type="button"
                                className="m01-notif-ctl-btn m01-notif-ctl-btn--danger"
                                title="انتقال به زباله‌دان"
                                aria-label="حذف"
                                onClick={() => {
                                  onDelete(item.messageId);
                                  close();
                                }}
                              >
                                <Trash2 size={14} />
                              </button>
                              <button
                                type="button"
                                className="m01-notif-ctl-btn"
                                title="بستن"
                                aria-label="بستن"
                                onClick={() => setActiveId(null)}
                              >
                                <ChevronLeft size={14} />
                              </button>
                            </>
                          ) : (
                            <button
                              type="button"
                              className="m01-notif-ctl-btn"
                              title="اقدامات"
                              aria-label={`اقدامات برای ${item.title}`}
                              onClick={() => setActiveId(item.id)}
                            >
                              <GripVertical size={14} />
                            </button>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}

              {items.length > 0 && (
                <footer className="m01-notif-foot">
                  <MailWarning size={12} />
                  <span>برای اقدام، دستگیره کنار هر اعلان را بزنید</span>
                </footer>
              )}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
};
