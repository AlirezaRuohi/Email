import type { MailLabel } from "../types/mail";

export const MAIL_LABELS: MailLabel[] = [
  { id: "work", name: "کاری", color: "#3B6EF6" },
  { id: "important", name: "مهم", color: "#D97706" },
  { id: "follow-up", name: "پیگیری", color: "#0F9F6E" },
  { id: "finance", name: "مالی", color: "#8B5CF6" },
  { id: "personal", name: "شخصی", color: "#EC4899" },
];

export type AddressBookId = "personal" | "shared" | "collected";

export interface AddressBookMeta {
  id: AddressBookId;
  name: string;
  description: string;
  readonly?: boolean;
  cardDavPath: string;
}

export const ADDRESS_BOOKS: AddressBookMeta[] = [
  {
    id: "personal",
    name: "مخاطبان شخصی",
    description: "دفترچه اختصاصی همگام با CardDAV",
    cardDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/m.hosseini@ustmb.ac.ir/Contacts/personal/",
  },
  {
    id: "shared",
    name: "مخاطبان مشترک سازمانی",
    description: "فهرست واحدها و دفاتر دانشگاه (اشتراکی)",
    readonly: true,
    cardDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/shared/Contacts/directory/",
  },
  {
    id: "collected",
    name: "آدرس‌های گردآوری‌شده",
    description: "مخاطبان استخراج‌شده از مکاتبات اخیر",
    cardDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/m.hosseini@ustmb.ac.ir/Contacts/collected/",
  },
];

export interface AddressGroup {
  id: string;
  name: string;
  color?: string;
}

export interface AddressContact {
  id: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  groupIds: string[];
  org?: string;
  department?: string;
  address?: string;
  notes?: string;
  addressBookId?: AddressBookId;
  starred?: boolean;
}

export const ADDRESS_GROUPS: AddressGroup[] = [
  { id: "university", name: "دانشگاه", color: "#3B6EF6" },
  { id: "faculty", name: "هیئت علمی", color: "#0F9F6E" },
  { id: "students", name: "دانشجویان", color: "#D97706" },
  { id: "partners", name: "شرکای کاری", color: "#8B5CF6" },
];

export const ADDRESS_CONTACTS: AddressContact[] = [
  {
    id: "c1",
    name: "دکتر امینی",
    email: "aamini@ust.ac.ir",
    phone: "0111-3234567",
    role: "معاون آموزشی",
    org: "دانشگاه علوم و فنون مازندران",
    department: "معاونت آموزشی",
    address: "بابل، بلوار دانشگاه، ساختمان اداری، طبقه ۲",
    notes: "مسئول هماهنگی تقویم آموزشی و جلسات هیئت رئیسه",
    addressBookId: "personal",
    starred: true,
    groupIds: ["university", "faculty"],
  },
  {
    id: "c2",
    name: "مهندس رشیدی",
    email: "rashidi@ust.ac.ir",
    phone: "0111-3234568",
    role: "مدیریت فناوری",
    org: "دانشگاه علوم و فنون مازندران",
    department: "مرکز فناوری اطلاعات",
    address: "بابل، ساختمان مرکز کامپیوتر",
    addressBookId: "personal",
    groupIds: ["university"],
  },
  {
    id: "c3",
    name: "دکتر قاسمی",
    email: "ghasemi@ust.ac.ir",
    phone: "0111-3234569",
    role: "گروه پژوهشی",
    org: "دانشگاه علوم و فنون مازندران",
    department: "معاونت پژوهش و فناوری",
    addressBookId: "personal",
    starred: true,
    groupIds: ["faculty"],
  },
  {
    id: "c4",
    name: "خانم فرهمند",
    email: "farahmand@ust.ac.ir",
    phone: "0111-3234570",
    role: "آموزش اداری",
    org: "دانشگاه علوم و فنون مازندران",
    department: "اداره آموزش",
    addressBookId: "personal",
    groupIds: ["university"],
  },
  {
    id: "c5",
    name: "دکتر کیانی",
    email: "kiani@ust.ac.ir",
    phone: "0911-1112233",
    role: "گروه کامپیوتر",
    org: "دانشگاه علوم و فنون مازندران",
    department: "دانشکده برق و کامپیوتر",
    addressBookId: "personal",
    groupIds: ["faculty", "partners"],
  },
  {
    id: "c6",
    name: "سارا محمدی",
    email: "s.mohammadi@student.ust.ac.ir",
    phone: "0912-4445566",
    role: "دانشجوی دکتری",
    org: "دانشگاه علوم و فنون مازندران",
    department: "مهندسی کامپیوتر",
    addressBookId: "collected",
    groupIds: ["students"],
  },
  {
    id: "c7",
    name: "علی رضایی",
    email: "a.rezaei@student.ust.ac.ir",
    phone: "0913-7778899",
    role: "دانشجوی ارشد",
    org: "دانشگاه علوم و فنون مازندران",
    department: "مهندسی برق",
    addressBookId: "collected",
    groupIds: ["students"],
  },
  {
    id: "c8",
    name: "شرکت پردازش داده پارس",
    email: "info@parssdata.ir",
    phone: "021-88776655",
    role: "شریک تجاری",
    org: "پردازش داده پارس",
    address: "تهران، خیابان بهشتی",
    addressBookId: "personal",
    groupIds: ["partners"],
  },
  {
    id: "c9",
    name: "دبیرخانه مرکزی دانشگاه",
    email: "office@ustmb.ac.ir",
    phone: "0111-3234500",
    role: "دفتر مکاتبات رسمی",
    org: "دانشگاه علوم و فنون مازندران",
    department: "دبیرخانه",
    addressBookId: "shared",
    groupIds: ["university"],
  },
  {
    id: "c10",
    name: "پشتیبانی زیرساخت و ایمیل",
    email: "helpdesk@ustmb.ac.ir",
    phone: "0111-3234599",
    role: "میز خدمت IT",
    org: "دانشگاه علوم و فنون مازندران",
    department: "مرکز فناوری اطلاعات",
    addressBookId: "shared",
    groupIds: ["university"],
  },
];

