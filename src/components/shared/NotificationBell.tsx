import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlarmClock, Archive, Bell, GripVertical, Inbox,
  MailWarning, Send, Trash2, X, type LucideIcon,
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
  onArchive?: (messageId: string) => void;
  onDelete?: (messageId: string) => void;
  onOpen?: (messageId: string) => void;
}

const KIND_META: Record<AppNotification["kind"], { icon: LucideIcon; className: string; label: string }> = {
  mail: { icon: Inbox, className: "m01-notif-kind--mail", label: "نامه" },
  outbox: { icon: Send, className: "m01-notif-kind--outbox", label: "صندوق ارسال" },
  reminder: { icon: AlarmClock, className: "m01-notif-kind--reminder", label: "یادآور" },
};

const POPOVER_WIDTH = 360;
const POPOVER_MAX_HEIGHT = 560;
const POPOVER_MIN_HEIGHT = 220;
const POPOVER_GAP = 10;
const VIEWPORT_MARGIN = 12;

interface Placement {
  right: number;
  bottom: number;
  width: number;
  maxHeight: number;
}

export const NotificationBell: React.FC<NotificationBellProps> = ({
  items,
  isMuted = false,
  onArchive,
  onDelete,
  onOpen,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [placement, setPlacement] = useState<Placement | null>(null);
  const [isNight, setIsNight] = useState(false);
  const anchorRef = useRef<HTMLDivElement>(null);
  const popoverRef = useRef<HTMLDivElement>(null);
  const alertCount = items.filter((item) => item.isAlert).length;
  const unreadCount = items.filter((item) => item.isUnread).length;

  /**
   * The popover is portaled to <body> so it can escape the sidebar's overflow,
   * which means it no longer inherits the shell's dir="rtl" or night-shift class.
   * We re-apply both explicitly and anchor the popover to the sidebar's
   * right edge (RTL start) so it reads as an extension of the sidebar.
   */
  const updatePlacement = useCallback(() => {
    const anchor = anchorRef.current;
    if (!anchor) return;
    const anchorRect = anchor.getBoundingClientRect();
    const sidebarRect = (anchor.closest(".m01-sidebar") ?? anchor).getBoundingClientRect();
    const vw = document.documentElement.clientWidth;
    const vh = window.innerHeight;

    const width = Math.min(POPOVER_WIDTH, vw - VIEWPORT_MARGIN * 2);
    let right = Math.max(VIEWPORT_MARGIN, vw - sidebarRect.right);
    if (vw - right - width < VIEWPORT_MARGIN) right = vw - width - VIEWPORT_MARGIN;

    const bottom = vh - anchorRect.top + POPOVER_GAP;
    const available = anchorRect.top - POPOVER_GAP - VIEWPORT_MARGIN;
    const maxHeight = Math.max(POPOVER_MIN_HEIGHT, Math.min(POPOVER_MAX_HEIGHT, available));

    setPlacement({ right, bottom, width, maxHeight });
    setIsNight(Boolean(anchor.closest(".utl-night")));
  }, []);

  useLayoutEffect(() => {
    if (!isOpen) return;
    updatePlacement();
    window.addEventListener("resize", updatePlacement);
    window.addEventListener("scroll", updatePlacement, true);
    return () => {
      window.removeEventListener("resize", updatePlacement);
      window.removeEventListener("scroll", updatePlacement, true);
    };
  }, [isOpen, updatePlacement]);

  // Keep the theme in sync if night shift is toggled while the popover is open.
  useEffect(() => {
    if (!isOpen) return;
    const shell = anchorRef.current?.closest(".m01-shell");
    if (!shell) return;
    const observer = new MutationObserver(() => {
      setIsNight(shell.classList.contains("utl-night"));
    });
    observer.observe(shell, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, [isOpen]);

  const close = useCallback(() => {
    setIsOpen(false);
    setActiveId(null);
    setPlacement(null);
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node;
      if (anchorRef.current?.contains(target) || popoverRef.current?.contains(target)) return;
      playActivitySound("section-close", isMuted);
      close();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (activeId) {
        playActivitySound("tab-switch", isMuted);
        setActiveId(null);
      } else {
        playActivitySound("section-close", isMuted);
        close();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [isOpen, activeId, close, isMuted]);

  const handleOpen = (messageId: string) => {
    playActivitySound("nav-switch", isMuted);
    onOpen?.(messageId);
    close();
  };

  const popover = (
    <AnimatePresence>
      {isOpen && placement && (
        <motion.div
          ref={popoverRef}
          dir="rtl"
          className={`m01-notif-popover ${isNight ? "utl-night" : ""}`}
          role="dialog"
          aria-label="اعلان‌ها"
          style={{
            position: "fixed",
            right: placement.right,
            bottom: placement.bottom,
            width: placement.width,
            maxHeight: placement.maxHeight,
            transformOrigin: "bottom right",
          }}
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.98 }}
          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
        >
          <header className="m01-notif-head">
            <strong>اعلان‌ها</strong>
            <div className="m01-notif-head-meta">
              {unreadCount > 0 && (
                <span className="m01-notif-head-chip m01-notif-head-chip--unread">
                  {unreadCount.toLocaleString("fa-IR")} ناخوانده
                </span>
              )}
              <span className="m01-notif-head-chip">
                {items.length.toLocaleString("fa-IR")} مورد
              </span>
            </div>
          </header>

          {items.length === 0 ? (
            <div className="m01-notif-empty">
              <span className="m01-notif-empty-icon"><Bell size={20} /></span>
              <strong>اعلان جدیدی وجود ندارد</strong>
              <p>نامه‌های ناخوانده، یادآورها و وضعیت ارسال‌ها اینجا نمایش داده می‌شوند.</p>
            </div>
          ) : (
            <ul className="m01-notif-list">
              {items.map((item) => {
                const isActive = activeId === item.id;
                const meta = KIND_META[item.kind];
                const KindIcon = meta.icon;
                const archiveLabel =
                  item.kind === "outbox" ? "برداشتن از فهرست" : item.kind === "reminder" ? "کنار گذاشتن یادآور" : "بایگانی";
                return (
                  <li
                    key={item.id}
                    className={`m01-notif-row ${item.isUnread ? "is-unread" : ""} ${isActive ? "is-active" : ""}`}
                  >
                    <div
                      className="m01-notif-item"
                      role="button"
                      tabIndex={0}
                      aria-label={`${item.title}: ${item.description}`}
                      onClick={() => handleOpen(item.messageId)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleOpen(item.messageId);
                        }
                      }}
                    >
                      <span className={`m01-notif-icon ${meta.className}`} title={meta.label}>
                        <KindIcon size={12} strokeWidth={2.4} />
                      </span>

                      <div className="m01-notif-body">
                        <div className="m01-notif-top">
                          <span className={`m01-notif-title ${meta.className}`} title={item.title}>
                            {item.title}
                          </span>
                          {item.isUnread && <span className="m01-notif-unread-dot" aria-label="ناخوانده" />}
                          <time className="m01-notif-time">
                            <bdi>{item.time}</bdi>
                          </time>
                        </div>
                        <p className="m01-notif-desc" title={item.description}>{item.description}</p>
                      </div>
                    </div>

                    <button
                      type="button"
                      className="m01-notif-handle"
                      title="اقدامات"
                      aria-label={`اقدامات برای ${item.title}`}
                      aria-expanded={isActive}
                      onClick={() => {
                        playActivitySound(isActive ? "tab-switch" : "select-card", isMuted);
                        setActiveId(isActive ? null : item.id);
                      }}
                    >
                      <GripVertical size={13} />
                    </button>

                    <AnimatePresence>
                      {isActive && (
                        <motion.div
                          className="m01-notif-tray"
                          initial={{ opacity: 0, x: -16 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -16 }}
                          transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
                        >
                          <button
                            type="button"
                            className="m01-notif-ctl-btn"
                            title={archiveLabel}
                            aria-label={archiveLabel}
                            onClick={() => {
                              playActivitySound("archive-item", isMuted);
                              onArchive?.(item.messageId);
                              setActiveId(null);
                            }}
                          >
                            <Archive size={12} />
                            <span>{item.kind === "mail" ? "بایگانی" : "برداشتن"}</span>
                          </button>
                          <button
                            type="button"
                            className="m01-notif-ctl-btn m01-notif-ctl-btn--danger"
                            title="انتقال به زباله‌دان"
                            aria-label="حذف"
                            onClick={() => {
                              playActivitySound("star-off", isMuted);
                              onDelete?.(item.messageId);
                              setActiveId(null);
                            }}
                          >
                            <Trash2 size={12} />
                            <span>حذف</span>
                          </button>
                          <button
                            type="button"
                            className="m01-notif-ctl-btn m01-notif-ctl-btn--icon"
                            title="بستن"
                            aria-label="بستن"
                            onClick={() => {
                              playActivitySound("tab-switch", isMuted);
                              setActiveId(null);
                            }}
                          >
                            <X size={12} />
                          </button>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </li>
                );
              })}
            </ul>
          )}

          {items.length > 0 && (
            <footer className="m01-notif-foot">
              <MailWarning size={12} />
              <span>برای بایگانی یا حذف، دستگیره کنار هر اعلان را بزنید</span>
            </footer>
          )}
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <div className="m01-notif-anchor" ref={anchorRef}>
      <button
        type="button"
        onClick={() => {
          playActivitySound(isOpen ? "section-close" : "section-open", isMuted);
          if (isOpen) close();
          else setIsOpen(true);
        }}
        title="اعلان‌ها"
        aria-label={`اعلان‌ها${alertCount ? ` (${alertCount} اعلان)` : ""}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        className={`m01-icon-btn ${alertCount ? "m01-notif-trigger--active" : ""} ${isOpen ? "is-open" : ""}`}
      >
        <Bell size={16} />
        {alertCount > 0 && (
          <span className="m01-notif-badge">
            {alertCount > 9 ? "۹+" : alertCount.toLocaleString("fa-IR")}
          </span>
        )}
      </button>

      {createPortal(popover, document.body)}
    </div>
  );
};
