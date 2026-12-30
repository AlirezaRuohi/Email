import React, { useState } from "react";
import {
  Plus,
  Trash2,
  Check,
  Power,
  PowerOff,
  Settings2,
  Filter,
  PenLine,
  Clock3,
  SlidersHorizontal,
  Copy,
  Pencil,
  X,
  Server,
} from "lucide-react";
import {
  CLIENT_SERVER_CONFIGS,
  DEFAULT_PREFERENCES,
  type FilterActionType,
  type FilterField,
  type FilterItem,
  type FilterOperator,
  type GeneralPreferences,
  type IdentityItem,
  type SignatureItem,
} from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type SettingsTab =
  | "identities"
  | "filters"
  | "signatures"
  | "vacation"
  | "preferences";

const FIELD_LABELS: Record<FilterField, string> = {
  from: "فرستنده",
  to: "گیرنده",
  subject: "موضوع",
  size: "حجم نامه",
};

const OP_LABELS: Record<FilterOperator, string> = {
  contains: "حاوی",
  equals: "برابر با",
  startsWith: "شروع با",
};

const ACTION_LABELS: Record<FilterActionType, string> = {
  move: "انتقال به پوشه",
  priority: "تنظیم اولویت",
  label: "افزودن برچسب",
  junk: "انتقال به هرزنامه",
  forward: "ارجاع خودکار به",
  discard: "حذف مستقیم",
};

interface SettingsPageProps {
  initialTab: SettingsTab;
  onClose: () => void;
  onToast: (message: string) => void;
  wordTargetEnabled?: boolean;
  onToggleWordTarget?: () => void;
  sidebarCollapsed?: boolean;
  onToggleSidebarCollapsed?: () => void;
  favoriteContactsMode?: "move" | "hidden";
  onChangeFavoriteContactsMode?: (mode: "move" | "hidden") => void;
}

const emptyIdentity = (): IdentityItem => ({
  id: "",
  name: "",
  email: "",
  isDefault: false,
  replyTo: "",
  organization: "دانشگاه علوم و فنون مازندران",
  signatureId: "",
});

const emptyFilter = (): FilterItem => ({
  id: "",
  name: "",
  condition: "",
  action: "",
  enabled: true,
  match: "all",
  field: "from",
  operator: "contains",
  value: "",
  actionType: "move",
  actionTarget: "Archive",
  stopProcessing: true,
});

const emptySignature = (): SignatureItem => ({
  id: "",
  name: "",
  body: "",
  isDefault: false,
  isHtml: false,
});