export interface DistributionList {
  id: string;
  name: string;
  email: string;
  description: string;
  members: string[];
  moderation: "open" | "members" | "moderators";
}

export const INITIAL_DISTRIBUTION_LISTS: DistributionList[] = [
  {
    id: "dl1",
    name: "اعضای هیئت علمی",
    email: "faculty@ustmb.ac.ir",
    description: "اطلاع‌رسانی جلسات، بخشنامه‌های آموزشی و پژوهشی",
    members: ["aamini@ust.ac.ir", "ghasemi@ust.ac.ir", "kiani@ust.ac.ir"],
    moderation: "moderators",
  },
  {
    id: "dl2",
    name: "کارشناسان آموزش",
    email: "edu-staff@ustmb.ac.ir",
    description: "هماهنگی امور ثبت‌نام و برنامه‌ریزی درسی",
    members: ["farahmand@ust.ac.ir", "aamini@ust.ac.ir"],
    moderation: "members",
  },
  {
    id: "dl3",
    name: "پشتیبانی و زیرساخت",
    email: "it-ops@ustmb.ac.ir",
    description: "گزارش‌های پایش سرور ایمیل و شبکه دانشگاه",
    members: ["rashidi@ust.ac.ir", "helpdesk@ustmb.ac.ir"],
    moderation: "open",
  },
];

const isoDay = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};

export interface CalendarSource {
  id: string;
  name: string;
  color: string;
  owner: string;
  kind: "personal" | "shared" | "holiday";
  access: "owner" | "read-write" | "read";
  visible: boolean;
  calDavPath: string;
}

export const INITIAL_CALENDARS: CalendarSource[] = [
  {
    id: "cal-personal",
    name: "تقویم من",
    color: "#2563EB",
    owner: "m.hosseini@ustmb.ac.ir",
    kind: "personal",
    access: "owner",
    visible: true,
    calDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/m.hosseini@ustmb.ac.ir/Calendar/personal/",
  },
  {
    id: "cal-edu",
    name: "معاونت آموزشی (مشترک)",
    color: "#0F9F6E",
    owner: "education@ustmb.ac.ir",
    kind: "shared",
    access: "read-write",
    visible: true,
    calDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/education@ustmb.ac.ir/Calendar/personal/",
  },
  {
    id: "cal-research",
    name: "شورای پژوهشی",
    color: "#8B5CF6",
    owner: "research@ustmb.ac.ir",
    kind: "shared",
    access: "read",
    visible: true,
    calDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/research@ustmb.ac.ir/Calendar/personal/",
  },
  {
    id: "cal-holidays",
    name: "مناسبت‌ها و تعطیلات رسمی",
    color: "#D97706",
    owner: "system@ustmb.ac.ir",
    kind: "holiday",
    access: "read",
    visible: true,
    calDavPath: "https://mail.ustmb.ac.ir/SOGo/dav/public/Calendar/ir-holidays/",
  },
];

