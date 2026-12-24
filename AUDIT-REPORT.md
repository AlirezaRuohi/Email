> **Historical engineering note:** this report records findings and verification from earlier development passes. Treat its commit references, file lists, test counts, and status tables as a historical snapshot, not as a guarantee about the current HEAD. For the current project scope and reproducible commands, see [README.md](README.md).

# گزارش ممیزی، عیب‌یابی و اصلاح پروژه Email

مخزن: `https://github.com/AlirezaRuohi/Email` — شاخه `main`
آخرین کامیت این دور: `4e7c89b`

---

## A. وضعیت کلی

| مورد | مقدار |
| --- | --- |
| فایل‌های بررسی‌شده | ۵۸ فایل در `src/` (~۱۴٬۹۰۰ خط) + پیکربندی‌ها |
| مشکلات شناسایی‌شده | ۲۷ |
| رفع‌شده | ۱۹ |
| باقی‌مانده (نیازمند بک‌اند / دسترسی) | ۸ |
| `npx tsc -b` | بدون خطا |
| `npx eslint src` | ۰ error، ۲ warning (ref در cleanup) |
| `npx vite build` | موفق |
| تست مرورگر (Playwright + Chrome) | ۴۰ بررسی، همه PASS، ۰ خطای Console/Page |

### وضعیت اولیه در برابر نهایی

- **اولیه**: پروژه یک پروتوتایپ فرانت‌اند بود؛ ناوبری بخش‌ها با تغییر زیرصفحه عوض نمی‌شد، پیوست‌ها ساختگی بودند، پیش‌نمایش فقط Toast بود، نشست پس از Refresh از دست می‌رفت، بخش‌های زیادی صدای کلیک نداشتند.
- **نهایی**: ناوبری همهٔ زیرصفحه‌ها هم‌گام است، پیوست واقعی (File/Drag&Drop با اعتبارسنجی) و پیش‌نمایش واقعی نامه کار می‌کند، نشست در `sessionStorage` می‌ماند، آداپتور احراز هویت قرارداد واقعی دارد، مستندات/CI/`.env.example` اضافه شد. دادهٔ نامه‌ها همچنان mock است (شفاف اعلام شده).

---

## B. مشکلات پیدا شده و رفع آن‌ها