export const SettingsPage: React.FC<SettingsPageProps> = ({
  initialTab,
  onClose,
  onToast,
  wordTargetEnabled = true,
  onToggleWordTarget,
  sidebarCollapsed = false,
  onToggleSidebarCollapsed,
  favoriteContactsMode = "move",
  onChangeFavoriteContactsMode,
}) => {
  const [tab, setTab] = useState<SettingsTab>(initialTab);
  const [syncedInitialTab, setSyncedInitialTab] = useState(initialTab);
  if (syncedInitialTab !== initialTab) {
    setSyncedInitialTab(initialTab);
    setTab(initialTab);
  }

  const { identities, filters, signatures, vacation, preferences } = useSectionData();

  const setIdentities = (updater: (prev: IdentityItem[]) => IdentityItem[]) =>
    sectionStore.update((draft) => ({ ...draft, identities: updater(draft.identities) }));
  const setFilters = (updater: (prev: FilterItem[]) => FilterItem[]) =>
    sectionStore.update((draft) => ({ ...draft, filters: updater(draft.filters) }));
  const setSignatures = (updater: (prev: SignatureItem[]) => SignatureItem[]) =>
    sectionStore.update((draft) => ({ ...draft, signatures: updater(draft.signatures) }));
  const setVacation = (patch: Partial<typeof vacation>) =>
    sectionStore.update((draft) => ({ ...draft, vacation: { ...draft.vacation, ...patch } }));
  const setPreferences = (patch: Partial<GeneralPreferences>) =>
    sectionStore.update((draft) => ({
      ...draft,
      preferences: { ...draft.preferences, ...patch },
    }));

  const [editingIdentity, setEditingIdentity] = useState<IdentityItem | null>(null);
  const [editingFilter, setEditingFilter] = useState<FilterItem | null>(null);
  const [editingSignature, setEditingSignature] = useState<SignatureItem | null>(null);
  const [newSignatureName, setNewSignatureName] = useState("");

  const copyText = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value);
    onToast(`${label} کپی شد`);
  };

  const saveIdentity = () => {
    if (!editingIdentity || !editingIdentity.name.trim() || !editingIdentity.email.includes("@")) return;
    if (editingIdentity.id) {
      setIdentities((prev) =>
        prev.map((item) => (item.id === editingIdentity.id ? editingIdentity : item)),
      );
      onToast("هویت ارسال ویرایش شد");
    } else {
      setIdentities((prev) => [...prev, { ...editingIdentity, id: `i${Date.now()}` }]);
      onToast("هویت ارسال جدید افزوده شد");
    }
    setEditingIdentity(null);
  };

  const saveFilter = () => {
    if (!editingFilter || !editingFilter.name.trim() || !(editingFilter.value ?? "").trim()) return;
    const field = editingFilter.field ?? "from";
    const op = editingFilter.operator ?? "contains";
    const actionType = editingFilter.actionType ?? "move";
    const target = (editingFilter.actionTarget ?? "").trim();
    const compiled: FilterItem = {
      ...editingFilter,
      condition: `${FIELD_LABELS[field]} ${OP_LABELS[op]} ${editingFilter.value?.trim()}`,
      action: target ? `${ACTION_LABELS[actionType]}: ${target}` : ACTION_LABELS[actionType],
    };
    if (editingFilter.id) {
      setFilters((prev) => prev.map((item) => (item.id === compiled.id ? compiled : item)));
      onToast("فیلتر ویرایش شد");
    } else {
      setFilters((prev) => [...prev, { ...compiled, id: `f${Date.now()}` }]);
      onToast("فیلتر جدید ساخته شد");
    }
    setEditingFilter(null);
  };

  const saveSignature = () => {
    if (!editingSignature || !editingSignature.name.trim()) return;
    if (editingSignature.id) {
      setSignatures((prev) =>
        prev.map((item) => (item.id === editingSignature.id ? editingSignature : item)),
      );
      onToast("امضا ویرایش شد");
    } else {
      setSignatures((prev) => [...prev, { ...editingSignature, id: `s${Date.now()}` }]);
      onToast("امضا ساخته شد");
    }
    setEditingSignature(null);
  };

  const pageMeta: Record<SettingsTab, { title: string; subtitle: string; icon: React.ReactNode }> = {
    identities: {
      title: "حساب‌ها و هویت‌ها",
      subtitle: "مدیریت هویت‌های ارسال و مشاهدهٔ اطلاعات اتصال IMAP، SMTP و DAV",
      icon: <Settings2 size={22} />,
    },
    filters: {
      title: "فیلترهای مکاتبات",
      subtitle: "ساخت قوانین هوشمند مرتب‌سازی و انتقال خودکار نامه‌های ورودی (Sieve)",
      icon: <Filter size={22} />,
    },
    signatures: {
      title: "امضاها و هویت ارسال",
      subtitle: "مدیریت و پیش‌نمایش امضاهای رسمی و پژوهشی در انتهای نامه‌ها",
      icon: <PenLine size={22} />,
    },
    vacation: {
      title: "پاسخ‌گوی خودکار",
      subtitle: "تنظیم پیام عدم حضور موقت (Out of Office) با پیش‌نمایش خروجی",
      icon: <Clock3 size={22} />,
    },
    preferences: {
      title: "ترجیحات عمومی",
      subtitle: "تنظیم چیدمان صفحه مطالعه، تراکم فهرست نامه‌ها و قالب نگارش",
      icon: <SlidersHorizontal size={22} />,
    },
  };
  const currentMeta = pageMeta[tab];

  return (
    <SectionShell
      tone="settings"
      icon={currentMeta.icon}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
      stats={[
        { label: "هویت", value: identities.length },
        { label: "فیلتر فعال", value: filters.filter((f) => f.enabled).length },
        { label: "امضا", value: signatures.length },
      ]}
      onClose={onClose}
    >
      {/* ---------- Tab 1: Identities & Server Config ---------- */}
      {tab === "identities" && (
        <>
          <div className="m01-section-card">
            <div className="m01-section-card-head">
              <div>
                <h3 className="m01-section-card-title">
                  <Settings2 size={16} />
                  <span>هویت‌های ارسال (Identities)</span>
                </h3>
                <p className="m01-section-card-desc">
                  نام نمایشی، نشانی پاسخ (Reply-To) و امضای پیش‌فرض برای هر نقش یا واحد سازمانی را تعریف کنید.
                </p>
              </div>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={() => setEditingIdentity(emptyIdentity())}
              >
                <Plus size={14} />
                <span>هویت جدید</span>
              </button>
            </div>

            <div className="m01-section-cards-grid">
              {identities.map((identity) => {
                const sig = signatures.find((s) => s.id === identity.signatureId);
                return (
                  <div key={identity.id} className="m01-group-card">
                    <div className="m01-section-card-head">
                      <strong>{identity.name}</strong>
                      {identity.isDefault && (
                        <span className="m01-badge-default">پیش‌فرض</span>
                      )}
                    </div>
                    <span className="m01-code-pill">{identity.email}</span>
                    <div className="m01-section-muted">
                      {identity.organization || "—"}
                      {sig ? ` • امضا: ${sig.name}` : ""}
                    </div>
                    <div className="m01-folder-row-actions">
                      {!identity.isDefault && (
                        <button
                          type="button"
                          className="m01-section-btn m01-section-btn--sm"
                          onClick={() => {
                            setIdentities((prev) =>
                              prev.map((item) => ({
                                ...item,
                                isDefault: item.id === identity.id,
                              })),
                            );
                            onToast(`هویت «${identity.name}» پیش‌فرض شد`);
                          }}
                        >
                          <Check size={12} />
                          <span>پیش‌فرض</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="m01-sec-icon-btn"
                        aria-label="ویرایش هویت"
                        onClick={() => setEditingIdentity({ ...identity })}
                      >
                        <Pencil size={13} />
                      </button>
                      {!identity.isDefault && (
                        <button
                          type="button"
                          className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                          aria-label="حذف هویت"
                          onClick={() => {
                            setIdentities((prev) =>
                              prev.filter((item) => item.id !== identity.id),
                            );
                            onToast("هویت حذف شد");
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="m01-section-card m01-section-card--subtle">
            <div>
              <h3 className="m01-section-card-title">
                <Server size={16} />
                <span>اطلاعات اتصال نرم‌افزارهای ایمیل (IMAP / SMTP / DAV)</span>
              </h3>
              <p className="m01-section-card-desc">
                برای اتصال Thunderbird، Outlook یا گوشی هوشمند از این مشخصات همراه با رمز اپلیکیشن استفاده کنید.
              </p>
            </div>
            <ul className="m01-folder-row-list">
              {CLIENT_SERVER_CONFIGS.map((cfg) => (
                <li key={cfg.id} className="m01-folder-row">
                  <span className="m01-folder-row-name">
                    <strong>{cfg.protocol}</strong>
                    <span className="m01-badge-info">{cfg.security}</span>
                    <span className="m01-section-muted">{cfg.note}</span>
                  </span>
                  <span className="m01-folder-row-actions">
                    <span className="m01-code-pill">
                      {cfg.host}:{cfg.port}
                    </span>
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => copyText(`${cfg.host}:${cfg.port}`, cfg.protocol)}
                    >
                      <Copy size={12} />
                      <span>کپی</span>
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {/* ---------- Tab 2: Filters (Rule Builder) ---------- */}
      {tab === "filters" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <Filter size={16} />
                <span>فیلترهای هوشمند مکاتبات (Sieve Rules)</span>
              </h3>
              <p className="m01-section-card-desc">
                قوانین مرتب‌سازی، اولویت‌دهی و انتقال خودکار نامه‌های ورودی بر اساس شرط‌های ترکیبی.
              </p>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              onClick={() => setEditingFilter(emptyFilter())}
            >
              <Plus size={14} />
              <span>قانون جدید</span>
            </button>
          </div>

          <ul className="m01-folder-row-list">
            {filters.map((filter) => (
              <li key={filter.id} className="m01-folder-row">
                <div style={{ display: "flex", flexDirection: "column", gap: 4, minWidth: 0 }}>
                  <span className="m01-folder-row-name">
                    <span>{filter.name}</span>
                    {filter.stopProcessing && (
                      <span className="m01-section-chip is-static">توقف قوانین بعدی</span>
                    )}
                  </span>
                  <span className="m01-section-muted">
                    اگر <strong>{filter.condition}</strong> ⇒ <strong>{filter.action}</strong>
                  </span>
                </div>
                <span className="m01-folder-row-actions">
                  <button
                    type="button"
                    className={`m01-section-btn m01-section-btn--sm ${filter.enabled ? "is-on" : ""}`}
                    onClick={() =>
                      setFilters((prev) =>
                        prev.map((item) =>
                          item.id === filter.id ? { ...item, enabled: !item.enabled } : item,
                        ),
                      )
                    }
                  >
                    {filter.enabled ? <Power size={12} /> : <PowerOff size={12} />}
                    <span>{filter.enabled ? "فعال" : "غیرفعال"}</span>
                  </button>
                  <button
                    type="button"
                    className="m01-sec-icon-btn"
                    aria-label="ویرایش فیلتر"
                    onClick={() => setEditingFilter({ ...filter })}
                  >
                    <Pencil size={13} />
                  </button>
                  <button
                    type="button"
                    className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                    aria-label="حذف فیلتر"
                    onClick={() => {
                      setFilters((prev) => prev.filter((item) => item.id !== filter.id));
                      onToast("فیلتر حذف شد");
                    }}
                  >
                    <Trash2 size={13} />
                  </button>
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* ---------- Tab 3: Signatures ---------- */}
      {tab === "signatures" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <PenLine size={16} />
                <span>امضاهای مکاتبات</span>
              </h3>
              <p className="m01-section-card-desc">
                امضای رسمی یا پژوهشی خود را برای درج خودکار در انتهای نامه‌های جدید و پاسخ‌ها مدیریت کنید.
              </p>
            </div>
            <button
              type="button"
              className="m01-section-btn"
              onClick={() => setEditingSignature(emptySignature())}
            >
              <Plus size={14} />
              <span>فرم کامل امضا</span>
            </button>
          </div>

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
                  {
                    id: `s${Date.now()}`,
                    name: newSignatureName.trim(),
                    body: "با احترام — دانشگاه علوم و فنون مازندران",
                    isDefault: false,
                  },
                ]);
                setNewSignatureName("");
                onToast("امضای جدید ساخته شد");
              }}
            >
              <Plus size={14} />
              <span>ساخت امضا</span>
            </button>
          </div>

          <div className="m01-section-cards-grid">
            {signatures.map((signature) => (
              <div key={signature.id} className="m01-group-card">
                <div className="m01-section-card-head">
                  <strong>{signature.name}</strong>
                  <span className="m01-folder-row-actions">
                    {signature.isHtml && <span className="m01-badge-info">HTML</span>}
                    {signature.isDefault && (
                      <span className="m01-badge-default">پیش‌فرض</span>
                    )}
                  </span>
                </div>
                <div className="m01-preview-box">{signature.body}</div>
                <div className="m01-folder-row-actions">
                  {!signature.isDefault && (
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => {
                        setSignatures((prev) =>
                          prev.map((item) => ({
                            ...item,
                            isDefault: item.id === signature.id,
                          })),
                        );
                        onToast("امضای پیش‌فرض تغییر کرد");
                      }}
                    >
                      <Check size={12} />
                      <span>پیش‌فرض کن</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="m01-sec-icon-btn"
                    aria-label="ویرایش امضا"
                    onClick={() => setEditingSignature({ ...signature })}
                  >
                    <Pencil size={13} />
                  </button>
                  {!signature.isDefault && (
                    <button
                      type="button"
                      className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                      aria-label="حذف امضا"
                      onClick={() => {
                        setSignatures((prev) =>
                          prev.filter((item) => item.id !== signature.id),
                        );
                        onToast("امضا حذف شد");
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------- Tab 4: Vacation Auto-Reply ---------- */}
      {tab === "vacation" && (
        <div className="m01-section-grid-2">
          <div className="m01-section-card">
            <h3 className="m01-section-card-title">
              <Clock3 size={16} />
              <span>پاسخ‌گوی خودکار (خارج از دفتر)</span>
            </h3>
            <label className="m01-section-toggle-row">
              <input
                type="checkbox"
                checked={vacation.enabled}
                onChange={(event) => setVacation({ enabled: event.target.checked })}
              />
              <span>پاسخ‌گوی خودکار فعال باشد</span>
            </label>
            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>از تاریخ</span>
                <input
                  type="date"
                  value={vacation.start}
                  onChange={(event) => setVacation({ start: event.target.value })}
                  className="m01-section-input"
                />
              </label>
              <label className="m01-section-field">
                <span>تا تاریخ</span>
                <input
                  type="date"
                  value={vacation.end}
                  onChange={(event) => setVacation({ end: event.target.value })}
                  className="m01-section-input"
                />
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>متن پاسخ خودکار</span>
                <textarea
                  value={vacation.message}
                  onChange={(event) => setVacation({ message: event.target.value })}
                  className="m01-section-textarea"
                  rows={5}
                />
              </label>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              onClick={() =>
                onToast(
                  vacation.enabled
                    ? "پاسخ‌گوی خودکار ذخیره و فعال شد"
                    : "تنظیمات پاسخ‌گوی خودکار ذخیره شد",
                )
              }
            >
              <Check size={14} />
              <span>ذخیره تنظیمات</span>
            </button>
          </div>

          <div className="m01-section-card m01-section-card--subtle">
            <div className="m01-section-card-head">
              <h3 className="m01-section-card-title">پیش‌نمایش پاسخ ارسالی</h3>
              <span className={vacation.enabled ? "m01-badge-default" : "m01-badge-priority"}>
                {vacation.enabled ? "فعال" : "خاموش"}
              </span>
            </div>
            <div className="m01-section-muted">
              موضوع: پاسخ خودکار — عدم حضور موقت
              {vacation.start || vacation.end
                ? ` (${vacation.start || "—"} تا ${vacation.end || "—"})`
                : ""}
            </div>
            <div className="m01-preview-box">
              {vacation.message.trim() || "متنی برای پاسخ خودکار وارد نشده است."}
            </div>
          </div>
        </div>
      )}

      {/* ---------- Tab 5: General Preferences ---------- */}
      {tab === "preferences" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <SlidersHorizontal size={16} />
                <span>ترجیحات عمومی محیط کار</span>
              </h3>
              <p className="m01-section-card-desc">
                چیدمان ستون‌ها، تراکم نمایش نامه‌ها، رفتار ویرایشگر و منطقهٔ زمانی سامانه.
              </p>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--sm"
              onClick={() => {
                setPreferences(DEFAULT_PREFERENCES);
                onToast("ترجیحات به حالت پیش‌فرض بازنشانی شد");
              }}
            >
              بازنشانی پیش‌فرض
            </button>
          </div>

          <fieldset className="m01-section-fieldset">
            <legend>نمایش و صندوق ورودی</legend>
            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>چیدمان صفحه مطالعه</span>
                <select
                  className="m01-section-select"
                  value={preferences.layout}
                  onChange={(e) =>
                    setPreferences({
                      layout: e.target.value as GeneralPreferences["layout"],
                    })
                  }
                >
                  <option value="split-vertical">ستونی (کنار هم)</option>
                  <option value="split-horizontal">افقی (زیر هم)</option>
                  <option value="list-only">فقط فهرست نامه‌ها</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>تراکم ردیف‌ها</span>
                <select
                  className="m01-section-select"
                  value={preferences.density}
                  onChange={(e) =>
                    setPreferences({
                      density: e.target.value as GeneralPreferences["density"],
                    })
                  }
                >
                  <option value="comfortable">راحت (فاصله‌دار)</option>
                  <option value="cozy">متعادل</option>
                  <option value="compact">فشرده</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>تعداد نامه در هر صفحه</span>
                <select
                  className="m01-section-select"
                  value={preferences.pageSize}
                  onChange={(e) =>
                    setPreferences({
                      pageSize: Number(e.target.value) as GeneralPreferences["pageSize"],
                    })
                  }
                >
                  <option value={25}>۲۵ نامه</option>
                  <option value={50}>۵۰ نامه</option>
                  <option value={100}>۱۰۰ نامه</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>خطوط پیش‌نمایش در فهرست</span>
                <select
                  className="m01-section-select"
                  value={preferences.previewLines}
                  onChange={(e) =>
                    setPreferences({
                      previewLines: Number(e.target.value) as GeneralPreferences["previewLines"],
                    })
                  }
                >
                  <option value={1}>۱ خط</option>
                  <option value={2}>۲ خط</option>
                  <option value={3}>۳ خط</option>
                </select>
              </label>
            </div>
          </fieldset>

          <fieldset className="m01-section-fieldset">
            <legend>نگارش، حریم خصوصی و زمان‌بندی</legend>
            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>قالب پیش‌فرض نگارش</span>
                <select
                  className="m01-section-select"
                  value={preferences.composeFormat}
                  onChange={(e) =>
                    setPreferences({
                      composeFormat: e.target.value as GeneralPreferences["composeFormat"],
                    })
                  }
                >
                  <option value="html">متن غنی (HTML)</option>
                  <option value="plain">متن ساده (Plain Text)</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>نمایش تصاویر خارجی</span>
                <select
                  className="m01-section-select"
                  value={preferences.showImages}
                  onChange={(e) =>
                    setPreferences({
                      showImages: e.target.value as GeneralPreferences["showImages"],
                    })
                  }
                >
                  <option value="always">همیشه</option>
                  <option value="known">فقط فرستندگان شناخته‌شده</option>
                  <option value="ask">همیشه بپرس</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>تقویم نمایش تاریخ</span>
                <select
                  className="m01-section-select"
                  value={preferences.dateFormat}
                  onChange={(e) =>
                    setPreferences({
                      dateFormat: e.target.value as GeneralPreferences["dateFormat"],
                    })
                  }
                >
                  <option value="jalali">شمسی (هجری خورشیدی)</option>
                  <option value="gregorian">میلادی (ISO)</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>بررسی خودکار صندوق (دقیقه)</span>
                <select
                  className="m01-section-select"
                  value={preferences.refreshIntervalMinutes}
                  onChange={(e) =>
                    setPreferences({
                      refreshIntervalMinutes: Number(
                        e.target.value,
                      ) as GeneralPreferences["refreshIntervalMinutes"],
                    })
                  }
                >
                  <option value={0}>دستی</option>
                  <option value={1}>هر ۱ دقیقه</option>
                  <option value={5}>هر ۵ دقیقه</option>
                  <option value={15}>هر ۱۵ دقیقه</option>
                </select>
              </label>
              <label className="m01-section-toggle-row m01-section-form-span-2">
                <input
                  type="checkbox"
                  checked={preferences.confirmDelete}
                  onChange={(e) => setPreferences({ confirmDelete: e.target.checked })}
                />
                <span>پیش از حذف همیشگی نامه‌ها تأیید گرفته شود</span>
              </label>
            </div>
          </fieldset>

          {(onToggleWordTarget || onToggleSidebarCollapsed || onChangeFavoriteContactsMode) && (
            <fieldset className="m01-section-fieldset">
              <legend>مطالعه و چیدمان سایدبار</legend>
              <div className="m01-section-form-grid">
                {onToggleWordTarget && (
                  <label className="m01-section-toggle-row">
                    <input
                      type="checkbox"
                      checked={wordTargetEnabled}
                      onChange={onToggleWordTarget}
                    />
                    <span>نشانگر هوشمند کلمات هنگام مطالعه نامه</span>
                  </label>
                )}
                {onToggleSidebarCollapsed && (
                  <label className="m01-section-toggle-row">
                    <input
                      type="checkbox"
                      checked={sidebarCollapsed}
                      onChange={onToggleSidebarCollapsed}
                    />
                    <span>جمع شدن سایدبار</span>
                  </label>
                )}
                {onChangeFavoriteContactsMode && (
                  <div className="m01-section-field m01-section-form-span-2">
                    <span>رفتار مخاطبان برگزیده در حالت سایدبار جمع‌شده</span>
                    <div className="m01-section-chips" role="group" aria-label="رفتار مخاطبان برگزیده">
                      <button
                        type="button"
                        className={`m01-section-chip ${favoriteContactsMode === "move" ? "is-active" : ""}`}
                        aria-pressed={favoriteContactsMode === "move"}
                        onClick={() => onChangeFavoriteContactsMode("move")}
                      >
                        انتقال به جای سایدبار
                      </button>
                      <button
                        type="button"
                        className={`m01-section-chip ${favoriteContactsMode === "hidden" ? "is-active" : ""}`}
                        aria-pressed={favoriteContactsMode === "hidden"}
                        onClick={() => onChangeFavoriteContactsMode("hidden")}
                      >
                        نمایش داده نشود
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </fieldset>
          )}

          <div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              onClick={() => onToast("ترجیحات عمومی ذخیره شد")}
            >
              <Check size={14} />
              <span>ذخیره ترجیحات</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Modal: Identity Form ---------- */}
      {editingIdentity && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditingIdentity(null)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="هویت ارسال"
          >
            <div className="m01-section-modal-header">
              <h3>
                <Settings2 size={18} />
                <span>{editingIdentity.id ? "ویرایش هویت" : "هویت ارسال جدید"}</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditingIdentity(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>
            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>نام نمایشی</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingIdentity.name}
                  onChange={(e) =>
                    setEditingIdentity({ ...editingIdentity, name: e.target.value })
                  }
                />
              </label>
              <label className="m01-section-field">
                <span>ایمیل فرستنده</span>
                <input
                  type="email"
                  dir="ltr"
                  className="m01-section-input"
                  value={editingIdentity.email}
                  onChange={(e) =>
                    setEditingIdentity({ ...editingIdentity, email: e.target.value })
                  }
                />
              </label>
              <label className="m01-section-field">
                <span>نشانی پاسخ (Reply-To)</span>
                <input
                  type="email"
                  dir="ltr"
                  className="m01-section-input"
                  value={editingIdentity.replyTo ?? ""}
                  onChange={(e) =>
                    setEditingIdentity({ ...editingIdentity, replyTo: e.target.value })
                  }
                />
              </label>
              <label className="m01-section-field">
                <span>امضای متصل</span>
                <select
                  className="m01-section-select"
                  value={editingIdentity.signatureId ?? ""}
                  onChange={(e) =>
                    setEditingIdentity({ ...editingIdentity, signatureId: e.target.value })
                  }
                >
                  <option value="">بدون امضا</option>
                  {signatures.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                </select>
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>سازمان / واحد</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingIdentity.organization ?? ""}
                  onChange={(e) =>
                    setEditingIdentity({ ...editingIdentity, organization: e.target.value })
                  }
                />
              </label>
            </div>
            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditingIdentity(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!editingIdentity.name.trim() || !editingIdentity.email.includes("@")}
                onClick={saveIdentity}
              >
                ذخیره هویت
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Modal: Filter Rule Builder ---------- */}
      {editingFilter && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditingFilter(null)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="قانون فیلتر"
          >
            <div className="m01-section-modal-header">
              <h3>
                <Filter size={18} />
                <span>{editingFilter.id ? "ویرایش فیلتر" : "ساخت فیلتر جدید"}</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditingFilter(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>
            <div className="m01-section-form-grid">
              <label className="m01-section-field m01-section-form-span-2">
                <span>نام قانون</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingFilter.name}
                  onChange={(e) =>
                    setEditingFilter({ ...editingFilter, name: e.target.value })
                  }
                  placeholder="مثلاً: مرتب‌سازی بخشنامه‌های آموزشی"
                />
              </label>
            </div>

            <fieldset className="m01-section-fieldset">
              <legend>شرط (IF)</legend>
              <div className="m01-section-form-grid">
                <label className="m01-section-field">
                  <span>فیلد</span>
                  <select
                    className="m01-section-select"
                    value={editingFilter.field ?? "from"}
                    onChange={(e) =>
                      setEditingFilter({
                        ...editingFilter,
                        field: e.target.value as FilterField,
                      })
                    }
                  >
                    {Object.entries(FIELD_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="m01-section-field">
                  <span>عملگر</span>
                  <select
                    className="m01-section-select"
                    value={editingFilter.operator ?? "contains"}
                    onChange={(e) =>
                      setEditingFilter({
                        ...editingFilter,
                        operator: e.target.value as FilterOperator,
                      })
                    }
                  >
                    {Object.entries(OP_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="m01-section-field m01-section-form-span-2">
                  <span>مقدار مورد جست‌وجو</span>
                  <input
                    type="text"
                    className="m01-section-input"
                    value={editingFilter.value ?? ""}
                    onChange={(e) =>
                      setEditingFilter({ ...editingFilter, value: e.target.value })
                    }
                    placeholder="مثلاً: ustmb.ac.ir یا فوری"
                  />
                </label>
              </div>
            </fieldset>

            <fieldset className="m01-section-fieldset">
              <legend>اقدام (THEN)</legend>
              <div className="m01-section-form-grid">
                <label className="m01-section-field">
                  <span>نوع اقدام</span>
                  <select
                    className="m01-section-select"
                    value={editingFilter.actionType ?? "move"}
                    onChange={(e) =>
                      setEditingFilter({
                        ...editingFilter,
                        actionType: e.target.value as FilterActionType,
                      })
                    }
                  >
                    {Object.entries(ACTION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="m01-section-field">
                  <span>مقصد / مقدار</span>
                  <input
                    type="text"
                    className="m01-section-input"
                    value={editingFilter.actionTarget ?? ""}
                    onChange={(e) =>
                      setEditingFilter({ ...editingFilter, actionTarget: e.target.value })
                    }
                    placeholder="مثلاً: Archive یا high"
                  />
                </label>
                <label className="m01-section-toggle-row m01-section-form-span-2">
                  <input
                    type="checkbox"
                    checked={Boolean(editingFilter.stopProcessing)}
                    onChange={(e) =>
                      setEditingFilter({
                        ...editingFilter,
                        stopProcessing: e.target.checked,
                      })
                    }
                  />
                  <span>توقف بررسی قوانین بعدی پس از اجرای این فیلتر</span>
                </label>
              </div>
            </fieldset>

            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditingFilter(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!editingFilter.name.trim() || !(editingFilter.value ?? "").trim()}
                onClick={saveFilter}
              >
                ذخیره فیلتر
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Modal: Signature Editor ---------- */}
      {editingSignature && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditingSignature(null)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="ویرایش امضا"
          >
            <div className="m01-section-modal-header">
              <h3>
                <PenLine size={18} />
                <span>{editingSignature.id ? "ویرایش امضا" : "ساخت امضای جدید"}</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditingSignature(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>
            <label className="m01-section-field">
              <span>نام امضا</span>
              <input
                type="text"
                className="m01-section-input"
                value={editingSignature.name}
                onChange={(e) =>
                  setEditingSignature({ ...editingSignature, name: e.target.value })
                }
              />
            </label>
            <label className="m01-section-toggle-row">
              <input
                type="checkbox"
                checked={Boolean(editingSignature.isHtml)}
                onChange={(e) =>
                  setEditingSignature({ ...editingSignature, isHtml: e.target.checked })
                }
              />
              <span>امضا شامل تگ‌های HTML باشد</span>
            </label>
            <label className="m01-section-field">
              <span>متن امضا</span>
              <textarea
                rows={4}
                className="m01-section-textarea"
                value={editingSignature.body}
                onChange={(e) =>
                  setEditingSignature({ ...editingSignature, body: e.target.value })
                }
              />
            </label>
            <div className="m01-preview-box">
              {editingSignature.body || "پیش‌نمایش امضا..."}
            </div>
            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditingSignature(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!editingSignature.name.trim()}
                onClick={saveSignature}
              >
                ذخیره امضا
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
