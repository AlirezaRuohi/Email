export type ComposeSchedule = "now" | "end-of-day" | "next-week" | "custom";

export interface ComposeScheduleValue {
  schedule: ComposeSchedule;
  scheduledAt?: string;
}

const persianDateFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  day: "numeric",
  month: "long",
  year: "numeric",
});

const persianMonthFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "long",
  year: "numeric",
});

const persianMonthKeyFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  month: "numeric",
  year: "numeric",
});

const persianDayFormatter = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
  day: "numeric",
});

const persianTimeFormatter = new Intl.DateTimeFormat("fa-IR", {
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export const isValidScheduledAt = (value?: string): value is string =>
  !!value && Number.isFinite(Date.parse(value));

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";
const ARABIC_DIGITS = "٠١٢٣٤٥٦٧٨٩";

export const toLatinDigits = (value: string): string =>
  value.replace(/[\u06F0-\u06F9\u0660-\u0669]/g, (digit) => {
    const persianIndex = PERSIAN_DIGITS.indexOf(digit);
    if (persianIndex >= 0) return String(persianIndex);
    return String(ARABIC_DIGITS.indexOf(digit));
  });

export const parseTimeInput = (
  value: string,
): { hours: number; minutes: number } | null => {
  const normalized = toLatinDigits(value).trim();
  if (!normalized) return null;

  let hours = -1;
  let minutes = -1;
  const withSeparator = normalized.match(/^(\d{1,2})\s*[:.،؛,]\s*(\d{1,2})$/);
  const packed = normalized.match(/^(\d{1,2})(\d{2})$/);
  const hoursOnly = normalized.match(/^(\d{1,2})$/);

  if (withSeparator) {
    hours = Number(withSeparator[1]);
    minutes = Number(withSeparator[2]);
  } else if (packed) {
    hours = Number(packed[1]);
    minutes = Number(packed[2]);
  } else if (hoursOnly) {
    hours = Number(hoursOnly[1]);
    minutes = 0;
  }

  if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
  return { hours, minutes };
};

export const getInitialScheduledDate = (
  schedule: ComposeSchedule,
  scheduledAt?: string,
  now = new Date(),
): Date => {
  if (schedule === "custom" && isValidScheduledAt(scheduledAt)) {
    return new Date(scheduledAt);
  }

  const date = new Date(now);
  if (schedule === "end-of-day") {
    date.setHours(17, 0, 0, 0);
    return date;
  }
  if (schedule === "next-week") {
    const daysUntilSaturday = (6 - date.getDay() + 7) % 7 || 7;
    date.setDate(date.getDate() + daysUntilSaturday);
    date.setHours(8, 0, 0, 0);
    return date;
  }

  const minutesUntilNextSlot = Math.ceil((date.getMinutes() + 1) / 30) * 30;
  date.setMinutes(minutesUntilNextSlot, 0, 0);
  return date;
};

export const formatScheduledDateTime = (value: string): string => {
  if (!isValidScheduledAt(value)) return "زمان نامشخص";
  const date = new Date(value);
  return `${persianDateFormatter.format(date)}، ${persianTimeFormatter.format(date)}`;
};

export const formatPersianDate = (date: Date): string =>
  persianDateFormatter.format(date);

export const formatPersianTime = (date: Date): string =>
  persianTimeFormatter.format(date);

export const formatPersianCalendarDay = (date: Date): string =>
  persianDayFormatter.format(date);

const getPersianMonthKey = (date: Date): string =>
  persianMonthKeyFormatter.format(date);

const startOfDay = (date: Date): Date =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const addDays = (date: Date, amount: number): Date => {
  const result = new Date(date);
  result.setDate(result.getDate() + amount);
  return result;
};

export const getPersianCalendarMonth = (anchor: Date) => {
  const key = getPersianMonthKey(anchor);
  let firstDay = startOfDay(anchor);
  while (getPersianMonthKey(addDays(firstDay, -1)) === key) {
    firstDay = addDays(firstDay, -1);
  }

  const monthDays: Date[] = [];
  for (let day = firstDay; getPersianMonthKey(day) === key; day = addDays(day, 1)) {
    monthDays.push(day);
  }

  const leadingDays = (firstDay.getDay() + 1) % 7;
  const cellCount = Math.ceil((leadingDays + monthDays.length) / 7) * 7;
  const days = Array.from({ length: cellCount }, (_, index) =>
    addDays(firstDay, index - leadingDays),
  );

  return {
    key,
    label: persianMonthFormatter.format(anchor),
    days,
    monthDays,
  };
};

export const getAdjacentPersianMonth = (
  anchor: Date,
  direction: -1 | 1,
): Date => {
  const key = getPersianMonthKey(anchor);
  let date = startOfDay(anchor);
  do {
    date = addDays(date, direction);
  } while (getPersianMonthKey(date) === key);
  return date;
};
