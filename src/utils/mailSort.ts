import type { MailMessage } from "../types/mail";

const PERSIAN_DIGITS = "۰۱۲۳۴۵۶۷۸۹";

const toEnglishDigits = (value: string): string =>
  value.replace(/[۰-۹]/g, (digit) => String(PERSIAN_DIGITS.indexOf(digit)));

export const parseMessageTimestamp = (timestamp: string): number => {
  const normalized = toEnglishDigits(timestamp ?? "")
    .replace(/\s+/g, " ")
    .trim();
  const separatorIndex = normalized.indexOf("•");
  const dayPart = separatorIndex >= 0 ? normalized.slice(0, separatorIndex) : "";
  const timePart =
    separatorIndex >= 0 ? normalized.slice(separatorIndex + 1) : normalized;
  const timeMatch = timePart.match(/(\d{1,2}):(\d{2})/);
  let daysAgo = 0;
  if (dayPart.includes("دیروز")) daysAgo = 1;
  const daysMatch = dayPart.match(/(\d+)\s*روز/);
  if (daysMatch) daysAgo = Number(daysMatch[1]);
  const now = new Date();
  if (!timeMatch) {
    return new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - daysAgo,
      23,
      59,
    ).getTime();
  }
  return new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate() - daysAgo,
    Number(timeMatch[1]),
    Number(timeMatch[2]),
  ).getTime();
};

export const sortMessagesNewestFirst = (
  messages: MailMessage[],
): MailMessage[] =>
  [...messages].sort(
    (a, b) => parseMessageTimestamp(b.timestamp) - parseMessageTimestamp(a.timestamp),
  );