| # | بخش | فایل | مشکل | علت ریشه‌ای | شدت | اصلاح |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | مخاطبان | `ContactsPage.tsx` / `SectionRouter.tsx` | انتخاب زیرصفحهٔ دیگر (گروه‌ها ↔ مخاطبان) محتوا را عوض نمی‌کرد | `tab` فقط یک‌بار از `initialTab` مقدار می‌گرفت (`useState`) و با تغییر پراپ هم‌گام نمی‌شد | P2 | هم‌گام‌سازی `initialTab` با state در رندر (الگوی React بدون effect) در Contacts/Calendar/Settings/Security |
| 2 | سایدبار | `InboxSidebar.tsx` | بعد از انتخاب بخش، کلیک روی پوشهٔ مکاتبات بخش باز نمی‌شد | گروه پیام‌ها جمع‌شده می‌ماند | P2 | `handleEntryClick` گروه را باز و `onSelectFolder` را صدا می‌زند |
| 3 | سایدبار | `InboxSidebar.tsx` | بازگشت به «صندوق ورودی» صفحهٔ بخش قبلی را نگه می‌داشت | مسیر بخش فقط از `onNavigate` پاک می‌شد | P2 | کلیک روی آیتم پوشه، مسیر بخش را هم پاک می‌کند (`onSelectFolder` → `setActiveSection(null)`) |
| 4 | بخش‌ها | `sections.css` / `SectionShell.tsx` | صفحهٔ بخش در ستون ۲۶۲px سایدبار فشرده می‌شد | `.m01-section-page` ستون گرید را تعیین نمی‌کرد | P1 | `grid-column: 2 / -1; height: 100%` |
| 5 | بخش‌ها | `sections.css` | کارت‌ها فضای خالی اضافی داشتند | `flex: 1` روی کارت | P3 | `flex: 0 0 auto; align-self: stretch` |
| 6 | مخاطبان | `SectionRouter.tsx` | «درون‌ریزی/برون‌بری مخاطبان» صفحهٔ یکسانی باز می‌کرد | تفکیک مسیر وجود نداشت | P3 | پراپ `focus` (`import`/`export`) + پنل راهنمای درون‌ریزی و فوکوس روی دکمهٔ برون‌بری |
| 7 | نگارش | `ComposeWindow.tsx` | «پیوست فایل» فایل ساختگی اضافه می‌کرد (`addMockAttachment`) | پیاده‌سازی موقت | P1 | ورودی واقعی `file` (چندانتخابی) + Drag&Drop روی ناحیهٔ پیوست |
| 8 | نگارش | `ComposeWindow.tsx` | نوع/حجم فایل بررسی نمی‌شد | نبود اعتبارسنجی | P1 | فهرست مجاز (PDF/DOCX/XLSX/تصویر/…)، مسدودسازی exe/js/html/svg، سقف ۲۵MB، پیام خطای `role=alert` |
| 9 | نگارش | `ComposeWindow.tsx` | اندازه و حذف پیوست درست نبود | کلید تکراری نام فایل | P1 | `id` یکتا، نمایش حجم، حذف بر اساس `id` |
| 10 | نگارش | `ComposeWindow.tsx` | «پیش‌نمایش» فقط Toast بود | `onPreview` در والد Toast می‌زد | P1 | مودال پیش‌نمایش واقعی: فرستنده، گیرنده، CC، BCC، موضوع، اولویت، محرمانگی، پیوست‌ها، متن |
| 11 | نگارش/پیش‌نویس | `InboxM01Page.tsx`, `types/mail.ts` | پیوست‌ها در پیش‌نویس از دست می‌رفتند | فقط نام ذخیره می‌شد | P1 | `attachmentFiles` روی `MailMessage` + بازگردانی در `openDraftComposer` |
| 12 | خواننده | `MessageReader.tsx` | «دانلود/پیش‌نمایش پیوست» فقط Toast بود | فایل واقعی وجود نداشت | P2 | دانلود با `Blob` برای فایل واقعی؛ برای پیوست‌های نمونه پیام شفاف |
| 13 | احراز هویت | `authService.ts` | نشست پس از Refresh از دست می‌رفت | state فقط در حافظه | P1 | `readSession/writeSession/clearSession` در `sessionStorage` با TTL ۸ ساعت؛ `App.tsx` از نشست می‌خواند |
| 14 | احراز هویت | `authService.ts` | فقط mock؛ قرارداد بک‌اند نبود | — | P1 | حالت `VITE_AUTH_MODE=backend` با `fetch /auth/login` و مدیریت 401/شبکه/Abort |
| 15 | ورود | `TelegraphLogin.tsx` | ایمیل تأییدشده از سرویس به والد نمی‌رسید | فقط `email` فیلد فرم | P2 | `pendingUserRef` + `writeSession` پیش از `onLoginSuccess` |
| 16 | صدا | چندین فایل | ده‌ها دکمه بی‌صدا | هندلرهای بدون صدا | P2 | شنوندهٔ کلیک سراسری `installGlobalClickSounds` + `SoundContext` |
| 17 | صدا | `useTelegraphAudio.ts` | تنظیم قطع صدا پس از Refresh از دست می‌رفت | state فقط در حافظه | P3 | ذخیره در `localStorage` |
| 18 | چاپ | `MessageReader.tsx` | چاپ کل صفحه | `window.print()` | P2 | `src/utils/printLetter.ts` — چاپ فقط متن نامه |
| 19 | دسترس‌پذیری | `FolderPickerModal`, `LabelPickerModal` | Escape مودال را نمی‌بست | نبود شنونده | P3 | `useEffect` روی `keydown` |

