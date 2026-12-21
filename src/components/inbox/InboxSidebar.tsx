import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, animate, motion, useMotionValue, useTransform } from "framer-motion";
import {
  Plus, Mail, Inbox, Send, FileText, Archive, Trash2, Ban, Clock3,
  Star, Bell, Users, ContactRound, Tags, CalendarDays, ListTodo,
  CalendarClock, Settings, Settings2, SlidersHorizontal, ShieldCheck,
  Filter, PenLine, ChevronDown, ChevronUp, LogOut, FolderOpen,
  Import, Download, BriefcaseBusiness, Volume2, VolumeX, Moon, Sun,
  UserRound, KeyRound, MonitorSmartphone, Mails, PanelRightClose, PanelRightOpen,
  type LucideIcon,
} from "lucide-react";
import type { MailFolder, CustomFolder } from "../../types/mail";
import { GlassSearch } from "../shared/GlassSearch";
import type { GlassSearchLayer, GlassSearchItem } from "../shared/GlassSearch";
import { NotificationBell } from "../shared/NotificationBell";
import type { AppNotification } from "../shared/NotificationBell";
import { LogoutDialog } from "../shared/LogoutDialog";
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
  tone: string;
  entries: NavEntry[];
};

interface InboxSidebarProps {
  userName: string;
  userEmail?: string;
  userRole?: string;
  userHandle?: string;
  storageUsedGb?: number;
  storageTotalGb?: number;
  onProfileAction?: (actionId: string) => void;
  searchLayers?: GlassSearchLayer[];
  onSearchAction?: (item: GlassSearchItem, layer: GlassSearchLayer) => void;
  isNightShift: boolean;
  onToggleNightShift: () => void;
  onToggleMute: () => void;
  activeFolder: MailFolder;
  onSelectFolder: (folder: MailFolder) => void;
  onComposeClick: (origin?: { x: number; y: number }) => void;
  onLogout: () => void;
  inboxCount: number;
  isMuted?: boolean;
  onNavigate?: (section: string, item: string) => void;
  /** The section currently open in the workspace, so the sidebar highlights it. */
  activeSectionItem?: string | null;
  customFolders?: CustomFolder[];
  folderCounts?: Partial<Record<string, number>>;
  notifications?: AppNotification[];
  onNotificationArchive?: (messageId: string) => void;
  onNotificationDelete?: (messageId: string) => void;
  onNotificationOpen?: (messageId: string) => void;
  /** Sidebar collapsed state (owned by the workspace so it can be persisted). */
  collapsed?: boolean;
  onToggleCollapsed?: () => void;
}

const EASE_OUT = [0.23, 1, 0.32, 1] as const;
const EASE_IN = [0.4, 0, 1, 1] as const;

const PROFILE_ACTIONS: { id: string; label: string; icon: LucideIcon }[] = [
  { id: "profile", label: "مشخصات و ویرایش پروفایل", icon: UserRound },
  { id: "security", label: "امنیت و تغییر رمز عبور (2FA)", icon: KeyRound },
  { id: "sessions", label: "نشست‌های فعال و دستگاه‌ها", icon: MonitorSmartphone },
  { id: "aliases", label: "مدیریت هویت‌های ارسال (Aliases)", icon: Mails },
  { id: "settings", label: "تنظیمات حساب کاربری", icon: Settings2 },
];
const FOLD = { duration: 0.22, ease: EASE_OUT };
const ROW = 44;
const ROW_GAP = 8;
// Keep the branch rail tucked close to the submenu edge.
const TX = 12;
const BEND = 4;
const SVG_W = 16;

const rowMiddle = (index: number) => index * (ROW + ROW_GAP) + ROW / 2;
const branchPath = (y: number) =>
  `M${TX} ${y - BEND} Q${TX} ${y} ${TX - BEND} ${y} H0`;

