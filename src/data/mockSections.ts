import type { MailLabel } from "../types/mail";

export const MAIL_LABELS: MailLabel[] = [
  { id: "work", name: "کاری", color: "#3B6EF6" },
  { id: "important", name: "مهم", color: "#D97706" },
  { id: "follow-up", name: "پیگیری", color: "#0F9F6E" },
  { id: "finance", name: "مالی", color: "#8B5CF6" },
  { id: "personal", name: "شخصی", color: "#EC4899" },
];

export interface AddressGroup {
  id: string;
  name: string;
}

export interface AddressContact {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  groupIds: string[];
}

export const ADDRESS_GROUPS: AddressGroup[] = [
  { id: "university", name: "دانشگاه" },
  { id: "faculty", name: "هیئت علمی" },
  { id: "students", name: "دانشجویان" },
  { id: "partners", name: "شرکای کاری" },
];

export const ADDRESS_CONTACTS: AddressContact[] = [
  { id: "c1", name: "دکتر امینی", email: "aamini@ust.ac.ir", phone: "0111-3234567", role: "معاون آموزشی", groupIds: ["university", "faculty"] },
  { id: "c2", name: "مهندس رشیدی", email: "rashidi@ust.ac.ir", phone: "0111-3234568", role: "مدیریت فناوری", groupIds: ["university"] },
  { id: "c3", name: "دکتر قاسمی", email: "ghasemi@ust.ac.ir", phone: "0111-3234569", role: "گروه پژوهشی", groupIds: ["faculty"] },
  { id: "c4", name: "خانم فرهمند", email: "farahmand@ust.ac.ir", phone: "0111-3234570", role: "آموزش اداری", groupIds: ["university"] },
  { id: "c5", name: "دکتر کیانی", email: "kiani@ust.ac.ir", phone: "0911-1112233", role: "گروه کامپیوتر", groupIds: ["faculty", "partners"] },
  { id: "c6", name: "سارا محمدی", email: "s.mohammadi@student.ust.ac.ir", phone: "0912-4445566", role: "دانشجوی دکتری", groupIds: ["students"] },
  { id: "c7", name: "علی رضایی", email: "a.rezaei@student.ust.ac.ir", phone: "0913-7778899", role: "دانشجوی ارشد", groupIds: ["students"] },
  { id: "c8", name: "شرکت پردازش داده پارس", email: "info@parssdata.ir", phone: "021-88776655", role: "شریک تجاری", groupIds: ["partners"] },
];

const isoDay = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  location: string;
}

export const INITIAL_EVENTS: CalendarEvent[] = [
  { id: "e1", title: "جلسه هیئت رئیسه", date: isoDay(0), time: "10:00", location: "سالن شورای دانشگاه" },
  { id: "e2", title: "دفاع پایان‌نامه", date: isoDay(2), time: "14:00", location: "آمفی‌تئاتر مرکزی" },
  { id: "e3", title: "کارگاه برنامه‌ریزی درسی", date: isoDay(5), time: "09:30", location: "اتاق جلسات آموزش" },
  { id: "e4", title: "بازدید صنعتی", date: isoDay(9), time: "08:00", location: "مجمع صنعتی مازندران" },
  { id: "e5", title: "سمینار پژوهش", date: isoDay(13), time: "13:00", location: "تالار پژوهش" },
];

export interface TaskItem {
  id: string;
  title: string;
  due: string;
  done: boolean;
  priority: "high" | "normal";
}

export const INITIAL_TASKS: TaskItem[] = [
  { id: "t1", title: "تأیید برنامه‌های ترم", due: isoDay(1), done: false, priority: "high" },
  { id: "t2", title: "پاسخ به نامه‌های اداری", due: isoDay(3), done: false, priority: "normal" },
  { id: "t3", title: "به‌روزرسانی تقویم پژوهشی", due: isoDay(6), done: true, priority: "normal" },
];

export interface SignatureItem {
  id: string;
  name: string;
  body: string;
  isDefault: boolean;
}

export const INITIAL_SIGNATURES: SignatureItem[] = [
  { id: "s1", name: "امضای آموزشی", body: "با تشکر — معاونت آموزشی و امور ارتباطات دانشگاه علوم و فنون مازندران", isDefault: true },
  { id: "s2", name: "امضای پژوهشی", body: "گروه پژوهشی برق و کامپیوتر — دانشگاه علوم و فنون مازندران", isDefault: false },
];

export interface FilterItem {
  id: string;
  name: string;
  condition: string;
  action: string;
  enabled: boolean;
}

export const INITIAL_FILTERS: FilterItem[] = [
  { id: "f1", name: "انتقال نامه‌های دانشگاه به بایگانی", condition: "فرستنده حاوی ust.ac.ir", action: "انتقال به بایگانی", enabled: true },
  { id: "f2", name: "علامت‌گذاری نامه‌های اولویت‌دار", condition: "موضوع حاوی فوری", action: "افزودن اولویت بالا", enabled: true },
  { id: "f3", name: "هرزنامه‌های تبلیغاتی", condition: "موضوع حاوی تخفیف", action: "انتقال به هرزنامه", enabled: false },
];

export interface IdentityItem {
  id: string;
  name: string;
  email: string;
  isDefault: boolean;
}

export const INITIAL_IDENTITIES: IdentityItem[] = [
  { id: "i1", name: "معاونت آموزشی", email: "m.hosseini@ust.ac.ir", isDefault: true },
  { id: "i2", name: "گروه پژوهشی", email: "research@ust.ac.ir", isDefault: false },
];

export interface SessionItem {
  id: string;
  device: string;
  browser: string;
  location: string;
  lastActive: string;
  current?: boolean;
}

export const INITIAL_SESSIONS: SessionItem[] = [
  { id: "ss1", device: "ویندوز ۱۱ — کروم", browser: "Chrome 131", location: "مازندران، ایران", lastActive: "همین حالا", current: true },
  { id: "ss2", device: "آیفون ۱۵ — safari", browser: "Mobile Safari", location: "مازندران، ایران", lastActive: "۲ ساعت پیش" },
  { id: "ss3", device: "اندروید — فایرفاکس", browser: "Firefox Android", location: "تهران، ایران", lastActive: "۳ روز پیش" },
];

export interface AliasItem {
  id: string;
  alias: string;
  verified: boolean;
}

export const INITIAL_ALIASES: AliasItem[] = [
  { id: "a1", alias: "education@ust.ac.ir", verified: true },
  { id: "a2", alias: "research@ust.ac.ir", verified: true },
  { id: "a3", alias: "info@ust.ac.ir", verified: false },
];