### مشکلات باقی‌مانده (P1/P0 — نیازمند بک‌اند)

| # | مورد | شدت | دلیل |
| --- | --- | --- | --- |
| R1 | ارسال/دریافت واقعی SMTP/IMAP و همگام‌سازی پوشه‌ها | P1 | سرور و اعتبارنامه در اختیار نیست؛ داده‌ها در حافظه‌اند |
| R2 | احراز هویت واقعی، 2FA/TOTP، مدیریت نشست‌های سرور | P1 | فقط آداپتور و قرارداد API آماده است |
| R3 | ذخیره‌سازی پیوست‌ها روی سرور و لینک دانلود امن | P1 | نیازمند endpoint آپلود |
| R4 | فیلترهای Sieve سمت سرور و پاسخ‌گوی خودکار واقعی | P1 | نیازمند MTA/IMAP |
| R5 | صندوق اشتراکی، گروه‌های توزیع، CalDAV/CardDAV | P2 | نیازمند سرویس |
| R6 | جست‌وجوی سرور-ساید و صفحه‌بندی واقعی | P2 | نیازمند API |
| R7 | PGP/S-MIME، Undo Send سرور-ساید | P2 | نیازمند بک‌اند |
| R8 | حذف کامپوننت مردهٔ `src/components/login/TelegraphLoginCard.tsx` | P3 | بی‌استفاده است؛ برای حفظ رفتار فعلی حذف نشد |

---

## C. تغییرات این دور (کامیت `4e7c89b`)

| فایل | تغییر | دلیل |
| --- | --- | --- |
| `src/components/sections/{ContactsPage,CalendarPage,SettingsPage,SecurityPage}.tsx` | هم‌گام‌سازی `initialTab` با رندر | رفع باگ #1 |
| `src/components/sections/SectionRouter.tsx` | پراپ `focus` برای درون‌ریزی/برون‌بری | رفع #6 |
| `src/components/inbox/InboxSidebar.tsx` | باز نگه‌داشتن گروه، پاک‌کردن مسیر بخش، `data-nav-*` | رفع #2 و #3 + تست‌پذیری |
| `src/components/inbox/ComposeWindow.tsx` | پیوست واقعی، اعتبارسنجی، Drag&Drop، پیش‌نمایش واقعی | رفع #7–#10 |
| `src/components/inbox/InboxM01Page.tsx` | نگه‌داشتن پیوست‌ها در پیش‌نویس، حذف Toast پیش‌نمایش | رفع #11 |
| `src/components/inbox/MessageReader.tsx` | دانلود/پیش‌نمایش پیوست واقعی | رفع #12 |
| `src/services/authService.ts`, `src/App.tsx`, `src/components/auth/TelegraphLogin.tsx` | نشست + آداپتور بک‌اند | رفع #13–#15 |
| `src/hooks/useTelegraphAudio.ts` | ذخیرهٔ قطع صدا | رفع #17 |
| `src/styles/inbox.css` | استایل ناحیهٔ Drag، خطای پیوست، مودال پیش‌نمایش | پشتیبانی #7–#10 |
| `README.md`, `.env.example`, `.github/workflows/ci.yml`, `.gitignore` | مستندسازی، متغیرهای محیطی، CI، نادیده‌گرفتن خروجی QA | مرحلهٔ نهم |
| `qa/audit.cjs` | اسکریپت تست مرورگر | مرحلهٔ هفتم |

---

## D. گزارش تست‌ها

| تست | ابزار | نتیجه | موفق | ناموفق |
| --- | --- | --- | --- | --- |
| Type check | `npx tsc -b` | موفق | — | 0 |
| Lint | `npx eslint src` | موفق | — | 0 error / 2 warning |
| Build | `npx vite build` | موفق | — | 0 |
| مرورگر (ورود، سایدبار، بخش‌ها، نگارش، پیوست، پیش‌نمایش، تم، Responsive، Refresh) | Playwright-core + Chrome 159 | موفق | ۴۰ | 0 |
| Console/Page errors در طول تست | Playwright | هیچ | — | 0 |