const GROUPS: NavGroup[] = [
  {
    id: "messages",
    label: "مکاتبات",
    icon: Mail,
    tone: "#5B76E8",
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
      { id: "reminders", label: "یادآورها", icon: Bell, folder: "reminders" },
    ],
  },
  {
    id: "contacts",
    label: "مخاطبان",
    icon: Users,
    tone: "#0F9F6E",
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
    tone: "#D4890B",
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
    tone: "#8B5CF6",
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

function usePrefersReducedMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduce(media.matches);
    update();
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return reduce;
}

function BranchTree({
  count,
  activeIndex,
  reduceMotion,
}: {
  count: number;
  activeIndex: number;
  reduceMotion: boolean;
}) {
  const last = Math.max(0, count - 1);
  const tree = [
    `M${TX} 0 V${rowMiddle(last) - BEND}`,
    ...Array.from({ length: count }, (_, index) => branchPath(rowMiddle(index))),
  ].join(" ");

  const y = useMotionValue(activeIndex >= 0 ? rowMiddle(activeIndex) : rowMiddle(0));
  const lit = useTransform(y, (value) => {
    const tip = Math.max(BEND, value);
    return `M${TX} 0 V${tip - BEND} Q${TX} ${tip} ${TX - BEND} ${tip} H0`;
  });

  useEffect(() => {
    if (activeIndex < 0) return;
    const target = rowMiddle(activeIndex);
    if (reduceMotion) {
      y.jump(target);
      return;
    }
    const controls = animate(y, target, { type: "spring", stiffness: 420, damping: 34 });
    return () => controls.stop();
  }, [activeIndex, reduceMotion, y]);

  return (
    <svg
      aria-hidden
      className="m01-branch-svg"
      width={SVG_W}
      height={count * ROW + Math.max(0, count - 1) * ROW_GAP}
      fill="none"
      strokeWidth={1.35}
      strokeLinecap="round"
    >
      <path d={tree} className="m01-branch-tree" />
      {activeIndex >= 0 && (
        <motion.path
          d={lit}
          className="m01-branch-lit"
          initial={reduceMotion ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 0.4, ease: EASE_OUT, delay: 0.06 }}
        />
      )}
    </svg>
  );
}

