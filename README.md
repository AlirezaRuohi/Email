# Academic Mail Workspace
### A Persian, RTL-first university mail client prototype

A front-end prototype for a university correspondence workspace, designed around a distinctive **telegraph-and-paper** visual language. The application brings inbox workflows and common university communication tools into one responsive interface.

> **Project scope:** this repository contains the client application and local demo behavior. It is not a production mail server and does not currently send or receive real email over SMTP/IMAP.

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/React-19-61DAFB?logo=react">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript">
  <img alt="Vite" src="https://img.shields.io/badge/Vite-7-646CFF?logo=vite">
  <img alt="Tests" src="https://img.shields.io/badge/Tests-Vitest-6E9F18?logo=vitest">
</p>

## Product experience

- **Inbox:** folders, message list, reader, search, notifications, and favorite contacts.
- **Compose:** recipient fields, rich-text editing, drafts, real local file selection, drag-and-drop attachments, and message preview.
- **University tools:** contacts, groups, calendar, tasks, folder management, settings, and security screens.
- **Personalization:** light/dark theme, collapsible sidebar, sound preferences, and keyboard navigation.
- **Resilience:** browser history navigation, session expiry handling, and local persistence across refreshes.
- **Responsive UI:** layouts designed for desktop, tablet, and mobile widths.

## Technology

| Area | Technologies |
|---|---|
| UI | React, TypeScript, Vite |
| Styling and motion | Tailwind CSS, CSS tokens, Framer Motion |
| Rich text | Tiptap |
| Interaction | dnd-kit, Lucide |
| Local persistence | localStorage, sessionStorage, IndexedDB |
| Quality | TypeScript, ESLint, Vitest, React Testing Library, Playwright Core |

## Architecture

~~~mermaid
flowchart TB
    User[User] --> App[React application]
    App --> Auth[Authentication adapter]
    App --> Inbox[Inbox and compose UI]
    App --> Sections[Contacts, calendar, settings and security]
    Inbox --> MessageStore[(localStorage)]
    Inbox --> AttachmentStore[(IndexedDB)]
    Sections --> SectionStore[(localStorage)]
    Auth --> Session[(sessionStorage)]
    App --> API[Optional backend API contract]
~~~

## Run locally

### Requirements

- Node.js 22 or later
- npm

### Setup

~~~bash
npm ci
npm run dev
~~~

Vite prints the local development URL, usually http://localhost:5173.

### Build and preview

~~~bash
npm run build
npm run preview
~~~

## Verification

~~~bash
npm run lint
npm test
npm run build
~~~

The repository also includes browser-level QA scripts under **qa/** for navigation history, persistence, attachments, responsive layouts, sidebar behavior, keyboard navigation, and session expiry. These scripts require a local preview server and a compatible Chromium installation; see the commands in the [QA audit report](AUDIT-REPORT.md).

GitHub Actions runs the TypeScript build, lint checks, and Vitest suite on pushes and pull requests.

## Data and integration model

| Concern | Current behavior |
|---|---|
| Demo messages | Local sample data; not synchronized with an email server |
| Messages and drafts | Persisted in browser localStorage |
| Contacts and calendar data | Persisted in browser localStorage |
| Attachment bytes | Stored locally in IndexedDB |
| UI session | Development/mock session stored in sessionStorage with an expiry |
| Authentication | Mock adapter by default; optional backend login contract |
| Email transport | SMTP/IMAP integration is not implemented |

The backend authentication adapter can be configured with **VITE_AUTH_MODE=backend** and **VITE_API_BASE_URL**. The documented login contract is **POST /auth/login**, returning a token and user object.

**Important security note:** any variable prefixed with **VITE_** is bundled into the browser application and must be treated as public. IMAP/SMTP credentials, session-signing secrets, and provider keys belong in a server-side service only. The **MAIL_IMAP_*** and **MAIL_SMTP_*** examples are placeholders for a future backend; do not place real mail-server credentials in this frontend project.

## Known limitations and next integration steps

A production deployment requires a trusted backend and mail infrastructure for:

- Real SMTP sending and IMAP synchronization.
- Server-side authentication, secure sessions, and optional MFA.
- Server-side attachment upload, storage, scanning, and access control.
- Server-side search, shared mailboxes, distribution groups, and mail rules.
- Sieve, CalDAV/CardDAV, and end-to-end message encryption where required.

The current client keeps its data-store and authentication boundaries explicit so these services can be integrated without presenting local demo data as real mail.

## فارسی

این پروژه یک **نمونهٔ فرانت‌اند برای سامانهٔ مکاتبات دانشگاهی** با رابط فارسی و راست‌چین است. صندوق ورودی، نگارش و پیش‌نمایش نامه، پیوست فایل، مخاطبان، تقویم، پوشه‌ها، تنظیمات و امنیت را در یک محیط یکپارچه ارائه می‌کند.

داده‌های نمونه و تنظیمات کاربر در مرورگر ذخیره می‌شوند؛ پیوست‌ها نیز در IndexedDB نگهداری می‌شوند. در نسخهٔ فعلی اتصال واقعی SMTP/IMAP و احراز هویت سمت سرور وجود ندارد. این محدودیت در مستندات پروژه شفاف نگه داشته شده تا دامنهٔ پیاده‌سازی با قابلیت‌های عملیاتی اشتباه گرفته نشود.

---

**Project development:** Alireza Ruohi