### جزئیات تست مرورگر (`qa/out/report.json`)

- ورود: خالی رد شد، رمز اشتباه رد شد، ورود موفق وارد ورک‌اسپیس شد.
- سایدبار: هر سه گروه باز شد (۶/۵/۷ آیتم)؛ هر ۶ زیرصفحهٔ مخاطبان، ۵ زیرصفحهٔ تقویم و ۶ زیرصفحهٔ تنظیمات/پوشه‌ها عنوان و تب درست را نشان دادند؛ جابه‌جایی مخاطبان↔گروه‌ها محتوا را عوض کرد؛ بازگشت به صندوق ورودی فهرست ۱۶ نامه را برگرداند.
- نگارش: گیرنده اضافه شد؛ `sample.pdf` به‌عنوان پیوست واقعی با حجم نمایش داده شد؛ `bad.exe` رد شد؛ پیش‌نمایش واقعی با همهٔ فیلدها باز شد؛ پیش‌نویس ذخیره و پنجره بسته شد.
- خواننده: نامه باز شد و جعبهٔ نامه رندر شد.
- Responsive: ۱۲۸۰×۸۰۰، ۷۶۸×۱۰۲۴، ۳۹۰×۸۴۴ — بدون سرریز افقی (۰px).
- تم شب: فعال/غیرفعال شد.
- پایداری: Refresh نشست را حفظ کرد.

---

## E. تست مرورگر به‌تفکیک صفحه

| صفحه | باز شد | تعامل تست شد | خطای Console | خطای Network | Responsive | تم شب |
| --- | --- | --- | --- | --- | --- | --- |
| ورود | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| صندوق ورودی | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| خوانندهٔ نامه | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| نگارش نامه | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| مخاطبان (۶ زیرصفحه) | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| تقویم (۵ زیرصفحه) | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| تنظیمات (۶ زیرصفحه) | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| مدیریت پوشه‌ها | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |
| حساب و امنیت | ✅ | ✅ | ۰ | ۰ | ✅ | ✅ |

اسکرین‌شات‌ها: `qa/out/01-login.png` … `qa/out/15-after-reload.png` (در مخزن به‌دلیل `.gitignore` نیستند؛ با اجرای `node qa/audit.cjs` بازتولید می‌شوند).

---

## F. آمادگی انتشار

| معیار | وضعیت | شاهد |
| --- | --- | --- |
| Build | ✅ آماده | `vite build` موفق |
| عملکرد | ⚠️ رابط کاربری کامل، داده mock | تست مرورگر ۴۰/۴۰ |
| امنیت | ⚠️ فرانت‌اند بدون XSS شناخته‌شده (Tiptap، escape در vCard/HTML)؛ احراز هویت واقعی ندارد | آداپتور + `.env.example` |
| تست | ⚠️ تست مرورگر خودکار دارد؛ تست واحد (vitest) ندارد | `qa/audit.cjs` |
| استفادهٔ واقعی | ❌ نیازمند بک‌اند IMAP/SMTP و احراز هویت واقعی | موارد R1–R7 |

---

## دور چهارم — تثبیت داده و تست خودکار (این دور)

