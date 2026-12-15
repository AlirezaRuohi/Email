import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Plus, Mail, Inbox, Send, FileText, Archive, Trash2, Ban, Clock3,
  Star, Bell, Users, ContactRound, Tags, CalendarDays, ListTodo,
  CalendarClock, Settings, Settings2, SlidersHorizontal, ShieldCheck,
  Filter, PenLine, ChevronDown, ChevronUp, LogOut, FolderOpen,
  Import, Download, BriefcaseBusiness, type LucideIcon,
} from "lucide-react";
import type { MailFolder } from "../../types/mail";
import { playActivitySound } from "../../utils/soundEffects";

type NavEntry = {
  id: string;
  label: string;
  icon?: LucideIcon;
  folder?: MailFolder;
  count?: number;
  dot?: boolean;
};

type NavGroup = {
  id: "messages" | "contacts" | "calendar" | "settings";
  label: string;
  icon: LucideIcon;
  entries: NavEntry[];
};

interface InboxSidebarProps {
  activeFolder: MailFolder;
  onSelectFolder: (folder: MailFolder) => void;
  onComposeClick: () => void;
  onLogout: () => void;
  inboxCount: number;
  isMuted?: boolean;
  onNavigate?: (section: string, item: string) => void;
}

const GROUPS: NavGroup[] = [
  {
    id: "messages",
    label: "مکاتبات",
    icon: Mail,
    entries: [
      { id: "inbox", label: "صندوق ورودی", icon: Inbox, folder: "inbox", count: 16, dot: true },
      { id: "drafts", label: "پیش‌نویس‌ها", icon: FileText, folder: "drafts", count: 3 },
      { id: "sent", label: "ارسال‌شده‌ها", icon: Send, folder: "sent" },
      { id: "outbox", label: "صندوق خروجی", icon: Clock3, folder: "outbox" },
      { id: "junk", label: "هرزنامه", icon: Ban, folder: "junk" },
      { id: "trash", label: "زباله‌دان", icon: Trash2, folder: "trash" },
      { id: "archive", label: "بایگانی", icon: Archive, folder: "archive" },
      { id: "templates", label: "قالب‌ها", icon: PenLine, folder: "templates" },
      { id: "starred", label: "ستاره‌دار", icon: Star, folder: "starred" },
      { id: "reminders", label: "یادآورها", icon: Bell },
    ],
  },
  {
    id: "contacts",
    label: "مخاطبان",
    icon: Users,
    entries: [
      { id: "all-contacts", label: "همه مخاطبان", icon: ContactRound },
      { id: "contact-groups", label: "گروه‌های مخاطبان", icon: Users },
      { id: "distribution-lists", label: "فهرست‌های توزیع", icon: Tags },
      { id: "shared-contacts", label: "مخاطبان مشترک", icon: BriefcaseBusiness },
      { id: "import-contacts", label: "درون‌ریزی مخاطبان", icon: Import },
      { id: "export-contacts", label: "برون‌بری مخاطبان", icon: Download },
    ],
  },
  {
    id: "calendar",
    label: "تقویم",
    icon: CalendarDays,
    entries: [
      { id: "my-calendar", label: "تقویم من", icon: CalendarDays },
      { id: "calendar-agenda", label: "دستورکار و رویدادها", icon: CalendarClock },
      { id: "tasks", label: "وظایف", icon: ListTodo },
      { id: "shared-calendars", label: "تقویم‌های مشترک", icon: Users },
      { id: "resources", label: "منابع و اتاق‌ها", icon: BriefcaseBusiness },
    ],
  },
  {
    id: "settings",
    label: "تنظیمات",
    icon: Settings,
    entries: [
      { id: "preferences", label: "ترجیحات عمومی", icon: SlidersHorizontal },
      { id: "accounts", label: "حساب‌ها و هویت‌ها", icon: Settings2 },
      { id: "filters", label: "فیلترهای مکاتبات", icon: Filter },
      { id: "signatures", label: "امضاها و هویت ارسال", icon: PenLine },
      { id: "vacation", label: "پاسخ‌گوی خودکار", icon: Clock3 },
      { id: "security", label: "امنیت و حریم خصوصی", icon: ShieldCheck },
      { id: "folders", label: "مدیریت پوشه‌ها", icon: FolderOpen },
    ],
  },
];

