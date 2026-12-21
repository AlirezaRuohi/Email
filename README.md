# سامانه مکاتبات دانشگاهی (Email)

کلاینت ایمیل فارسی/RTL با هویت بصری «تلگراف و نامه کاغذی» برای دانشگاه علوم و فنون مازندران (USTMB).

## وضعیت فعلی

- **رابط کاربری**: کامل و کارا (ورود، صندوق ورودی، نگارش نامه، مخاطبان، تقویم، پوشه‌ها، تنظیمات، امنیت).
- **داده‌ها**: نامه‌ها، پوشه‌های سفارشی و داده‌های بخش‌ها (مخاطبان، تقویم، تنظیمات، امنیت) در `localStorage` مرورگر نگه داشته می‌شوند تا با جابه‌جایی بین صفحات و Refresh از دست نروند. هیچ سرور واقعی IMAP/SMTP متصل نیست.
- **احراز هویت**: آداپتور توسعه (mock) در `src/services/authService.ts`. با `VITE_AUTH_MODE=backend` و `VITE_API_BASE_URL` به سرویس واقعی وصل می‌شود.

## اجرا

```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # tsc -b && vite build
npm run preview    # پیش‌نمایش build
npx eslint src     # بررسی کد
```

## متغیرهای محیطی

فایل `.env.example` را به `.env.local` کپی کنید:

| متغیر | توضیح |
| --- | --- |
| `VITE_AUTH_MODE` | `mock` (پیش‌فرض توسعه) یا `backend` |
| `VITE_API_BASE_URL` | آدرس پایهٔ API؛ endpoint ورود: `POST /auth/login` → `{ token, user }` |
| `MAIL_IMAP_*` / `MAIL_SMTP_*` | فقط برای بک‌اند آینده؛ هرگز در فرانت‌اند قرار نگیرد |

## معماری

```
src/
  App.tsx                     ورود/خروج، تم شب‌وروز، افکت پس‌زمینه
  components/
    auth/                     صفحه ورود تلگرافی + انیمیشن مورس
    inbox/                    ورک‌اسپیس مکاتبات: سایدبار، لیست، خواننده، نگارش
    sections/                 صفحات بخش‌ها: مخاطبان، تقویم، تنظیمات، پوشه‌ها، امنیت
    shared/                   کامپوننت‌های مشترک (جست‌وجو، اعلان، خروج)
  context/sound.ts            Context صدا + شنوندهٔ کلیک سراسری
  hooks/                      useTelegraphAudio (WebAudio)، useViewportLayout
  services/authService.ts     قرارداد ورود + نشست (sessionStorage)
  services/sectionStore.ts    مخزن دادهٔ بخش‌ها (مخاطبان/تقویم/تنظیمات/امنیت) با persist در localStorage
  styles/                     tokens، inbox، sections، login
  utils/                      soundEffects، printLetter، mailSort
  data/                       داده‌های نمونه (mock)
```

### صدا

همهٔ کنترل‌های کلیک‌پذیر صدا دارند: شنوندهٔ سراسری در `src/context/sound.ts` روی کلیک (capture) صدا پخش می‌کند و کنترل‌های `disabled`/`aria-disabled` را نادیده می‌گیرد. صدا با `isMuted` (ذخیره در `localStorage`) خاموش می‌شود.

### بخش‌ها (Sections)

`SectionRouter` بر اساس `{ group, item }` صفحهٔ درست را برمی‌گرداند. صفحات بخش‌ها `initialTab`/`focus` را به‌صورت پراپ می‌گیرند و با تغییر مسیر سایدبار، تب فعال را هم‌گام می‌کنند.

## تست

```bash
npm test               # تست واحد/کامپوننت با Vitest + React Testing Library
npm run test:coverage  # با گزارش پوشش

npm run build && npx vite preview --port 4173 &
node qa/audit.cjs         # نیازمند playwright-core + Chrome نصب‌شده
node qa/persistence.cjs   # ماندگاری داده پس از جابه‌جایی و Refresh
node qa/sidebar.cjs       # جمع شدن سایدبار + رفتار «مخاطبان برگزیده» (انتقال/پنهان)
node qa/history.cjs       # دکمه‌های Back/Forward مرورگر روی بخش‌ها و پوشه‌ها
node qa/attachments.cjs   # پیوست پیش‌نویس پس از Refresh (ذخیره در IndexedDB)
node qa/responsive.cjs    # نبود سرریز افقی در ۱۴۴۰/۱۰۲۴/۷۶۸/۳۹۰ پیکسل
node qa/session-expiry.cjs # بازگشت به صفحهٔ ورود پس از انقضای نشست
node qa/keyboard-nav.cjs  # پیمایش سایدبار با کلیدهای جهت‌دار
```

`qa/audit.cjs` سناریوی کامل مرورگر را اجرا می‌کند (ورود، همهٔ زیرصفحه‌های سایدبار، نگارش، پیوست، پیش‌نمایش، پاسخ‌گویی، تم شب، Refresh) و خروجی را در `qa/out/report.json` می‌نویسد. `qa/persistence.cjs` بررسی می‌کند مخاطب/رویداد/پیش‌نویس ساخته‌شده پس از Refresh باقی بمانند.

### وضعیت‌های ذخیره‌شده در مرورگر

| کلید | محل | چه چیزی |
| --- | --- | --- |
| `ustmb.mail.sections.v1` | localStorage | مخاطبان، گروه‌ها، رویدادها، وظایف، امضاها، فیلترها، هویت‌ها، تعطیلات، پروفایل |
| `ustmb.mail.messages.v1` | localStorage | نامه‌ها و پیش‌نویس‌ها (متادیتای پیوست؛ محتوای فایل جداگانه) |
| `ustmb.mail.customFolders.v1` | localStorage | پوشه‌های سفارشی ساختهٔ کاربر |
| `ustmb.mail.sidebar.v1` | localStorage | حالت جمع‌شدهٔ سایدبار + رفتار «مخاطبان برگزیده» (`move`/`hidden`) |
| `ustmb.mail.theme` | localStorage | تم روشن/شب |
| `ustmb.mail.muted` | localStorage | بی‌صدا کردن افکت‌های صوتی |
| `ustmb.mail.session.v1` | sessionStorage | نشست ورود (TTL ۸ ساعت) |
| `ustmb-mail-attachments` | IndexedDB | محتوای واقعی فایل‌های پیوست (بقا پس از Refresh) |

## محدودیت‌های شناخته‌شده

- ارسال/دریافت واقعی ایمیل، پیوست‌های سرور، فیلترهای Sieve، IMAP/SMTP/CalDAV/CardDAV، 2FA واقعی و صندوق اشتراکی نیازمند بک‌اند هستند؛ جدول کامل در `AUDIT-REPORT.md`.
