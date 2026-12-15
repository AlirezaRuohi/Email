export type MailCategory = "all" | "educational" | "research" | "admin";
export type MailFolder =
  | "inbox"
  | "sent"
  | "starred"
  | "drafts"
  | "faculty"
  | "archive"
  | "outbox"
  | "junk"
  | "trash"
  | "templates";
export type SidebarSectionId = MailFolder;

export interface FavoriteContact {
  id: string;
  name: string;
  role: string;
  email: string;
  initials: string;
  avatarUrl?: string;
  badgeColor: string;
  badgeBg?: string;
  unreadCount?: number;
  isOnline: boolean;
  online?: boolean;
}

export interface MailAttachment {
  id: string;
  name: string;
  size: string;
  type: "pdf" | "xlsx" | "docx";
}

export interface MailMessage {
  id: string;
  senderName: string;
  senderDepartment: string;
  senderDept?: string;
  senderEmail: string;
  senderInitials: string;
  letterCode: string;
  letterNumber?: string;
  subject: string;
  preview: string;
  greeting: string;
  bodyGreeting?: string;
  bodyParagraphs: string[];
  signature: string;
  bodySignOff?: string;
  timestamp: string;
  category: Exclude<MailCategory, "all">;
  categoryLabel: string;
  isHighPriority?: boolean;
  isStarred: boolean;
  isUnread: boolean;
  /** Physical folder; omitted messages are treated as inbox messages. */
  folder?: MailFolder;
  attachments: MailAttachment[];
}