import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Check,
  MonitorSmartphone,
  ShieldCheck,
  UserRound,
  KeyRound,
  Mails,
  ShieldAlert,
  Smartphone,
  Laptop,
  Lock,
  Activity,
  X,
  CheckCircle2,
  Ban,
} from "lucide-react";
import type {
  AliasItem,
  AppPasswordItem,
  AppProtocol,
  QuarantineItem,
  SessionItem,
  SpamPolicyItem,
} from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type SecurityTab = "profile" | "security" | "sessions" | "aliases" | "spam";

interface SecurityPageProps {
  initialTab: SecurityTab;
  userName: string;
  userEmail: string;
  userRole?: string;
  onClose: () => void;
  onToast: (message: string) => void;
}

const ALL_PROTOCOLS: AppProtocol[] = ["IMAP", "SMTP", "DAV", "EAS"];

const passwordStrength = (value: string): { score: number; label: string; cls: string } => {
  let score = 0;
  if (value.length >= 8) score += 1;
  if (/[A-Z]/.test(value) && /[a-z]/.test(value)) score += 1;
  if (/\d/.test(value)) score += 1;
  if (/[^A-Za-z0-9]/.test(value)) score += 1;
  if (score <= 1) return { score, label: "ضعیف", cls: "is-weak" };
  if (score === 2) return { score, label: "متوسط", cls: "is-fair" };
  if (score === 3) return { score, label: "خوب", cls: "is-good" };
  return { score, label: "بسیار قوی", cls: "is-strong" };
};