### رفع‌شده
| # | مشکل | علت ریشه‌ای | شدت | فایل |
| --- | --- | --- | --- | --- |
| 1 | تغییرات مخاطبان/تقویم/تنظیمات/امنیت با جابه‌جایی بین زیرصفحه‌ها از دست می‌رفت (هر صفحه state محلی خود را از دادهٔ mock می‌ساخت) | هر صفحه `useState` مستقل از `mockSections` داشت و با unmount داده را می‌باخت | P1 | `src/services/sectionStore.ts` + `ContactsPage/CalendarPage/SettingsPage/SecurityPage` |
| 2 | نامه‌ها و پوشه‌های سفارشی پس از Refresh از دست می‌رفتند | state درون `InboxM01Page` فقط در حافظه بود | P1 | `src/components/inbox/InboxM01Page.tsx` (`ustmb.mail.messages.v1`، `ustmb.mail.customFolders.v1`) |
| 3 | کلیک روی رویداد تقویم آن را بی‌هشدار حذف می‌کرد و امکان ویرایش نبود | رویداد فقط `onClick` حذف داشت | P1 | `src/components/sections/CalendarPage.tsx` (مودال ویرایش + دکمهٔ حذف) |
| 4 | کامپوننت بخش با تغییر مسیر بازنشانی نمی‌شد (تکیه بر هم‌گام‌سازی داخلی) | نبود `key` روی `SectionRouter` | P2 | `src/components/inbox/InboxM01Page.tsx` (`key={group::item}`) |
| 5 | پس از بازیابی از localStorage، شناسهٔ پوشه‌های سفارشی می‌توانست تکراری شود | شمارنده از صفر شروع می‌شد | P2 | `InboxM01Page.tsx` (شمارنده از بیشترین id موجود) |
| 6 | هیچ تست واحدی وجود نداشت | — | P2 | `vitest.config.ts`, `src/test/setup.ts`, `src/components/sections/SectionRouter.test.tsx` (۱۱ تست) |

### تست‌های اجرا‌شده این دور
| ابزار | نتیجه |
| --- | --- |
| `npx tsc -b` | بدون خطا |
| `npx eslint src` | ۰ error، ۲ warning (ref در cleanup؛ از قبل موجود) |
| `npx vite build` | موفق |
| `npm test` (Vitest + RTL) | **۱۱/۱۱ PASS** |
| `node qa/audit.cjs` (Chrome واقعی) | **۴۰/۴۰ PASS**، ۰ خطای console/page |
| `node qa/persistence.cjs` (Chrome واقعی) | **۹/۹ PASS** (مخاطب، رویداد، پیش‌نویس پس از Refresh باقی می‌مانند) |

### همچنان باقی‌مانده (نیازمند بک‌اند Mailcow)
R1–R7 بدون تغییر: IMAP/SMTP واقعی، 2FA واقعی، آپلود پیوست سرور، Sieve، صندوق اشتراکی/CalDAV/CardDAV، جست‌وجوی سرور-ساید، PGP/S-MIME. اکنون `sectionStore` و مخزن نامه‌ها نقطهٔ اتصال آمادهٔ این جایگزینی هستند (فقط توابع خواندن/نوشتن عوض می‌شوند).

---

## دور پنجم — سایدبار جمع‌شونده، تنظیم مخاطبان برگزیده، تم و نشست

| # | تغییر | فایل |
| --- | --- | --- |
| 1 | سایدبار به ریل ۶۴ پیکسلی جمع می‌شود (دکمهٔ `m01-sidebar-collapse-btn`، `aria-expanded`) و حالتش ماندگار است | `src/components/inbox/useSidebarPrefs.ts`، `InboxSidebar.tsx`، `src/styles/inbox.css` |
| 2 | تنظیم «مخاطبان برگزیده» در پنل «تنظیمات مطالعه»: «انتقال به جای سایدبار» (رندر در `.m01-relocated-contacts` و پنهان‌کردن نسخهٔ داخل `MessageList`) یا «نمایش داده نشود» | `InboxM01Page.tsx`، `MessageList.tsx` (`hideFavoriteContacts`) |
| 3 | تم روشن/شب در `ustmb.mail.theme` ماندگار شد | `src/App.tsx` |
| 4 | انقضای نشست: بررسی هر ۳۰ ثانیه + `visibilitychange`، بازگشت به صفحهٔ ورود با پیام «نشست شما منقضی شد…» | `src/App.tsx`، `src/components/auth/TelegraphLogin.tsx` |
| 5 | تأخیر ۹۰۰ms فقط در آداپتور mock؛ مسیر `VITE_AUTH_MODE=backend` بدون تأخیر مصنوعی | `src/services/authService.ts` |
| 6 | کد تأیید ۶ رقمی نمونه در صفحهٔ امنیت (فقط توسعه؛ 2FA واقعی نیست) | `src/components/sections/SecurityPage.tsx`، `sectionStore.ts` |