export interface CalendarResource {
  id: string;
  name: string;
  type: "room" | "equipment";
  capacity?: number;
  location: string;
  status: "available" | "busy" | "maintenance";
  features: string[];
  nextBooking?: string;
}

export const INITIAL_RESOURCES: CalendarResource[] = [
  {
    id: "res-1",
    name: "سالن شورای دانشگاه",
    type: "room",
    capacity: 28,
    location: "ساختمان مرکزی، طبقه ۳",
    status: "available",
    features: ["ویدئوکنفرانس", "میکروفن رومیزی", "پرده نمایش"],
    nextBooking: "امروز ۱۰:۰۰",
  },
  {
    id: "res-2",
    name: "آمفی‌تئاتر مرکزی",
    type: "room",
    capacity: 180,
    location: "مجتمع آموزشی، طبقه همکف",
    status: "busy",
    features: ["سیستم صوت حرفه‌ای", "ویدئوپروژکتور 4K", "ضبط جلسه"],
    nextBooking: "۲ روز آینده ۱۴:۰۰",
  },
  {
    id: "res-3",
    name: "اتاق جلسات آموزش",
    type: "room",
    capacity: 12,
    location: "معاونت آموزشی، اتاق ۲۰۴",
    status: "available",
    features: ["وایت‌برد شیشه‌ای", "نمایشگر ۶۵ اینچ"],
  },
  {
    id: "res-4",
    name: "کیت ویدئوپروژکتور سیار",
    type: "equipment",
    location: "واحد پشتیبانی IT",
    status: "available",
    features: ["HDMI / USB-C", "پرده پرتابل"],
  },
  {
    id: "res-5",
    name: "سیستم ویدئوکنفرانس پرتابل",
    type: "equipment",
    location: "واحد پشتیبانی IT",
    status: "maintenance",
    features: ["دوربین PTZ", "اسپیکرفون"],
    nextBooking: "در حال سرویس دوره‌ای",
  },
];

export interface CalendarEvent {
  id: string;
  title: string;
  date: string;
  time: string;
  endTime?: string;
  location: string;
  calendarId?: string;
  allDay?: boolean;
  status?: "confirmed" | "tentative" | "free";
  attendees?: string[];
  resourceId?: string;
  description?: string;
}

export const INITIAL_EVENTS: CalendarEvent[] = [
  {
    id: "e1",
    title: "جلسه هیئت رئیسه",
    date: isoDay(0),
    time: "10:00",
    endTime: "11:30",
    location: "سالن شورای دانشگاه",
    calendarId: "cal-edu",
    status: "confirmed",
    attendees: ["aamini@ust.ac.ir", "rashidi@ust.ac.ir"],
    resourceId: "res-1",
    description: "بررسی برنامه آموزشی نیمسال آینده و گزارش فناوری اطلاعات",
  },
  {
    id: "e2",
    title: "دفاع پایان‌نامه",
    date: isoDay(2),
    time: "14:00",
    endTime: "16:00",
    location: "آمفی‌تئاتر مرکزی",
    calendarId: "cal-research",
    status: "confirmed",
    attendees: ["ghasemi@ust.ac.ir", "s.mohammadi@student.ust.ac.ir"],
    resourceId: "res-2",
  },
  {
    id: "e3",
    title: "کارگاه برنامه‌ریزی درسی",
    date: isoDay(5),
    time: "09:30",
    endTime: "12:00",
    location: "اتاق جلسات آموزش",
    calendarId: "cal-edu",
    status: "tentative",
    attendees: ["farahmand@ust.ac.ir"],
    resourceId: "res-3",
  },
  {
    id: "e4",
    title: "بازدید صنعتی",
    date: isoDay(9),
    time: "08:00",
    endTime: "13:00",
    location: "مجمع صنعتی مازندران",
    calendarId: "cal-personal",
    status: "confirmed",
  },
  {
    id: "e5",
    title: "سمینار پژوهش",
    date: isoDay(13),
    time: "13:00",
    endTime: "15:00",
    location: "تالار پژوهش",
    calendarId: "cal-research",
    status: "free",
  },
];