export const SecurityPage: React.FC<SecurityPageProps> = ({
  initialTab,
  userName,
  userEmail,
  userRole,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<SecurityTab>(initialTab);
  const [syncedInitialTab, setSyncedInitialTab] = useState(initialTab);
  if (syncedInitialTab !== initialTab) {
    setSyncedInitialTab(initialTab);
    setTab(initialTab);
  }

  const {
    profile,
    sessions,
    aliases,
    appPasswords,
    spamPolicies,
    quarantine,
    securityEvents,
  } = useSectionData();

  const name = profile.name || userName;
  const email = profile.email || userEmail;
  const initials = name.trim().slice(0, 2) || "مح";

  const setProfile = (patch: Partial<typeof profile>) =>
    sectionStore.update((draft) => ({ ...draft, profile: { ...draft.profile, ...patch } }));
  const setSessions = (updater: (prev: SessionItem[]) => SessionItem[]) =>
    sectionStore.update((draft) => ({ ...draft, sessions: updater(draft.sessions) }));
  const setAliases = (updater: (prev: AliasItem[]) => AliasItem[]) =>
    sectionStore.update((draft) => ({ ...draft, aliases: updater(draft.aliases) }));
  const setAppPasswords = (updater: (prev: AppPasswordItem[]) => AppPasswordItem[]) =>
    sectionStore.update((draft) => ({ ...draft, appPasswords: updater(draft.appPasswords) }));
  const setSpamPolicies = (updater: (prev: SpamPolicyItem[]) => SpamPolicyItem[]) =>
    sectionStore.update((draft) => ({ ...draft, spamPolicies: updater(draft.spamPolicies) }));
  const setQuarantine = (updater: (prev: QuarantineItem[]) => QuarantineItem[]) =>
    sectionStore.update((draft) => ({ ...draft, quarantine: updater(draft.quarantine) }));

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const strength = passwordStrength(newPassword);

  // App password modal
  const [isAppModalOpen, setIsAppModalOpen] = useState(false);
  const [appName, setAppName] = useState("");
  const [appProtocols, setAppProtocols] = useState<AppProtocol[]>(["IMAP", "SMTP"]);

  // Alias form
  const [newAlias, setNewAlias] = useState("");

  // Spam policy form
  const [newPolicyPattern, setNewPolicyPattern] = useState("");
  const [newPolicyType, setNewPolicyType] = useState<SpamPolicyItem["type"]>("allow");
  const [newPolicyNote, setNewPolicyNote] = useState("");

  const toggleProtocol = (proto: AppProtocol) => {
    setAppProtocols((prev) =>
      prev.includes(proto) ? prev.filter((p) => p !== proto) : [...prev, proto],
    );
  };

  const pageMeta: Record<SecurityTab, { title: string; subtitle: string; icon: React.ReactNode }> = {
    profile: {
      title: "پروفایل کاربری",
      subtitle: "مشخصات نمایشی، ایمیل دانشگاهی و سمت سازمانی شما",
      icon: <UserRound size={22} />,
    },
    security: {
      title: "امنیت و احراز هویت دو مرحله‌ای",
      subtitle: "تنظیم 2FA، تغییر رمز عبور، رمزهای اپلیکیشن و بررسی رویدادهای امنیتی",
      icon: <ShieldCheck size={22} />,
    },
    sessions: {
      title: "نشست‌های فعال",
      subtitle: "مشاهده و مدیریت دستگاه‌هایی که هم‌اکنون به حساب شما متصل هستند",
      icon: <MonitorSmartphone size={22} />,
    },
    aliases: {
      title: "نشانی‌های جایگزین (Aliases)",
      subtitle: "مدیریت هویت‌های ارسال فرعی متصل به صندوق اصلی شما",
      icon: <Mails size={22} />,
    },
    spam: {
      title: "ضد هرزنامه و قرنطینه",
      subtitle: "تعیین فهرست مجاز/مسدود فرستندگان و بررسی پیام‌های قرنطینه‌شده",
      icon: <ShieldAlert size={22} />,
    },
  };
  const currentMeta = pageMeta[tab];

  const handlePasswordChange = () => {
    if (!currentPassword || newPassword.length < 8 || newPassword !== confirmPassword) return;
    setCurrentPassword("");
    setNewPassword("");
    setConfirmPassword("");
    onToast("رمز عبور با موفقیت تغییر یافت (نمونهٔ توسعه)");
  };

  const handleCreateAppPassword = () => {
    if (!appName.trim() || appProtocols.length === 0) return;
    const prefix = `mcw-${Math.random().toString(36).slice(2, 6)}`;
    setAppPasswords((prev) => [
      {
        id: `ap${Date.now()}`,
        name: appName.trim(),
        protocols: [...appProtocols],
        prefix,
        createdAt: "امروز",
        lastUsed: "هرگز",
        active: true,
      },
      ...prev,
    ]);
    setAppName("");
    setAppProtocols(["IMAP", "SMTP"]);
    setIsAppModalOpen(false);
    onToast(`رمز اپلیکیشن با پیشوند ${prefix} ساخته شد`);
  };

  return (
    <SectionShell
      tone="security"
      icon={currentMeta.icon}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
      stats={[
        { label: "نشست فعال", value: sessions.length },
        { label: "Alias", value: aliases.length },
        { label: "قرنطینه", value: quarantine.filter((q) => q.status === "held").length },
      ]}
      onClose={onClose}
    >
      {/* ---------- Tab 1: Profile ---------- */}
      {tab === "profile" && (
        <div className="m01-section-card">
          <div className="m01-profile-hero">
            <span className="m01-profile-hero-avatar">{initials}</span>
            <div style={{ minWidth: 0 }}>
              <strong style={{ fontSize: "1rem", fontWeight: 900 }}>{name}</strong>
              <div className="m01-section-mono" dir="ltr">
                {email}
              </div>
              <div className="m01-section-muted">{userRole || profile.role}</div>
            </div>
          </div>

          <div className="m01-section-form-grid">
            <label className="m01-section-field">
              <span>نام نمایش</span>
              <input
                type="text"
                value={name}
                onChange={(event) => setProfile({ name: event.target.value })}
                className="m01-section-input"
              />
            </label>
            <label className="m01-section-field">
              <span>ایمیل</span>
              <input
                type="email"
                dir="ltr"
                value={email}
                onChange={(event) => setProfile({ email: event.target.value })}
                className="m01-section-input"
              />
            </label>
            <label className="m01-section-field m01-section-form-span-2">
              <span>سمت / نقش سازمانی</span>
              <input
                type="text"
                value={profile.role}
                onChange={(event) => setProfile({ role: event.target.value })}
                className="m01-section-input"
              />
            </label>
          </div>

          <div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              onClick={() => onToast("پروفایل ذخیره شد")}
            >
              <Check size={14} />
              <span>ذخیره پروفایل</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Tab 2: Security & 2FA ---------- */}
      {tab === "security" && (
        <>
          <div className="m01-section-grid-2">
            {/* 2FA Card (keeps the single checkbox role="checkbox" in this tab) */}
            <div className="m01-section-card">
              <div className="m01-section-card-head">
                <h3 className="m01-section-card-title">
                  <ShieldCheck size={16} />
                  <span>احراز هویت دو مرحله‌ای (2FA)</span>
                </h3>
                <span className={profile.twoFactor ? "m01-badge-default" : "m01-badge-priority"}>
                  {profile.twoFactor ? "فعال" : "غیرفعال"}
                </span>
              </div>

              <label className="m01-section-toggle-row">
                <input
                  type="checkbox"
                  checked={profile.twoFactor}
                  onChange={(event) => setProfile({ twoFactor: event.target.checked })}
                />
                <span>احراز هویت دو مرحله‌ای (2FA) فعال باشد</span>
              </label>

              <p className="m01-section-muted" style={{ margin: 0 }}>
                {profile.twoFactor
                  ? "2FA فعال است؛ هنگام ورود از دستگاه جدید کد یک‌بارمصرف درخواست می‌شود."
                  : "برای حفاظت بیشتر در برابر دسترسی غیرمجاز، احراز هویت دو مرحله‌ای را فعال کنید."}
              </p>

              {profile.twoFactor && (
                <div className="m01-section-card m01-section-card--accent" role="status">
                  {profile.pendingCode ? (
                    <span className="m01-code-pill" style={{ alignSelf: "flex-start" }}>
                      OTP: {profile.pendingCode}
                    </span>
                  ) : (
                    <span className="m01-section-muted">
                      برای تولید کد تأیید نمونه، دکمهٔ زیر را بزنید.
                    </span>
                  )}
                </div>
              )}

              <div className="m01-folder-row-actions">
                <button
                  type="button"
                  className="m01-section-btn"
                  disabled={!profile.twoFactor}
                  onClick={() => {
                    const code = String(Math.floor(100000 + Math.random() * 900000));
                    setProfile({ pendingCode: code });
                    onToast("کد تأیید یک‌بارمصرف ساخته شد (نمونهٔ توسعه)");
                  }}
                >
                  <ShieldCheck size={14} />
                  <span>ارسال کد تأیید</span>
                </button>
                <button
                  type="button"
                  className="m01-section-btn m01-section-btn--primary"
                  onClick={() => {
                    setProfile({ pendingCode: null });
                    onToast("تنظیمات امنیت ذخیره شد");
                  }}
                >
                  <Check size={14} />
                  <span>ذخیره</span>
                </button>
              </div>
            </div>

            {/* Password Change Card */}
            <div className="m01-section-card">
              <h3 className="m01-section-card-title">
                <Lock size={16} />
                <span>تغییر رمز عبور</span>
              </h3>
              <label className="m01-section-field">
                <span>رمز عبور فعلی</span>
                <input
                  type="password"
                  className="m01-section-input"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                />
              </label>
              <label className="m01-section-field">
                <span>رمز عبور جدید (حداقل ۸ نویسه)</span>
                <input
                  type="password"
                  className="m01-section-input"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                />
                {newPassword && (
                  <>
                    <div className="m01-strength-bar" aria-label={`قدرت رمز: ${strength.label}`}>
                      {[1, 2, 3, 4].map((step) => (
                        <span
                          key={step}
                          className={`m01-strength-seg ${
                            step <= strength.score ? strength.cls : ""
                          }`}
                        />
                      ))}
                    </div>
                    <span className="m01-section-field-hint">قدرت رمز عبور: {strength.label}</span>
                  </>
                )}
              </label>
              <label className="m01-section-field">
                <span>تکرار رمز عبور جدید</span>
                <input
                  type="password"
                  className="m01-section-input"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                />
                {confirmPassword && confirmPassword !== newPassword && (
                  <span className="m01-section-field-error">تکرار رمز عبور مطابقت ندارد.</span>
                )}
              </label>
              <div>
                <button
                  type="button"
                  className="m01-section-btn m01-section-btn--primary"
                  disabled={
                    !currentPassword || newPassword.length < 8 || newPassword !== confirmPassword
                  }
                  onClick={handlePasswordChange}
                >
                  <KeyRound size={14} />
                  <span>به‌روزرسانی رمز عبور</span>
                </button>
              </div>
            </div>
          </div>

          {/* App Passwords */}
          <div className="m01-section-card">
            <div className="m01-section-card-head">
              <div>
                <h3 className="m01-section-card-title">
                  <KeyRound size={16} />
                  <span>رمزهای اپلیکیشن (App Passwords)</span>
                </h3>
                <p className="m01-section-card-desc">
                  برای اتصال کلاینت‌هایی مثل Thunderbird، Outlook یا تقویم گوشی بدون افشای رمز اصلی.
                </p>
              </div>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={() => setIsAppModalOpen(true)}
              >
                <Plus size={14} />
                <span>رمز اپلیکیشن جدید</span>
              </button>
            </div>
            <ul className="m01-folder-row-list">
              {appPasswords.map((ap) => (
                <li key={ap.id} className="m01-folder-row">
                  <span className="m01-folder-row-name">
                    <span>{ap.name}</span>
                    <span className="m01-code-pill">{ap.prefix}-••••</span>
                    {ap.protocols.map((p) => (
                      <span key={p} className="m01-badge-info">
                        {p}
                      </span>
                    ))}
                    <span className="m01-section-muted">آخرین استفاده: {ap.lastUsed}</span>
                  </span>
                  <button
                    type="button"
                    className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                    aria-label="لغو رمز اپلیکیشن"
                    onClick={() => {
                      setAppPasswords((prev) => prev.filter((item) => item.id !== ap.id));
                      onToast("رمز اپلیکیشن لغو شد");
                    }}
                  >
                    <Trash2 size={14} />
                  </button>
                </li>
              ))}
            </ul>
          </div>

          {/* Security Event Log */}
          <div className="m01-section-card m01-section-card--subtle">
            <h3 className="m01-section-card-title">
              <Activity size={16} />
              <span>رویدادهای امنیتی اخیر</span>
            </h3>
            <ul className="m01-folder-row-list">
              {securityEvents.map((ev) => (
                <li key={ev.id} className="m01-folder-row">
                  <span className="m01-folder-row-name">
                    <span className={ev.status === "ok" ? "m01-badge-default" : "m01-badge-danger"}>
                      {ev.status === "ok" ? "موفق" : "هشدار"}
                    </span>
                    <span>{ev.action}</span>
                  </span>
                  <span className="m01-folder-row-actions">
                    <span className="m01-code-pill">{ev.ip}</span>
                    <span className="m01-section-muted">{ev.time}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {/* ---------- Tab 3: Active Sessions ---------- */}
      {tab === "sessions" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <MonitorSmartphone size={16} />
                <span>نشست‌های فعال و دستگاه‌ها</span>
              </h3>
              <p className="m01-section-card-desc">
                دستگاه‌هایی که هم‌اکنون به حساب دانشگاهی شما متصل هستند.
              </p>
            </div>
            {sessions.some((s) => !s.current) && (
              <button
                type="button"
                className="m01-section-btn m01-section-btn--danger m01-section-btn--sm"
                onClick={() => {
                  setSessions((prev) => prev.filter((s) => s.current));
                  onToast("تمام نشست‌های دیگر لغو شدند");
                }}
              >
                لغو همه نشست‌های دیگر
              </button>
            )}
          </div>
          <ul className="m01-folder-row-list">
            {sessions.map((session) => (
              <li key={session.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  {session.deviceType === "mobile" ? (
                    <Smartphone size={17} />
                  ) : (
                    <Laptop size={17} />
                  )}
                  <span style={{ display: "flex", flexDirection: "column", gap: 2 }}>
                    <span>
                      {session.device}{" "}
                      {session.current && (
                        <span className="m01-badge-default">این دستگاه</span>
                      )}
                    </span>
                    <span className="m01-section-muted">
                      {session.browser} • {session.location} • {session.lastActive}
                    </span>
                  </span>
                </span>
                <span className="m01-folder-row-actions">
                  {session.ip && <span className="m01-code-pill">{session.ip}</span>}
                  {!session.current && (
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => {
                        setSessions((prev) => prev.filter((item) => item.id !== session.id));
                        onToast("نشست لغو شد");
                      }}
                    >
                      لغو نشست
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------- Tab 4: Aliases ---------- */}
      {tab === "aliases" && (
        <div className="m01-section-card">
          <div>
            <h3 className="m01-section-card-title">
              <Mails size={16} />
              <span>هویت‌های ارسال و نشانی‌های جایگزین (Aliases)</span>
            </h3>
            <p className="m01-section-card-desc">
              نشانی‌های جانبی که به صندوق اصلی شما هدایت می‌شوند.
            </p>
          </div>
          <ul className="m01-folder-row-list">
            {aliases.map((alias) => (
              <li key={alias.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  <span className="m01-code-pill">{alias.alias}</span>
                  <span className={`m01-badge-default ${alias.verified ? "" : "is-pending"}`}>
                    {alias.verified ? "تأییدشده" : "در انتظار تأیید"}
                  </span>
                  {alias.sendAs && <span className="m01-badge-info">ارسال با این نام</span>}
                </span>
                <span className="m01-folder-row-actions">
                  <button
                    type="button"
                    className={`m01-section-btn m01-section-btn--sm ${alias.active ? "is-on" : ""}`}
                    onClick={() =>
                      setAliases((prev) =>
                        prev.map((item) =>
                          item.id === alias.id ? { ...item, active: !item.active } : item,
                        ),
                      )
                    }
                  >
                    {alias.active ? "فعال" : "غیرفعال"}
                  </button>
                  <button
                    type="button"
                    className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                    aria-label="حذف alias"
                    onClick={() => setAliases((prev) => prev.filter((item) => item.id !== alias.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="m01-folder-create-row">
            <input
              type="email"
              dir="ltr"
              value={newAlias}
              onChange={(event) => setNewAlias(event.target.value)}
              placeholder="alias@ustmb.ac.ir"
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newAlias.includes("@")}
              onClick={() => {
                setAliases((prev) => [
                  ...prev,
                  {
                    id: `a${Date.now()}`,
                    alias: newAlias.trim(),
                    verified: false,
                    target: email,
                    active: false,
                    sendAs: false,
                  },
                ]);
                setNewAlias("");
                onToast("Alias افزوده شد؛ لینک تأیید ارسال می‌شود");
              }}
            >
              <Plus size={14} />
              <span>افزودن Alias</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Tab 5: Spam & Quarantine ---------- */}
      {tab === "spam" && (
        <div className="m01-section-grid-2">
          <div className="m01-section-card">
            <h3 className="m01-section-card-title">
              <ShieldAlert size={16} />
              <span>سیاست‌های مجاز و مسدود (Allow / Block)</span>
            </h3>
            <ul className="m01-folder-row-list">
              {spamPolicies.map((pol) => (
                <li key={pol.id} className="m01-folder-row">
                  <span className="m01-folder-row-name">
                    <span className={pol.type === "allow" ? "m01-badge-default" : "m01-badge-danger"}>
                      {pol.type === "allow" ? "مجاز" : "مسدود"}
                    </span>
                    <span className="m01-code-pill">{pol.pattern}</span>
                    {pol.note && <span className="m01-section-muted">{pol.note}</span>}
                  </span>
                  <button
                    type="button"
                    className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                    aria-label="حذف سیاست"
                    onClick={() => {
                      setSpamPolicies((prev) => prev.filter((item) => item.id !== pol.id));
                      onToast("سیاست حذف شد");
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </li>
              ))}
            </ul>
            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>نوع سیاست</span>
                <select
                  className="m01-section-select"
                  value={newPolicyType}
                  onChange={(e) => setNewPolicyType(e.target.value as SpamPolicyItem["type"])}
                >
                  <option value="allow">مجاز (Allowlist)</option>
                  <option value="block">مسدود (Blocklist)</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>دامنه یا ایمیل</span>
                <input
                  type="text"
                  dir="ltr"
                  className="m01-section-input"
                  placeholder="@example.com"
                  value={newPolicyPattern}
                  onChange={(e) => setNewPolicyPattern(e.target.value)}
                />
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>توضیح (اختیاری)</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={newPolicyNote}
                  onChange={(e) => setNewPolicyNote(e.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newPolicyPattern.trim()}
              onClick={() => {
                setSpamPolicies((prev) => [
                  ...prev,
                  {
                    id: `sp${Date.now()}`,
                    pattern: newPolicyPattern.trim(),
                    type: newPolicyType,
                    note: newPolicyNote.trim(),
                    createdAt: "امروز",
                  },
                ]);
                setNewPolicyPattern("");
                setNewPolicyNote("");
                onToast("سیاست ضد هرزنامه افزوده شد");
              }}
            >
              <Plus size={14} />
              <span>افزودن سیاست</span>
            </button>
          </div>

          <div className="m01-section-card m01-section-card--subtle">
            <h3 className="m01-section-card-title">
              <Ban size={16} />
              <span>صف قرنطینه</span>
            </h3>
            {quarantine.filter((q) => q.status === "held").length === 0 ? (
              <div className="m01-section-empty">
                <span className="m01-section-empty-icon">
                  <CheckCircle2 size={20} />
                </span>
                <strong>صف قرنطینه خالی است</strong>
                <p>همه پیام‌های مشکوک بررسی شده‌اند.</p>
              </div>
            ) : (
              <ul className="m01-folder-row-list">
                {quarantine
                  .filter((q) => q.status === "held")
                  .map((item) => (
                    <li key={item.id} className="m01-folder-row m01-folder-row--column">
                      <div className="m01-section-card-head">
                        <strong style={{ fontSize: "0.82rem" }}>{item.subject}</strong>
                        <span className="m01-badge-danger">امتیاز {item.score}</span>
                      </div>
                      <span className="m01-section-mono" dir="ltr">
                        {item.from}
                      </span>
                      <span className="m01-section-muted">
                        {item.reason} • {item.receivedAt}
                      </span>
                      <div className="m01-folder-row-actions">
                        <button
                          type="button"
                          className="m01-section-btn m01-section-btn--sm"
                          onClick={() => {
                            setQuarantine((prev) =>
                              prev.map((q) =>
                                q.id === item.id ? { ...q, status: "released" } : q,
                              ),
                            );
                            onToast("پیام آزاد و به صندوق ورودی ارسال شد");
                          }}
                        >
                          <Check size={12} />
                          <span>آزادسازی</span>
                        </button>
                        <button
                          type="button"
                          className="m01-section-btn m01-section-btn--danger m01-section-btn--sm"
                          onClick={() => {
                            setQuarantine((prev) =>
                              prev.map((q) =>
                                q.id === item.id ? { ...q, status: "deleted" } : q,
                              ),
                            );
                            onToast("پیام قرنطینه حذف شد");
                          }}
                        >
                          <Trash2 size={12} />
                          <span>حذف</span>
                        </button>
                      </div>
                    </li>
                  ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* ---------- Modal: New App Password ---------- */}
      {isAppModalOpen && (
        <div className="m01-section-modal-backdrop" onClick={() => setIsAppModalOpen(false)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="رمز اپلیکیشن جدید"
          >
            <div className="m01-section-modal-header">
              <h3>
                <KeyRound size={18} />
                <span>ساخت رمز اپلیکیشن</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setIsAppModalOpen(false)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>
            <label className="m01-section-field">
              <span>نام دستگاه یا نرم‌افزار</span>
              <input
                type="text"
                className="m01-section-input"
                placeholder="مثلاً: Outlook لپ‌تاپ"
                value={appName}
                onChange={(e) => setAppName(e.target.value)}
                autoFocus
              />
            </label>
            <div className="m01-section-field">
              <span>پروتکل‌های مجاز</span>
              <div className="m01-section-chips">
                {ALL_PROTOCOLS.map((proto) => {
                  const active = appProtocols.includes(proto);
                  return (
                    <button
                      key={proto}
                      type="button"
                      className={`m01-section-chip ${active ? "is-active" : ""}`}
                      onClick={() => toggleProtocol(proto)}
                    >
                      {proto}
                    </button>
                  );
                })}
              </div>
            </div>
            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setIsAppModalOpen(false)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!appName.trim() || appProtocols.length === 0}
                onClick={handleCreateAppPassword}
              >
                تولید رمز
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