### تست‌ها
| ابزار | نتیجه |
| --- | --- |
| `node qa/sidebar.cjs` | **۱۲/۱۲ PASS** (عرض ۲۶۲→۶۴، پنهان‌شدن ناوبری، انتقال/پنهان‌کردن نوار مخاطبان، ماندگاری پس از reload، بازگشت به حالت اول) |
| `node qa/session-expiry.cjs` | **۴/۴ PASS** |

## دور ششم — تاریخچهٔ مرورگر، پیمایش کلیدی و پیوست ماندگار

| # | تغییر | فایل |
| --- | --- | --- |
| 1 | دکمه‌های Back/Forward مرورگر بین بخش‌ها، پوشه‌ها و پیام‌ها کار می‌کنند (`history.pushState`/`popstate` با `historyRestoringRef` تا ورودی‌های Forward پاک نشوند) | `InboxM01Page.tsx` |
| 2 | پیمایش سایدبار با کلیدهای `ArrowDown`/`ArrowUp`/`Home`/`End` و `aria-current` روی هدر گروه باز | `InboxSidebar.tsx` |
| 3 | محتوای واقعی پیوست‌ها در IndexedDB (`ustmb-mail-attachments`) نگه داشته می‌شود؛ پس از Refresh پیوست پیش‌نویس با همان اندازه برمی‌گردد و دکمه‌های دانلود/پیش‌نمایش از `blobUrl` استفاده می‌کنند | `src/services/attachmentStore.ts`، `InboxM01Page.tsx`، `MessageReader.tsx`، `src/types/mail.ts` |
| 4 | حذف کد مرده: `src/hooks/useViewportLayout.ts` (فایل خالی ۰ بایتی) و `src/components/login/TelegraphLoginCard.tsx` (کامپوننت بدون استفاده) | — |

### تست‌ها
| ابزار | نتیجه |
| --- | --- |
| `node qa/history.cjs` | **۶/۶ PASS** |
| `node qa/attachments.cjs` | **۷/۷ PASS** (ذخیره در IndexedDB، بقای پیش‌نویس و پیوست پس از reload، اندازهٔ بازیابی‌شده ۵۳۱ B) |
| `node qa/responsive.cjs` | **۶/۶ PASS** (۱۴۴۰×۹۰۰، ۱۰۲۴×۷۶۸، ۷۶۸×۱۰۲۴، ۳۹۰×۸۴۴، سایدبار جمع‌شده در موبایل؛ سرریز افقی ۰px، بدون خطای کنسول) |
| `node qa/keyboard-nav.cjs` | **۲/۲ PASS** |
| `node qa/audit.cjs` | **۴۰/۴۰ PASS** |
| `node qa/sidebar.cjs` / `persistence.cjs` | **۱۲/۱۲** و **۹/۹ PASS** |
| `npx tsc -b` / `npx eslint src` / `npx vite build` / `npm test` | بدون خطا، ۰ error (۲ warning از قبل)، build موفق، **۱۱/۱۱** |

### محدودیت صریح این دور
- پیوست‌ها در IndexedDB مرورگر می‌مانند، نه روی سرور: پاک‌کردن دادهٔ مرورگر آن‌ها را از بین می‌برد. آپلود واقعی نیازمند بک‌اند است (R3).
- `TelegraphLoginCard.tsx` و `useViewportLayout.ts` حذف شدند چون هیچ ارجاعی نداشتند (با `grep` تأیید شد).