export interface TaskItem {
  id: string;
  title: string;
  due: string;
  done: boolean;
  priority: "high" | "normal" | "low";
  category?: string;
  progress?: number;
  notes?: string;
}

export const INITIAL_TASKS: TaskItem[] = [
  { id: "t1", title: "تأیید برنامه‌های ترم", due: isoDay(1), done: false, priority: "high", category: "آموزش", progress: 50 },
  { id: "t2", title: "پاسخ به نامه‌های اداری", due: isoDay(3), done: false, priority: "normal", category: "اداری", progress: 25 },
  { id: "t3", title: "به‌روزرسانی تقویم پژوهشی", due: isoDay(6), done: true, priority: "normal", category: "پژوهش", progress: 100 },
];

export interface SignatureItem {
  id: string;
  name: string;
  body: string;
  isDefault: boolean;
  isHtml?: boolean;
}

export const INITIAL_SIGNATURES: SignatureItem[] = [
  {
    id: "s1",
    name: "امضای آموزشی",
    body: "با تشکر — معاونت آموزشی و امور ارتباطات دانشگاه علوم و فنون مازندران",
    isDefault: true,
  },
  {
    id: "s2",
    name: "امضای پژوهشی",
    body: "گروه پژوهشی برق و کامپیوتر — دانشگاه علوم و فنون مازندران",
    isDefault: false,
  },
];

export type FilterField = "from" | "to" | "subject" | "size";
export type FilterOperator = "contains" | "equals" | "startsWith";
export type FilterActionType = "move" | "priority" | "label" | "junk" | "forward" | "discard";

export interface FilterItem {
  id: string;
  name: string;
  condition: string;
  action: string;
  enabled: boolean;
  match?: "all" | "any";
  field?: FilterField;
  operator?: FilterOperator;
  value?: string;
  actionType?: FilterActionType;
  actionTarget?: string;
  stopProcessing?: boolean;
}

export const INITIAL_FILTERS: FilterItem[] = [
  {
    id: "f1",
    name: "انتقال نامه‌های دانشگاه به بایگانی",
    condition: "فرستنده حاوی ust.ac.ir",
    action: "انتقال به بایگانی",
    enabled: true,
    match: "all",
    field: "from",
    operator: "contains",
    value: "ust.ac.ir",
    actionType: "move",
    actionTarget: "Archive",
    stopProcessing: true,
  },
  {
    id: "f2",
    name: "علامت‌گذاری نامه‌های اولویت‌دار",
    condition: "موضوع حاوی فوری",
    action: "افزودن اولویت بالا",
    enabled: true,
    match: "any",
    field: "subject",
    operator: "contains",
    value: "فوری",
    actionType: "priority",
    actionTarget: "high",
    stopProcessing: false,
  },
  {
    id: "f3",
    name: "هرزنامه‌های تبلیغاتی",
    condition: "موضوع حاوی تخفیف",
    action: "انتقال به هرزنامه",
    enabled: false,
    match: "all",
    field: "subject",
    operator: "contains",
    value: "تخفیف",
    actionType: "junk",
    actionTarget: "Junk",
    stopProcessing: true,
  },
];

export interface IdentityItem {
  id: string;
  name: string;
  email: string;
  isDefault: boolean;
  replyTo?: string;
  organization?: string;
  signatureId?: string;
}

export const INITIAL_IDENTITIES: IdentityItem[] = [
  {
    id: "i1",
    name: "معاونت آموزشی",
    email: "m.hosseini@ust.ac.ir",
    isDefault: true,
    replyTo: "m.hosseini@ust.ac.ir",
    organization: "دانشگاه علوم و فنون مازندران",
    signatureId: "s1",
  },
  {
    id: "i2",
    name: "گروه پژوهشی",
    email: "research@ust.ac.ir",
    isDefault: false,
    replyTo: "research@ust.ac.ir",
    organization: "معاونت پژوهش و فناوری",
    signatureId: "s2",
  },
];

