import React from "react";
import type { CustomFolder } from "../../types/mail";
import { FolderManagerPage } from "./FolderManagerPage";
import { SettingsPage, type SettingsTab } from "./SettingsPage";
import { ContactsPage, type ContactsFocus, type ContactsTab } from "./ContactsPage";
import { CalendarPage, type CalendarTab } from "./CalendarPage";
import { SecurityPage, type SecurityTab } from "./SecurityPage";

export interface ActiveSection {
  group: string;
  item: string;
}

interface SectionRouterProps {
  section: ActiveSection;
  customFolders: CustomFolder[];
  userName: string;
  userEmail: string;
  userRole?: string;
  wordTargetEnabled?: boolean;
  onToggleWordTarget?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebarCollapsed?: () => void;
  favoriteContactsMode?: "move" | "hidden";
  onChangeFavoriteContactsMode?: (mode: "move" | "hidden") => void;
  onCreateFolder: (name: string) => void;
  onRenameFolder: (id: CustomFolder["id"], name: string) => void;
  onDeleteFolder: (id: CustomFolder["id"]) => void;
  onClose: () => void;
  onToast: (message: string) => void;
}

const contactsTab = (item: string): ContactsTab => {
  if (item.includes("گروه")) return "groups";
  if (item.includes("توزیع")) return "distribution";
  if (item.includes("مشترک")) return "shared";
  if (item.includes("درون‌ریزی")) return "import";
  if (item.includes("برون‌بری")) return "export";
  return "contacts";
};

const calendarTab = (item: string): CalendarTab => {
  if (item.includes("دستورکار") || item.includes("رویداد")) return "agenda";
  if (item.includes("وظایف")) return "tasks";
  if (item.includes("مشترک")) return "shared";
  if (item.includes("منابع") || item.includes("اتاق")) return "resources";
  return "calendar";
};

const settingsTab = (item: string): SettingsTab => {
  if (item.includes("امضا")) return "signatures";
  if (item.includes("فیلتر")) return "filters";
  if (item.includes("پاسخ‌گوی")) return "vacation";
  if (item.includes("ترجیحات")) return "preferences";
  if (item.includes("هویت")) return "identities";
  return "identities";
};

const securityTab = (item: string): SecurityTab => {
  if (item.includes("هرزنامه") || item.includes("قرنطینه")) return "spam";
  if (item.includes("امنیت") || item.includes("2FA") || item.includes("رمز")) return "security";
  if (item.includes("نشست") || item.includes("دستگاه")) return "sessions";
  if (item.includes("Aliases") || item.includes("هویت‌های ارسال")) return "aliases";
  return "profile";
};

export const SectionRouter: React.FC<SectionRouterProps> = ({
  section,
  customFolders,
  userName,
  userEmail,
  userRole,
  wordTargetEnabled,
  onToggleWordTarget,
  sidebarCollapsed,
  onToggleSidebarCollapsed,
  favoriteContactsMode,
  onChangeFavoriteContactsMode,
  onCreateFolder,
  onRenameFolder,
  onDeleteFolder,
  onClose,
  onToast,
}) => {
  const { group, item } = section;

  if (item === "مدیریت پوشه‌ها") {
    return (
      <FolderManagerPage
        customFolders={customFolders}
        onCreate={onCreateFolder}
        onRename={onRenameFolder}
        onDelete={onDeleteFolder}
        onClose={onClose}
        onToast={onToast}
      />
    );
  }

  if (group === "مخاطبان") {
    const initialTab = contactsTab(item);
    const focus: ContactsFocus = item.includes("درون‌ریزی")
      ? "import"
      : item.includes("برون‌بری")
        ? "export"
        : null;
    return (
      <ContactsPage
        initialTab={initialTab}
        focus={focus}
        onClose={onClose}
        onToast={onToast}
      />
    );
  }

  if (group === "تقویم") {
    return (
      <CalendarPage
        initialTab={calendarTab(item)}
        onClose={onClose}
        onToast={onToast}
      />
    );
  }

  if (group === "تنظیمات" || group === "حساب") {
    if (
      item.includes("امنیت") ||
      item.includes("پروفایل") ||
      item.includes("نشست") ||
      item.includes("Aliases") ||
      item.includes("رمز") ||
      item.includes("هرزنامه") ||
      item.includes("قرنطینه")
    ) {
      return (
        <SecurityPage
          initialTab={securityTab(item)}
          userName={userName}
          userEmail={userEmail}
          userRole={userRole}
          onClose={onClose}
          onToast={onToast}
        />
      );
    }
    return (
      <SettingsPage
        initialTab={settingsTab(item)}
        onClose={onClose}
        onToast={onToast}
        wordTargetEnabled={wordTargetEnabled}
        onToggleWordTarget={onToggleWordTarget}
        sidebarCollapsed={sidebarCollapsed}
        onToggleSidebarCollapsed={onToggleSidebarCollapsed}
        favoriteContactsMode={favoriteContactsMode}
        onChangeFavoriteContactsMode={onChangeFavoriteContactsMode}
      />
    );
  }

  return (
    <SettingsPage
      initialTab={settingsTab(item)}
      onClose={onClose}
      onToast={onToast}
      wordTargetEnabled={wordTargetEnabled}
      onToggleWordTarget={onToggleWordTarget}
      sidebarCollapsed={sidebarCollapsed}
      onToggleSidebarCollapsed={onToggleSidebarCollapsed}
      favoriteContactsMode={favoriteContactsMode}
      onChangeFavoriteContactsMode={onChangeFavoriteContactsMode}
    />
  );
};