export const InboxSidebar: React.FC<InboxSidebarProps> = ({
  userName,
  userEmail = "m.hosseini@ustmb.ac.ir",
  userRole = "کارشناس آموزش",
  userHandle = "m.hosseini",
  storageUsedGb = 4.2,
  storageTotalGb = 5,
  onProfileAction,
  searchLayers,
  onSearchAction,
  isNightShift,
  onToggleNightShift,
  onToggleMute,
  activeFolder,
  onSelectFolder,
  onComposeClick,
  onLogout,
  inboxCount,
  isMuted = false,
  onNavigate,
  activeSectionItem = null,
  customFolders = [],
  folderCounts,
  notifications,
  onNotificationArchive,
  onNotificationDelete,
  onNotificationOpen,
  collapsed = false,
  onToggleCollapsed,
}) => {
  const reduceMotion = usePrefersReducedMotion();
  const [openId, setOpenId] = useState<NavGroup["id"] | null>("messages");
  const lastSectionGroupRef = useRef<NavGroup["id"] | null>(null);

  const [logoError, setLogoError] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [isLogoutOpen, setIsLogoutOpen] = useState(false);
  const [logoutOrigin, setLogoutOrigin] = useState<{ x: number; y: number } | null>(null);
  const logoutBtnRef = useRef<HTMLButtonElement>(null);
  const profileAnchorRef = useRef<HTMLDivElement>(null);
  const profilePanelRef = useRef<HTMLDivElement>(null);
  const userCardRef = useRef<HTMLButtonElement>(null);
  const [profilePlacement, setProfilePlacement] = useState<{
    top?: number;
    bottom?: number;
    right: number;
    width: number;
  } | null>(null);
  const userInitials = userName.trim().slice(0, 2) || "مح";

  useEffect(() => {
    if (!isProfileOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !profileAnchorRef.current?.contains(event.target) &&
        !profilePanelRef.current?.contains(event.target)
      ) {
        setIsProfileOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setIsProfileOpen(false);
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isProfileOpen]);

  // Position the floating profile panel precisely inside the viewport:
  // anchor its inline edge to the user card (the panel's margin-right
  // keeps the 16px gap), prefer opening above the card with its pointed
  // tail aimed at the account button, flip below when there is no room,
  // and always clamp with a margin so it never sticks to a corner.
  useLayoutEffect(() => {
    if (!isProfileOpen) return;
    const panel = profilePanelRef.current;
    const card = userCardRef.current;
    if (!panel || !card) return;
    const panelRect = panel.getBoundingClientRect();
    const cardRect = card.getBoundingClientRect();
    const margin = 12;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const width = Math.min(Math.max(cardRect.width, 240), vw - margin * 2);
    const right = Math.max(vw - cardRect.right, margin);
    let top = cardRect.top - panelRect.height - 12;
    let placement: "above" | "below" = "above";
    if (top < margin) {
      top = cardRect.bottom + 12;
      placement = "below";
    }
    top = Math.min(Math.max(top, margin), Math.max(margin, vh - panelRect.height - margin));
    panel.style.right = `${right}px`;
    panel.style.left = "auto";
    panel.style.top = `${top}px`;
    panel.style.bottom = "auto";
    panel.style.width = `${width}px`;
    panel.dataset.placement = placement;
  }, [isProfileOpen]);

  const toggleProfile = () => {
    playActivitySound(isProfileOpen ? "section-close" : "section-open", isMuted);
    if (!isProfileOpen && userCardRef.current) {
      const rect = userCardRef.current.getBoundingClientRect();
      const width = Math.max(rect.width, 240);
      const right = Math.max(window.innerWidth - rect.right, 12);
      setProfilePlacement(
        rect.top > 380
          ? { bottom: window.innerHeight - rect.top + 12, right, width }
          : { top: rect.bottom + 12, right, width },
      );
    }
    setIsProfileOpen((open) => !open);
  };

  const openLogoutDialog = () => {
    const rect = logoutBtnRef.current?.getBoundingClientRect();
    playActivitySound("logout-open", isMuted);
    setLogoutOrigin(rect ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 } : null);
    setIsLogoutOpen(true);
  };

  const handleProfileAction = (actionId: string) => {
    playActivitySound("nav-switch", isMuted);
    onProfileAction?.(actionId);
    setIsProfileOpen(false);
  };

  const groups = React.useMemo(
    () =>
      GROUPS.map((group) =>
        group.id === "messages" && customFolders.length > 0
          ? {
              ...group,
              entries: [
                ...group.entries,
                ...customFolders.map((folder): NavEntry => ({
                  id: folder.id,
                  label: folder.name,
                  folder: folder.id as MailFolder,
                  icon: FolderOpen,
                })),
              ],
            }
          : group,
      ),
    [customFolders],
  );

  useEffect(() => {
    if (activeSectionItem !== null) return;
    if (lastSectionGroupRef.current) {
      setOpenId(lastSectionGroupRef.current);
      lastSectionGroupRef.current = null;
    }
  }, [activeSectionItem]);

  const handleEntryClick = (group: NavGroup, entry: NavEntry) => {
    playActivitySound("nav-switch", isMuted);
    if (entry.folder) {
      // Returning to a mail folder must also keep the messages group open,
      // otherwise the clicked entry is hidden inside a collapsed group.
      lastSectionGroupRef.current = group.id;
      setOpenId(group.id);
      onSelectFolder(entry.folder);
      return;
    }
    // A section entry opens the section route in the parent.
    // A section entry belongs to its own group: open that group so the
    // selection is visible, and let the parent own the active route.
    lastSectionGroupRef.current = group.id;
    setOpenId(group.id);
    // Leaving a section: clear the open section route so the mail workspace
    // (message list + reader) comes back instead of the old section page.
    onSelectFolder("inbox");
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
  const submenuVariants = {
    hidden: {
      height: 0,
      opacity: 0,
      transition: { height: { duration: 0.18, ease: EASE_OUT }, opacity: { duration: 0.1 }, staggerChildren: 0.018, staggerDirection: -1 },
    },
    visible: {
      height: "auto",
      opacity: 1,
      transition: { height: FOLD, opacity: { duration: 0.14 }, staggerChildren: 0.026, delayChildren: 0.015 },
    },
  };
  const submenuItemVariants = {
    hidden: { opacity: 0, y: -3 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.16, ease: EASE_OUT } },
  };

  return (
    <aside className={`m01-sidebar ${collapsed ? "m01-sidebar--collapsed" : ""}`}>
      <div className="m01-sidebar-brand">
        {!collapsed && <div className="m01-brand-emblem">
          {!logoError ? (
            <img src="/images/telegraph/logo.png" alt="لوگوی دانشگاه علوم و فنون مازندران" className="m01-brand-logo-img" onError={() => setLogoError(true)} />
          ) : <ShieldCheck size={20} color="#2563EB" />}
        </div>}
        {!collapsed && (
          <div className="m01-brand-texts">
            <strong className="m01-brand-title">دانشگاه علوم و فنون مازندران</strong>
            <span dir="ltr" className="m01-brand-sub">USTMB · Mazandaran University</span>
          </div>
        )}
        {onToggleCollapsed && (
          <button
            type="button"
            className="m01-sidebar-collapse-btn"
            onClick={() => {
              playActivitySound(collapsed ? "section-open" : "section-close", isMuted);
              onToggleCollapsed();
            }}
            aria-expanded={!collapsed}
            aria-label={collapsed ? "باز کردن سایدبار" : "جمع کردن سایدبار"}
            title={collapsed ? "باز کردن سایدبار" : "جمع کردن سایدبار"}
          >
            {collapsed ? <PanelRightOpen size={16} /> : <PanelRightClose size={16} />}
          </button>
        )}
      </div>

      {!collapsed && (
      <div className="m01-sidebar-search" role="search">
        <GlassSearch
          label="جست‌وجو در پیام‌ها، مخاطبان و پوشه‌ها"
          placeholder="جست‌وجوی سراسری..."
          layers={searchLayers ?? []}
          onAction={(item, layer) => onSearchAction?.(item, layer)}
        />
      </div>
      )}

      <button
        type="button"
        onClick={(event) => {
          playActivitySound("compose-open", isMuted);
          const rect = event.currentTarget.getBoundingClientRect();
          onComposeClick({ x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 });
        }}
        className="m01-sidebar-compose-btn"
      >
        <span className="m01-sidebar-compose-icon">
          <Plus size={15} strokeWidth={3} />
        </span>
        {!collapsed && <span className="m01-sidebar-compose-label">مکاتبه جدید</span>}
      </button>

      {!collapsed && (
      <motion.nav
        className="m01-nav-list"
        aria-label="ناوبری سامانه مکاتبات"
        onKeyDown={(event) => {
          const keys = ["ArrowDown", "ArrowUp", "Home", "End"];
          if (!keys.includes(event.key)) return;
          const items = Array.from(
            event.currentTarget.querySelectorAll<HTMLButtonElement>(
              ".m01-nav-group-header, .m01-nav-item",
            ),
          );
          if (items.length === 0) return;
          const current = items.indexOf(document.activeElement as HTMLButtonElement);
          let next = current;
          if (event.key === "ArrowDown") next = current < 0 ? 0 : (current + 1) % items.length;
          else if (event.key === "ArrowUp") next = current <= 0 ? items.length - 1 : current - 1;
          else if (event.key === "Home") next = 0;
          else if (event.key === "End") next = items.length - 1;
          event.preventDefault();
          items[next]?.focus();
        }}
        variants={navContainerVariants}
        initial="hidden"
        animate="visible"
      >
        {groups.map((group) => {
          const GroupIcon = group.icon;
          const isExpanded = openId === group.id;
          const activeIndex = group.entries.findIndex((entry) =>
            entry.folder
              ? activeFolder === entry.folder
              : activeSectionItem === entry.label,
          );
          return (
            <motion.section
              className="m01-nav-group"
              key={group.id}
              variants={mainGroupVariants}
              transition={{ duration: 0.38, ease: EASE_OUT }}
            >
              <button
                type="button"
                aria-expanded={isExpanded}
                aria-current={isExpanded ? "true" : undefined}
                data-nav-group-header={group.id}
                onClick={() => {
                  playActivitySound(isExpanded ? "section-close" : "section-open", isMuted);
                  setOpenId(isExpanded ? null : group.id);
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
                    key="items"
                    className="m01-nav-children-wrap"
                    style={{ "--tone": group.tone, transformOrigin: "top right" } as React.CSSProperties}
                    variants={submenuVariants}
                    initial={reduceMotion ? false : "hidden"}
                    animate="visible"
                    exit={{
                      height: 0,
                      opacity: 0,
                      transition: reduceMotion
                        ? { duration: 0 }
                        : {
                            height: { duration: 0.2, ease: EASE_IN },
                            opacity: { duration: 0.12 },
                          },
                    }}
                  >
                    <BranchTree
                      count={group.entries.length}
                      activeIndex={activeIndex}
                      reduceMotion={reduceMotion}
                    />
                    <div className="m01-nav-children">
                      {group.entries.map((entry, index) => {
                        const EntryIcon = entry.icon;
                        const selected = index === activeIndex;
                        const count =
                          (entry.folder && folderCounts?.[entry.folder]) ??
                          (entry.id === "inbox" ? inboxCount : entry.count);
                        return (
                          <motion.button
                            key={entry.id}
                            type="button"
                            data-nav-group={group.id}
                            data-nav-item={entry.id}
                            aria-current={selected ? "page" : undefined}
                            onClick={() => handleEntryClick(group, entry)}
                            className={`m01-nav-item m01-nav-item--child ${
                              selected ? "m01-nav-item--active" : ""
                            }`}
                            variants={submenuItemVariants}
                            initial={false}
                          >
                            {selected && (
                              <motion.span
                                layoutId={reduceMotion ? undefined : `submenu-active-${group.id}`}
                                className="m01-nav-active-pill"
                                aria-hidden="true"
                                transition={{ type: "spring", stiffness: 520, damping: 38, mass: 0.72 }}
                              />
                            )}
                            <span className="m01-nav-right">
                              {EntryIcon && (
                                <span className="m01-nav-icon">
                                  <EntryIcon size={16} strokeWidth={1.7} />
                                </span>
                              )}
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
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          );
        })}
      </motion.nav>
      )}

      <footer className="m01-sidebar-footer">
        <div className="m01-profile-anchor" ref={profileAnchorRef}>
            {isProfileOpen && profilePlacement
              ? createPortal(
                <motion.div
                  ref={profilePanelRef}
                  className="m01-profile-panel m01-profile-panel--floating"
                  role="dialog"
                  aria-label="پروفایل کاربر"
                  style={profilePlacement}
                initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 10, scale: 0.97 }}
                animate={reduceMotion ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1 }}
                exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 8, scale: 0.97 }}
                transition={{ duration: 0.2, ease: EASE_OUT }}
              >
                <div className="m01-profile-panel-head">
                  <strong>{userName}</strong>
                  <span className="m01-profile-panel-email" dir="ltr">{userEmail}</span>
                  <span className="m01-profile-panel-role">{userRole}</span>
                </div>
                <div className="m01-profile-usage">
                  <span className="m01-profile-usage-label">
                    حجم مصرفی:{" "}
                    <b>
                      {storageUsedGb.toLocaleString("fa-IR")} از{" "}
                      {storageTotalGb.toLocaleString("fa-IR")} گیگابایت
                    </b>{" "}
                    ({Math.round((storageUsedGb / storageTotalGb) * 100).toLocaleString("fa-IR")}٪)
                  </span>
                  <div
                    className="m01-profile-meter"
                    role="progressbar"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round((storageUsedGb / storageTotalGb) * 100)}
                    aria-label="حجم مصرفی صندوق"
                  >
                    <motion.span
                      initial={reduceMotion ? false : { width: 0 }}
                      animate={{ width: `${Math.min(100, (storageUsedGb / storageTotalGb) * 100)}%` }}
                      transition={{ duration: reduceMotion ? 0 : 0.5, ease: EASE_OUT, delay: 0.1 }}
                    />
                  </div>
                </div>
                <div className="m01-profile-menu" role="menu" aria-label="تنظیمات حساب">
                  {PROFILE_ACTIONS.map((action) => (
                    <button
                      key={action.id}
                      type="button"
                      role="menuitem"
                      onClick={() => handleProfileAction(action.id)}
                    >
                      <span>{action.label}</span>
                      <action.icon size={15} strokeWidth={1.7} aria-hidden="true" />
                    </button>
                  ))}
                </div>
                </motion.div>,
                document.body,
              )
            : null}
          <button
            ref={userCardRef}
            type="button"
            className={`m01-user-card ${isProfileOpen ? "is-open" : ""}`}
            onClick={toggleProfile}
            aria-expanded={isProfileOpen}
            aria-haspopup="dialog"
          >
            <span className="m01-user-card-avatar" aria-hidden="true">
              {userInitials}
              <span className="m01-user-card-online" />
            </span>
            {!collapsed && (
              <span className="m01-user-card-texts">
                <strong>{userName}</strong>
                <small>{userRole}</small>
                <small dir="ltr" className="m01-user-card-handle">{userHandle} • USTMB</small>
              </span>
            )}
            <ChevronDown size={15} className="m01-user-card-caret" aria-hidden="true" />
          </button>
        </div>
        <div className="m01-sidebar-actions m01-sidebar-actions--footer">
          <button
            ref={logoutBtnRef}
            type="button"
            onClick={openLogoutDialog}
            className="m01-logout-btn m01-logout-btn--compact"
          >
            <LogOut size={16} />{!collapsed && <span>خروج از سامانه</span>}
          </button>
          <NotificationBell
            items={notifications ?? []}
            isMuted={isMuted}
            onArchive={onNotificationArchive}
            onDelete={onNotificationDelete}
            onOpen={onNotificationOpen}
          />
          <button type="button" onClick={() => { playActivitySound("nav-switch", isMuted); onToggleNightShift(); }} title={isNightShift ? "حالت روز" : "حالت شب"} aria-label={isNightShift ? "حالت روز" : "حالت شب"} className="m01-icon-btn">
            {isNightShift ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <button type="button" onClick={() => { onToggleMute(); playActivitySound("nav-switch", isMuted); }} title={isMuted ? "روشن کردن صدا" : "قطع صدا"} aria-label={isMuted ? "روشن کردن صدا" : "قطع صدا"} className={`m01-icon-btn ${isMuted ? "m01-icon-btn--muted" : ""}`}>
            {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
          </button>
        </div>
        <LogoutDialog
          open={isLogoutOpen}
          userName={userName}
          userInitials={userInitials}
          isMuted={isMuted}
          isNight={isNightShift}
          origin={logoutOrigin}
          onCancel={() => setIsLogoutOpen(false)}
          onConfirm={() => {
            setIsLogoutOpen(false);
            onLogout();
          }}
        />
      </footer>
    </aside>
  );
};