export interface SessionItem {
  id: string;
  device: string;
  browser: string;
  location: string;
  lastActive: string;
  current?: boolean;
  ip?: string;
  deviceType?: "desktop" | "mobile";
}

export const INITIAL_SESSIONS: SessionItem[] = [
  {
    id: "ss1",
    device: "ویندوز ۱۱ — کروم",
    browser: "Chrome 131",
    location: "مازندران، ایران",
    lastActive: "همین حالا",
    ip: "185.143.232.18",
    deviceType: "desktop",
    current: true,
  },
  {
    id: "ss2",
    device: "آیفون ۱۵ — Safari",
    browser: "Mobile Safari",
    location: "مازندران، ایران",
    lastActive: "۲ ساعت پیش",
    ip: "185.143.232.44",
    deviceType: "mobile",
  },
  {
    id: "ss3",
    device: "اندروید — فایرفاکس",
    browser: "Firefox Android",
    location: "تهران، ایران",
    lastActive: "۳ روز پیش",
    ip: "91.98.112.7",
    deviceType: "mobile",
  },
];

export interface AliasItem {
  id: string;
  alias: string;
  verified: boolean;
  target?: string;
  active?: boolean;
  sendAs?: boolean;
}

export const INITIAL_ALIASES: AliasItem[] = [
  { id: "a1", alias: "education@ust.ac.ir", verified: true, target: "m.hosseini@ustmb.ac.ir", active: true, sendAs: true },
  { id: "a2", alias: "research@ust.ac.ir", verified: true, target: "m.hosseini@ustmb.ac.ir", active: true, sendAs: true },
  { id: "a3", alias: "info@ust.ac.ir", verified: false, target: "m.hosseini@ustmb.ac.ir", active: false, sendAs: false },
];

export type AppProtocol = "IMAP" | "SMTP" | "DAV" | "EAS";

export interface AppPasswordItem {
  id: string;
  name: string;
  protocols: AppProtocol[];
  prefix: string;
  createdAt: string;
  lastUsed: string;
  active: boolean;
}

export const INITIAL_APP_PASSWORDS: AppPasswordItem[] = [
  {
    id: "ap1",
    name: "Thunderbird میز کار",
    protocols: ["IMAP", "SMTP"],
    prefix: "mcw-9k4m",
    createdAt: "۱۴۰۵/۰۸/۱۲",
    lastUsed: "۱۰ دقیقه پیش",
    active: true,
  },
  {
    id: "ap2",
    name: "تقویم و مخاطبان iPhone",
    protocols: ["DAV"],
    prefix: "mcw-2x7p",
    createdAt: "۱۴۰۵/۰۹/۰۳",
    lastUsed: "دیروز",
    active: true,
  },
];

export interface SpamPolicyItem {
  id: string;
  pattern: string;
  type: "allow" | "block";
  note: string;
  createdAt: string;
}

export const INITIAL_SPAM_POLICIES: SpamPolicyItem[] = [
  { id: "sp1", pattern: "@ustmb.ac.ir", type: "allow", note: "دامنه اصلی دانشگاه", createdAt: "۱۴۰۵/۰۷/۰۱" },
  { id: "sp2", pattern: "@msrt.ir", type: "allow", note: "بخشنامه‌های وزارت علوم", createdAt: "۱۴۰۵/۰۷/۱۰" },
  { id: "sp3", pattern: "promo@ads-bulk.example", type: "block", note: "ایمیل‌های تبلیغاتی مکرر", createdAt: "۱۴۰۵/۰۹/۲۱" },
];

export interface QuarantineItem {
  id: string;
  from: string;
  subject: string;
  score: number;
  reason: string;
  receivedAt: string;
  status: "held" | "released" | "deleted";
}

