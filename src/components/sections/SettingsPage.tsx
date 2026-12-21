import React, { useState } from "react";
import { Plus, Trash2, Check, Power, PowerOff } from "lucide-react";
import type { FilterItem, IdentityItem, SignatureItem } from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type SettingsTab = "identities" | "filters" | "signatures" | "vacation";

const TAB_LABELS: { id: SettingsTab; label: string }[] = [
  { id: "identities", label: "حساب‌ها و هویت‌ها" },
  { id: "filters", label: "فیلترهای مکاتبات" },
  { id: "signatures", label: "امضاها" },
  { id: "vacation", label: "پاسخ‌گوی خودکار" },
];

interface SettingsPageProps {
  initialTab: SettingsTab;
  onClose: () => void;
  onToast: (message: string) => void;
}

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialTab,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [syncedInitialTab, setSyncedInitialTab] = useState(initialTab);
  if (syncedInitialTab !== initialTab) {
    setSyncedInitialTab(initialTab);
    setTab(initialTab);
  }
  const { identities, filters, signatures, vacation } = useSectionData();
  const setIdentities = (updater: (prev: IdentityItem[]) => IdentityItem[]) =>
    sectionStore.update((draft) => ({ ...draft, identities: updater(draft.identities) }));
  const setFilters = (updater: (prev: FilterItem[]) => FilterItem[]) =>
    sectionStore.update((draft) => ({ ...draft, filters: updater(draft.filters) }));
  const setSignatures = (updater: (prev: SignatureItem[]) => SignatureItem[]) =>
    sectionStore.update((draft) => ({ ...draft, signatures: updater(draft.signatures) }));
  const setVacation = (patch: Partial<typeof vacation>) =>
    sectionStore.update((draft) => ({ ...draft, vacation: { ...draft.vacation, ...patch } }));
  const vacationOn = vacation.enabled;
  const vacationMessage = vacation.message;
  const vacationStart = vacation.start;
  const vacationEnd = vacation.end;
  const [newIdentityEmail, setNewIdentityEmail] = useState("");
  const [newFilterName, setNewFilterName] = useState("");
  const [newSignatureName, setNewSignatureName] = useState("");

  return (
    <SectionShell title="تنظیمات" subtitle="ترجیحات حساب، هویت‌های ارسال، فیلترها، امضاها و پاسخ‌گوی خودکار" onClose={onClose}>
      <div className="m01-section-tabs" role="tablist">
        {TAB_LABELS.map((entry) => (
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

      {tab === "identities" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">هویت‌های ارسال</h3>
          <ul className="m01-folder-row-list">
            {identities.map((identity) => (
              <li key={identity.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  <span>
                    {identity.name}
                    <span className="m01-section-muted" dir="ltr"> ({identity.email})</span>
                  </span>
                  {identity.isDefault && <span className="m01-badge-default">پیش‌فرض</span>}
                </span>
                <span className="m01-folder-row-actions">
                  {!identity.isDefault && (
                    <button
                      type="button"
                      className="m01-section-btn"
                      onClick={() => {
                        setIdentities((prev) =>
                          prev.map((item) => ({ ...item, isDefault: item.id === identity.id })),
                        );
                        onToast(`هویت «${identity.name}» به پیش‌فرض تغییر کرد`);
                      }}
                    >
                      تنظیم به‌عنوان پیش‌فرض
                    </button>
                  )}
                  {!identity.isDefault && (
                    <button
                      type="button"
                      className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                      aria-label="حذف هویت"
                      onClick={() => {
                        setIdentities((prev) => prev.filter((item) => item.id !== identity.id));
                        onToast("هویت حذف شد");
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="m01-folder-create-row">
            <input
              type="email"
              dir="ltr"
              value={newIdentityEmail}
              onChange={(event) => setNewIdentityEmail(event.target.value)}
              placeholder="identity@example.com"
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newIdentityEmail.includes("@")}
              onClick={() => {
                setIdentities((prev) => [
                  ...prev,
                  { id: `i${Date.now()}`, name: newIdentityEmail.split("@")[0], email: newIdentityEmail, isDefault: false },
                ]);
                setNewIdentityEmail("");
                onToast("هویت جدید افزوده شد");
              }}
            >
              <Plus size={14} />
              <span>افزودن هویت</span>
            </button>
          </div>
        </div>
      )}

      {tab === "filters" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">فیلترهای مکاتبات</h3>
          <ul className="m01-folder-row-list">
            {filters.map((filter) => (
              <li key={filter.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  <span>
                    {filter.name}
                    <span className="m01-section-muted">
                      {" "}— اگر {filter.condition} ⇒ {filter.action}
                    </span>
                  </span>
                </span>
                <span className="m01-folder-row-actions">
                  <button
                    type="button"
                    className={`m01-section-btn ${filter.enabled ? "is-on" : ""}`}
                    onClick={() =>
                      setFilters((prev) =>
                        prev.map((item) => (item.id === filter.id ? { ...item, enabled: !item.enabled } : item)),
                      )
                    }
                  >
                    {filter.enabled ? <Power size={13} /> : <PowerOff size={13} />}
                    <span>{filter.enabled ? "فعال" : "غیرفعال"}</span>
                  </button>
                  <button
                    type="button"
                    className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                    aria-label="حذف فیلتر"
                    onClick={() => setFilters((prev) => prev.filter((item) => item.id !== filter.id))}
                  >
                    <Trash2 size={14} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
          <div className="m01-folder-create-row">
            <input
              type="text"
              value={newFilterName}
              onChange={(event) => setNewFilterName(event.target.value)}
              placeholder="نام فیلتر جدید..."
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newFilterName.trim()}
              onClick={() => {
                setFilters((prev) => [
                  ...prev,
                  { id: `f${Date.now()}`, name: newFilterName.trim(), condition: "شرط را ویرایش کنید", action: "اقدام را انتخاب کنید", enabled: true },
                ]);
                setNewFilterName("");
              }}
            >
              <Plus size={14} />
              <span>ساخت فیلتر</span>
            </button>
          </div>
        </div>
      )}

      {tab === "signatures" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">امضاها</h3>
          <ul className="m01-folder-row-list">
            {signatures.map((signature) => (
              <li key={signature.id} className="m01-folder-row m01-folder-row--column">
                <span className="m01-folder-row-name">
                  {signature.name}
                  {signature.isDefault && <span className="m01-badge-default">پیش‌فرض</span>}
                </span>
                <p className="m01-section-muted">{signature.body}</p>
                <span className="m01-folder-row-actions">
                  {!signature.isDefault && (
                    <>
                      <button
                        type="button"
                        className="m01-section-btn"
                        onClick={() => {
                          setSignatures((prev) =>
                            prev.map((item) => ({ ...item, isDefault: item.id === signature.id })),
                          );
                          onToast("امضای پیش‌فرض تغییر کرد");
                        }}
                      >
                        <Check size={13} />
                        <span>پیش‌فرض کن</span>
                      </button>
                      <button
                        type="button"
                        className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                        aria-label="حذف امضا"
                        onClick={() => setSignatures((prev) => prev.filter((item) => item.id !== signature.id))}
                      >
                        <Trash2 size={14} />
                      </button>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
          <div className="m01-folder-create-row">
            <input
              type="text"
              value={newSignatureName}
              onChange={(event) => setNewSignatureName(event.target.value)}
              placeholder="نام امضای جدید..."
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newSignatureName.trim()}
              onClick={() => {
                setSignatures((prev) => [
                  ...prev,
                  { id: `s${Date.now()}`, name: newSignatureName.trim(), body: "متن امضا...", isDefault: false },
                ]);
                setNewSignatureName("");
              }}
            >
              <Plus size={14} />
              <span>ساخت امضا</span>
            </button>
          </div>
        </div>
      )}

      {tab === "vacation" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">پاسخ‌گوی خودکار (خارج از دفتر)</h3>
          <label className="m01-section-toggle-row">
            <input
              type="checkbox"
              checked={vacationOn}
              onChange={(event) => setVacation({ enabled: event.target.checked })}
            />
            <span>پاسخ‌گوی خودکار فعال باشد</span>
          </label>
          <div className="m01-folder-create-row">
            <label className="m01-section-field">
              <span>از تاریخ</span>
              <input type="date" value={vacationStart} onChange={(event) => setVacation({ start: event.target.value })} className="m01-section-input" />
            </label>
            <label className="m01-section-field">
              <span>تا تاریخ</span>
              <input type="date" value={vacationEnd} onChange={(event) => setVacation({ end: event.target.value })} className="m01-section-input" />
            </label>
          </div>
          <label className="m01-section-field">
            <span>متن پاسخ خودکار</span>
            <textarea
              value={vacationMessage}
              onChange={(event) => setVacation({ message: event.target.value })}
              className="m01-section-textarea"
              rows={4}
            />
          </label>
          <button
            type="button"
            className="m01-section-btn m01-section-btn--primary"
            onClick={() => onToast(vacationOn ? "پاسخ‌گوی خودکار ذخیره و فعال شد" : "تنظیمات پاسخ‌گوی خودکار ذخیره شد")}
          >
            <Check size={14} />
            <span>ذخیره تنظیمات</span>
          </button>
        </div>
      )}
    </SectionShell>
  );
};
