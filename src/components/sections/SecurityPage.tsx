import React, { useState } from "react";
import { Plus, Trash2, Check, MonitorSmartphone, ShieldCheck } from "lucide-react";
import type { AliasItem, SessionItem } from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type SecurityTab = "profile" | "security" | "sessions" | "aliases";

interface SecurityPageProps {
  initialTab: SecurityTab;
  userName: string;
  userEmail: string;
  userRole?: string;
  onClose: () => void;
  onToast: (message: string) => void;
}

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
  const { profile, sessions, aliases } = useSectionData();
  const name = profile.name || userName;
  const email = profile.email || userEmail;
  const twoFactor = profile.twoFactor;
  const setProfile = (patch: Partial<typeof profile>) =>
    sectionStore.update((draft) => ({ ...draft, profile: { ...draft.profile, ...patch } }));
  const setName = (value: string) => setProfile({ name: value });
  const setEmail = (value: string) => setProfile({ email: value });
  const setTwoFactor = (value: boolean) => setProfile({ twoFactor: value });
  const setSessions = (updater: (prev: SessionItem[]) => SessionItem[]) =>
    sectionStore.update((draft) => ({ ...draft, sessions: updater(draft.sessions) }));
  const setAliases = (updater: (prev: AliasItem[]) => AliasItem[]) =>
    sectionStore.update((draft) => ({ ...draft, aliases: updater(draft.aliases) }));
  const [newAlias, setNewAlias] = useState("");

  return (
    <SectionShell title="حساب و امنیت" subtitle="پروفایل، احراز هویت دو مرحله‌ای، نشست‌های فعال و Aliases" onClose={onClose}>
      <div className="m01-section-tabs" role="tablist">
        {([
          { id: "profile", label: "پروفایل" },
          { id: "security", label: "امنیت و 2FA" },
          { id: "sessions", label: "نشست‌های فعال" },
          { id: "aliases", label: "Aliases" },
        ] as { id: SecurityTab; label: string }[]).map((entry) => (
          <button
            key={entry.id}
            type="button"
            role="tab"
            aria-selected={tab === entry.id}
            className={`m01-section-tab ${tab === entry.id ? "is-active" : ""}`}
            onClick={() => setTab(entry.id)}
          >
            {entry.label}
          </button>
        ))}
      </div>

      {tab === "profile" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">مشخصات پروفایل</h3>
          <label className="m01-section-field">
            <span>نام نمایش</span>
            <input type="text" value={name} onChange={(event) => setName(event.target.value)} className="m01-section-input" />
          </label>
          <label className="m01-section-field">
            <span>ایمیل</span>
            <input type="email" dir="ltr" value={email} onChange={(event) => setEmail(event.target.value)} className="m01-section-input" />
          </label>
          {userRole && <p className="m01-section-muted">نقش: {userRole}</p>}
          <button
            type="button"
            className="m01-section-btn m01-section-btn--primary"
            onClick={() => onToast("پروفایل ذخیره شد")}
          >
            <Check size={14} />
            <span>ذخیره پروفایل</span>
          </button>
        </div>
      )}

      {tab === "security" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">امنیت و احراز هویت دو مرحله‌ای</h3>
          <label className="m01-section-toggle-row">
            <input type="checkbox" checked={twoFactor} onChange={(event) => setTwoFactor(event.target.checked)} />
            <span>
              <ShieldCheck size={15} />
              احراز هویت دو مرحله‌ای (2FA) فعال باشد
            </span>
          </label>
          <p className="m01-section-muted">
            {twoFactor
              ? "2FA فعال است؛ در ورود بعدی کد تأیید از شما خواسته می‌شود."
              : "برای افزایش امنیت حساب، 2FA را فعال کنید."}
          </p>
          {twoFactor && (
            <p className="m01-section-muted" role="status">
              {profile.pendingCode
                ? `کد تأیید یک‌بارمصرف (نمونهٔ توسعه): ${profile.pendingCode}`
                : "برای دریافت کد تأیید، دکمهٔ «ارسال کد تأیید» را بزنید."}
            </p>
          )}
          <div className="m01-folder-row-actions">
            <button
              type="button"
              className="m01-section-btn"
              disabled={!twoFactor}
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
      )}

      {tab === "sessions" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">نشست‌های فعال و دستگاه‌ها</h3>
          <ul className="m01-folder-row-list">
            {sessions.map((session) => (
              <li key={session.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  <MonitorSmartphone size={15} />
                  <span>
                    {session.device}
                    <span className="m01-section-muted"> — {session.location} • {session.lastActive}</span>
                  </span>
                  {session.current && <span className="m01-badge-default">این دستگاه</span>}
                </span>
                {!session.current && (
                  <button
                    type="button"
                    className="m01-section-btn"
                    onClick={() => {
                      setSessions((prev) => prev.filter((item) => item.id !== session.id));
                      onToast("نشست لغو شد");
                    }}
                  >
                    لغو نشست
                  </button>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}

      {tab === "aliases" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">هویت‌های ارسال (Aliases)</h3>
          <ul className="m01-folder-row-list">
            {aliases.map((alias) => (
              <li key={alias.id} className="m01-folder-row">
                <span className="m01-folder-row-name" dir="ltr">{alias.alias}</span>
                <span className="m01-folder-row-actions">
                  <span className={`m01-badge-default ${alias.verified ? "" : "is-pending"}`}>
                    {alias.verified ? "تأییدشده" : "در انتظار تأیید"}
                  </span>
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
              placeholder="alias@example.com"
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newAlias.includes("@")}
              onClick={() => {
                setAliases((prev) => [...prev, { id: `a${Date.now()}`, alias: newAlias, verified: false }]);
                setNewAlias("");
                onToast("Alias افزوده شد؛ لینک تأیید برای شما ارسال می‌شود");
              }}
            >
              <Plus size={14} />
              <span>افزودن Alias</span>
            </button>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
