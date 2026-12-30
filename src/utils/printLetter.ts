import type { MailMessage } from "../types/mail";
import { dateToJalali, JALALI_MONTH_NAMES } from "./jalali";
import { escapeHtml, sanitizeHtml } from "./sanitizeHtml";

const PRIORITY_LABELS: Record<NonNullable<MailMessage["priority"]>, string> = {
  normal: "عادی",
  important: "مهم",
  urgent: "فوری",
  critical: "حیاتی",
};

const SENSITIVITY_LABELS: Record<NonNullable<MailMessage["sensitivity"]>, string> = {
  normal: "عادی",
  internal: "داخلی",
  confidential: "محرمانه",
};

/**
 * Opens an official USTMB print-only letterhead view of a single letter in a
 * new window (sanitizing any rich HTML body). Falls back to window.print() if
 * the popup is blocked.
 */
export function printLetter(message: MailMessage): void {
  const now = dateToJalali(new Date());
  const printDate = `${now.jd.toLocaleString("fa-IR")} ${JALALI_MONTH_NAMES[now.jm - 1]} ${now.jy.toLocaleString("fa-IR", { useGrouping: false })}`;
  const recipients = (message.toRecipients ?? []).join("، ");
  const ccRecipients = (message.ccRecipients ?? []).join("، ");
  const bodyHtml = message.bodyHtml?.trim()
    ? sanitizeHtml(message.bodyHtml, { allowRemoteImages: false })
    : (message.bodyParagraphs ?? [])
        .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
        .join("");
  const greeting = message.greeting ?? message.bodyGreeting ?? "";
  const signature = message.signature ?? message.bodySignOff ?? "";
  const code = message.letterCode ?? message.letterNumber ?? "—";
  const attachments = (message.attachments ?? []).length
    ? `<div class="attachments"><strong>پیوست‌ها:</strong><ul>${message.attachments
        .map((att) => `<li>${escapeHtml(att.name)} (${escapeHtml(att.size)})</li>`)
        .join("")}</ul></div>`
    : "";

  const priorityBadge =
    message.priority && message.priority !== "normal"
      ? `<span class="stamp stamp--priority">${escapeHtml(PRIORITY_LABELS[message.priority])}</span>`
      : message.isHighPriority
        ? `<span class="stamp stamp--priority">اولویت بالا</span>`
        : "";
  const sensitivityBadge =
    message.sensitivity && message.sensitivity !== "normal"
      ? `<span class="stamp stamp--secret">${escapeHtml(SENSITIVITY_LABELS[message.sensitivity])}</span>`
      : "";

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="fa">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(message.subject || "چاپ نامه")}</title>
    <style>
      @page { margin: 18mm; }
      body { font-family: "Vazirmatn", Tahoma, sans-serif; margin: 0; padding: 24px 32px; line-height: 1.95; color: #111; }
      .letterhead { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 3px solid #111; padding-bottom: 12px; margin-bottom: 20px; }
      .letterhead-brand strong { display: block; font-size: 16px; }
      .letterhead-brand span { font-size: 11px; color: #555; }
      .letterhead-meta { font-size: 11px; text-align: left; color: #333; }
      .stamps { display: flex; gap: 6px; margin-bottom: 12px; }
      .stamp { display: inline-block; padding: 2px 10px; border: 1.5px solid #111; border-radius: 6px; font-size: 11px; font-weight: bold; }
      .stamp--priority { background: #fef3c7; border-color: #b45309; color: #92400e; }
      .stamp--secret { background: #fee2e2; border-color: #b91c1c; color: #991b1b; }
      h1 { font-size: 17px; margin: 0 0 12px; }
      .meta { background: #faf8f2; border: 1px solid #d4d4d4; border-radius: 8px; padding: 10px 14px; margin-bottom: 18px; font-size: 12px; color: #333; }
      .meta div { margin-bottom: 3px; }
      .body p { margin: 0 0 12px; text-align: justify; }
      .body table { width: 100%; border-collapse: collapse; margin: 14px 0; font-size: 12px; }
      .body th, .body td { border: 1px solid #999; padding: 6px 8px; text-align: right; }
      .body th { background: #f3f3f3; }
      .greeting { font-weight: bold; margin-bottom: 10px; }
      .signature { margin-top: 28px; font-weight: bold; }
      .attachments { font-size: 12px; margin-top: 22px; padding-top: 10px; border-top: 1px dashed #aaa; }
      .attachments ul { margin: 6px 0 0; padding-inline-start: 18px; }
      .footer { margin-top: 32px; padding-top: 8px; border-top: 1px solid #ddd; font-size: 10px; color: #777; text-align: center; }
    </style>
  </head>
  <body>
    <header class="letterhead">
      <div class="letterhead-brand">
        <strong>دانشگاه علوم و فنون مازندران</strong>
        <span>سامانه مکاتبات الکترونیکی دانشگاهی (USTMB)</span>
      </div>
      <div class="letterhead-meta">
        <div><strong>شماره مکاتبه:</strong> ${escapeHtml(code)}</div>
        <div><strong>تاریخ چاپ:</strong> ${escapeHtml(printDate)}</div>
      </div>
    </header>
    ${priorityBadge || sensitivityBadge ? `<div class="stamps">${priorityBadge}${sensitivityBadge}</div>` : ""}
    <h1>${escapeHtml(message.subject || "(بدون موضوع)")}</h1>
    <div class="meta">
      <div><strong>فرستنده:</strong> ${escapeHtml(message.senderName)} &lt;${escapeHtml(message.senderEmail)}&gt;</div>
      ${recipients ? `<div><strong>گیرندگان:</strong> ${escapeHtml(recipients)}</div>` : ""}
      ${ccRecipients ? `<div><strong>رونوشت (Cc):</strong> ${escapeHtml(ccRecipients)}</div>` : ""}
      <div><strong>زمان ثبت:</strong> ${escapeHtml(message.timestamp)}</div>
    </div>
    <div class="body">
      ${greeting ? `<div class="greeting">${escapeHtml(greeting)}</div>` : ""}
      ${bodyHtml}
      ${signature ? `<div class="signature">${escapeHtml(signature)}</div>` : ""}
    </div>
    ${attachments}
    <footer class="footer">چاپ‌شده از سامانه مکاتبات دانشگاه علوم و فنون مازندران</footer>
    <script>window.onload = function () { window.print(); };</script>
  </body>
</html>`;

  const win = window.open("", "_blank", "width=840,height=920");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
