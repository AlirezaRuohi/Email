export type MailCategory = "all" | "educational" | "research" | "admin";
export type StoryOrigin = "contacts" | "messages";
export type CustomFolderId = `custom-${string}`;

export interface CustomFolder {
  id: CustomFolderId;
  name: string;
}

export interface MailLabel {
  id: string;
  name: string;
  color: string;
}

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
  | "templates"
  | "reminders"
  | CustomFolderId;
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
  ringColor?: string;
  unreadCount?: number;
  isOnline: boolean;
  online?: boolean;
}

export type OutboxState = "queued" | "scheduled" | "failed";

export interface MailTemplate {
  id: string;
  title: string;
  subject: string;
  body: string;
  categoryLabel: string;
  usageCount: number;
}

export interface MailAttachment {
  id: string;
  name: string;
  size: string;
  type: "pdf" | "xlsx" | "docx";
}

export interface MailTable {
  caption?: string;
  head: string[];
  rows: string[][];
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
  labels?: string[];
  /** Physical folder; omitted messages are treated as inbox messages. */
  folder?: MailFolder;
  toRecipients?: string[];
  ccRecipients?: string[];
  bccRecipients?: string[];
  outboxState?: OutboxState;
  scheduledFor?: string;
  reminderAt?: string;
  attachments: MailAttachment[];
  /** Attachment payloads: File in memory, blobUrl when restored from IndexedDB. */
  attachmentFiles?: {
    name: string;
    size: number;
    type: string;
    file?: File;
    blobUrl?: string;
  }[];
  tables?: MailTable[];
}