export const InboxSidebar: React.FC<InboxSidebarProps> = ({
  activeFolder,
  onSelectFolder,
  onComposeClick,
  onLogout,
  inboxCount,
  isMuted = false,
  onNavigate,
}) => {
  const [expanded, setExpanded] = useState<Record<string, boolean>>({
    messages: true,
    contacts: false,
    calendar: false,
    settings: false,
  });
  const [activeRoute, setActiveRoute] = useState<string>(activeFolder);

  const handleEntryClick = (group: NavGroup, entry: NavEntry) => {
    playActivitySound("nav-switch", isMuted);
    setActiveRoute(entry.id);
    if (entry.folder) {
      onSelectFolder(entry.folder);
      return;
    }
    onNavigate?.(group.label, entry.label);
  };

  const mainGroupVariants = {
    hidden: { opacity: 0, y: 10, filter: "blur(2px)" },
    visible: { opacity: 1, y: 0, filter: "blur(0px)" },
  };
  const navContainerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.075, delayChildren: 0.08 } },
  };
  const submenuContainerVariants = {
    hidden: {},
    visible: { transition: { staggerChildren: 0.045, delayChildren: 0.035 } },
  };
  const submenuItemVariants = {
    hidden: { opacity: 0, x: 12, y: 4 },
    visible: { opacity: 1, x: 0, y: 0 },
  };

  return (
    <aside className="m01-sidebar">
      <button
        type="button"
        onClick={() => {
          playActivitySound("compose-open", isMuted);
          onComposeClick();
        }}
        className="m01-compose-btn"
      >
        <Plus size={18} strokeWidth={2.8} />
        <span>مکاتبه جدید</span>
      </button>

      <motion.nav
        className="m01-nav-list"
        aria-label="ناوبری سامانه مکاتبات"
        variants={navContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {GROUPS.map((group) => {
          const GroupIcon = group.icon;
          const isExpanded = Boolean(expanded[group.id]);
          return (
            <motion.section
              className="m01-nav-group"
              key={group.id}
              variants={mainGroupVariants}
              transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                onClick={() => {
                  playActivitySound(isExpanded ? "section-close" : "section-open", isMuted);
                  setExpanded((previous) => ({
                    ...previous,
                    [group.id]: !previous[group.id],
                  }));
                }}
                className="m01-nav-group-header"
              >
                <span className="m01-nav-right">
                  <GroupIcon size={17} strokeWidth={2.1} />
                  <span>{group.label}</span>
                </span>
                {isExpanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
              </button>

              <AnimatePresence initial={false}>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: "auto" }}
                    exit={{ opacity: 0, height: 0 }}
                    transition={{ duration: 0.18 }}
                    className="m01-nav-children-wrap"
                    style={{ transformOrigin: "top right" }}
                  >
                    <motion.div
                      className="m01-nav-children"
                      variants={submenuContainerVariants}
                      initial="hidden"
                      animate="visible"
                    >
                      {group.entries.map((entry) => {
                        const EntryIcon = entry.icon;
                        const selected = entry.folder
                          ? activeFolder === entry.folder
                          : activeRoute === entry.id;
                        const count = entry.id === "inbox" ? inboxCount : entry.count;
                        return (
                          <motion.button
                            key={entry.id}
                            type="button"
                            aria-current={selected ? "page" : undefined}
                            onClick={() => handleEntryClick(group, entry)}
                            className={`m01-nav-item m01-nav-item--child ${
                              selected ? "m01-nav-item--active" : ""
                            }`}
                            variants={submenuItemVariants}
                            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                          >
                            {selected && (
                              <motion.span
                                layoutId="m01-active-nav-pill"
                                transition={{ type: "spring", stiffness: 440, damping: 32 }}
                                className="m01-nav-active-bg"
                              />
                            )}
                            <span className="m01-nav-right">
                              {EntryIcon && <EntryIcon size={15} strokeWidth={2} />}
                              <span>{entry.label}</span>
                              {entry.dot && <span className="m01-nav-gold-dot" />}
                            </span>
                            {typeof count === "number" && (
                              <span className={`m01-nav-count ${selected ? "m01-nav-count--active" : ""}`}>
                                {count}
                              </span>
                            )}
                          </motion.button>
                        );
                      })}
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          );
        })}
      </motion.nav>

      <button
        type="button"
        onClick={() => {
          playActivitySound("archive-item", isMuted);
          onLogout();
        }}
        className="m01-logout-btn"
      >
        <LogOut size={16} />
        <span>خروج از سامانه</span>
      </button>
    </aside>
  );
};