export const INITIAL_QUARANTINE: QuarantineItem[] = [
  {
    id: "q1",
    from: "bounce@newsletter-spam.example",
    subject: "پیشنهاد ویژه تبلیغاتی آخر فصل",
    score: 9.4,
    reason: "امتیاز بالای Rspamd / کلیدواژه تبلیغاتی",
    receivedAt: "امروز ۰۸:۱۴",
    status: "held",
  },
  {
    id: "q2",
    from: "billing-alert@unknown-host.example",
    subject: "تأیید فوری حساب کاربری",
    score: 12.1,
    reason: "خطای SPF و نشانه فیشینگ",
    receivedAt: "دیروز ۲۱:۴۳",
    status: "held",
  },
];

export interface SecurityEvent {
  id: string;
  action: string;
  ip: string;
  location: string;
  time: string;
  status: "ok" | "warning";
}

export const INITIAL_SECURITY_EVENTS: SecurityEvent[] = [
  { id: "se1", action: "ورود موفق به وب‌میل", ip: "185.143.232.18", location: "مازندران، ایران", time: "امروز ۰۹:۱۲", status: "ok" },
  { id: "se2", action: "اتصال IMAP با رمز اپلیکیشن (Thunderbird)", ip: "185.143.232.18", location: "مازندران، ایران", time: "امروز ۰۸:۵۵", status: "ok" },
  { id: "se3", action: "تلاش ناموفق ورود (رمز نادرست)", ip: "91.98.112.7", location: "تهران، ایران", time: "۳ روز پیش ۱۷:۲۰", status: "warning" },
];

export interface GeneralPreferences {
  layout: "split-vertical" | "split-horizontal" | "list-only";
  density: "comfortable" | "cozy" | "compact";
  pageSize: 25 | 50 | 100;
  previewLines: 1 | 2 | 3;
  markReadDelay: 0 | 2 | 5;
  composeFormat: "html" | "plain";
  defaultReplyMode: "reply" | "reply-all";
  showImages: "always" | "known" | "ask";
  autoSaveMinutes: 1 | 2 | 5;
  confirmDelete: boolean;
  dateFormat: "jalali" | "gregorian";
  timezone: string;
  refreshIntervalMinutes: 0 | 1 | 5 | 15;
}

export const DEFAULT_PREFERENCES: GeneralPreferences = {
  layout: "split-vertical",
  density: "cozy",
  pageSize: 50,
  previewLines: 2,
  markReadDelay: 2,
  composeFormat: "html",
  defaultReplyMode: "reply",
  showImages: "known",
  autoSaveMinutes: 2,
  confirmDelete: true,
  dateFormat: "jalali",
  timezone: "Asia/Tehran",
  refreshIntervalMinutes: 5,
};

export interface CustomFolderMeta {
  subscribed: boolean;
  color?: string;
}

export interface ClientServerConfig {
  id: string;
  protocol: string;
  host: string;
  port: string;
  security: string;
  auth: string;
  note: string;
}

export const CLIENT_SERVER_CONFIGS: ClientServerConfig[] = [
  { id: "imap", protocol: "IMAP (دریافت)", host: "mail.ustmb.ac.ir", port: "993", security: "SSL/TLS", auth: "رمز عادی / App Password", note: "همگام‌سازی کامل پوشه‌ها" },
  { id: "smtp-tls", protocol: "SMTP (ارسال پیشنهادی)", host: "mail.ustmb.ac.ir", port: "587", security: "STARTTLS", auth: "رمز عادی / App Password", note: "ارسال امن مکاتبات" },
  { id: "smtp-ssl", protocol: "SMTP (جایگزین)", host: "mail.ustmb.ac.ir", port: "465", security: "SSL/TLS", auth: "رمز عادی / App Password", note: "سازگار با کلاینت‌های قدیمی‌تر" },
  { id: "caldav", protocol: "CalDAV (تقویم)", host: "https://mail.ustmb.ac.ir/SOGo/dav/", port: "443", security: "HTTPS", auth: "ایمیل کامل + App Password", note: "iOS، macOS، Thunderbird" },
  { id: "carddav", protocol: "CardDAV (مخاطبان)", host: "https://mail.ustmb.ac.ir/SOGo/dav/", port: "443", security: "HTTPS", auth: "ایمیل کامل + App Password", note: "همگام‌سازی دفترچه مخاطبان" },
  { id: "eas", protocol: "Exchange ActiveSync", host: "mail.ustmb.ac.ir", port: "443", security: "HTTPS", auth: "ایمیل کامل + App Password", note: "Outlook و موبایل" },
];