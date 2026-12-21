import type { MailMessage } from "../types/mail";

const escapeHtml = (value: string): string =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

/**
 * Opens a print-only rendering of a single letter in a new window, so the
 * printed page shows the letter and not the app chrome (sidebar, toolbar,
 * notification panel…). Falls back to window.print() if the popup is blocked.
 */
export function printLetter(message: MailMessage): void {
  const recipients = (message.toRecipients ?? []).join("، ");
  const paragraphs = (message.bodyParagraphs ?? [])
    .map((paragraph) => `<p>${escapeHtml(paragraph)}</p>`)
    .join("");
  const attachments = (message.attachments ?? []).length
    ? `<ul class="attachments">${message.attachments
        .map((att) => `<li>${escapeHtml(att.name)} (${escapeHtml(att.size)})</li>`)
        .join("")}</ul>`
    : "";

  const html = `<!DOCTYPE html>
<html dir="rtl" lang="fa">
  <head>
    <meta charset="utf-8" />
    <title>${escapeHtml(message.subject || "چاپ نامه")}</title>
    <style>
      body { font-family: Tahoma, "Iranian Sans", sans-serif; margin: 32px; line-height: 1.9; color: #111; }
      h1 { font-size: 18px; margin: 0 0 12px; }
      .meta { border-bottom: 1px solid #ccc; padding-bottom: 10px; margin-bottom: 18px; font-size: 12px; color: #444; }
      .meta div { margin-bottom: 4px; }
      .attachments { font-size: 12px; margin-top: 18px; padding-inline-start: 18px; }
      p { margin: 0 0 12px; text-align: justify; }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(message.subject || "(بدون موضوع)")}</h1>
    <div class="meta">
      <div><strong>فرستنده:</strong> ${escapeHtml(message.senderName)} &lt;${escapeHtml(message.senderEmail)}&gt;</div>
      ${recipients ? `<div><strong>گیرندگان:</strong> ${escapeHtml(recipients)}</div>` : ""}
      <div><strong>تاریخ:</strong> ${escapeHtml(message.timestamp)}</div>
    </div>
    ${paragraphs}
    ${attachments}
    <script>window.onload = function () { window.print(); };</script>
  </body>
</html>`;

  const win = window.open("", "_blank", "width=820,height=900");
  if (!win) {
    window.print();
    return;
  }
  win.document.open();
  win.document.write(html);
  win.document.close();
}
