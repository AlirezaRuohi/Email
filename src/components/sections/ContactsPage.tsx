import React, { useMemo, useRef, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Import,
  Download,
  Users,
  X,
  Star,
  Copy,
  Mail,
  Phone,
  Building2,
  MapPin,
  ContactRound,
  Tags,
  BriefcaseBusiness,
  FileUp,
  Check,
} from "lucide-react";
import {
  ADDRESS_BOOKS,
  type AddressBookId,
  type AddressContact,
  type DistributionList,
} from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type ContactsTab =
  | "contacts"
  | "groups"
  | "distribution"
  | "shared"
  | "import"
  | "export";
export type ContactsFocus = "import" | "export" | null;

interface ContactsPageProps {
  initialTab: ContactsTab;
  focus?: ContactsFocus;
  onClose: () => void;
  onToast: (message: string) => void;
}

const COLOR_PRESETS = ["#3B6EF6", "#0F9F6E", "#D97706", "#8B5CF6", "#E11D48", "#0EA5E9"];

const MODERATION_LABELS: Record<DistributionList["moderation"], string> = {
  open: "آزاد برای همه",
  members: "فقط اعضا",
  moderators: "فقط مدیران",
};

const emptyContact = (): AddressContact => ({
  id: "",
  name: "",
  email: "",
  phone: "",
  role: "",
  org: "دانشگاه علوم و فنون مازندران",
  department: "",
  address: "",
  notes: "",
  addressBookId: "personal",
  starred: false,
  groupIds: [],
});

const emptyList = (): DistributionList => ({
  id: "",
  name: "",
  email: "",
  description: "",
  members: [],
  moderation: "members",
});

const parseVCardText = (text: string): AddressContact[] => {
  const unfolded = text.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.split(/BEGIN:VCARD/i).slice(1);
  const stamp = Date.now();
  const parsed: AddressContact[] = [];
  blocks.forEach((block, index) => {
    const pick = (key: string) => {
      const match = block.match(new RegExp(`^${key}(?:;[^:]*)?:(.*)$`, "im"));
      return match ? match[1].trim() : "";
    };
    const name = pick("FN");
    const email = pick("EMAIL");
    if (!name && !email) return;
    parsed.push({
      id: `c${stamp}-${index}`,
      name: name || email.split("@")[0] || `مخاطب ${index + 1}`,
      email,
      phone: pick("TEL"),
      role: pick("TITLE") || pick("NOTE"),
      org: pick("ORG"),
      addressBookId: "personal",
      groupIds: [],
    });
  });
  return parsed;
};

const toVCardString = (items: AddressContact[]): string =>
  items
    .map((contact) =>
      [
        "BEGIN:VCARD",
        "VERSION:3.0",
        `FN:${contact.name}`,
        contact.email ? `EMAIL:${contact.email}` : "",
        contact.phone ? `TEL:${contact.phone}` : "",
        contact.org ? `ORG:${contact.org}` : "",
        contact.role ? `TITLE:${contact.role}` : "",
        contact.notes ? `NOTE:${contact.notes}` : "",
        "END:VCARD",
      ]
        .filter(Boolean)
        .join("\r\n"),
    )
    .join("\r\n");

export const ContactsPage: React.FC<ContactsPageProps> = ({
  initialTab,
  focus = null,
  onClose,
  onToast,
}) => {
  const derivedInitialTab: ContactsTab =
    focus === "import" ? "import" : focus === "export" ? "export" : initialTab;
  const [tab, setTab] = useState<ContactsTab>(derivedInitialTab);
  const [syncedKey, setSyncedKey] = useState(`${initialTab}::${focus ?? ""}`);
  const currentKey = `${initialTab}::${focus ?? ""}`;
  if (syncedKey !== currentKey) {
    setSyncedKey(currentKey);
    setTab(derivedInitialTab);
  }

  const { contacts, groups, distributionLists } = useSectionData();
  const [query, setQuery] = useState("");
  const [activeBook, setActiveBook] = useState<"all" | AddressBookId>("all");
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const [onlyStarred, setOnlyStarred] = useState(false);

  const [editing, setEditing] = useState<AddressContact | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const [newGroupColor, setNewGroupColor] = useState(COLOR_PRESETS[0]);
  const [editingGroupId, setEditingGroupId] = useState<string | null>(null);
  const [editingGroupName, setEditingGroupName] = useState("");

  const [editingList, setEditingList] = useState<DistributionList | null>(null);
  const [memberInput, setMemberInput] = useState("");

  const [importText, setImportText] = useState("");
  const [importPreview, setImportPreview] = useState<AddressContact[]>([]);
  const [importTargetBook, setImportTargetBook] = useState<AddressBookId>("personal");
  const [importTargetGroup, setImportTargetGroup] = useState<string>("");
  const [isDraggingVCard, setIsDraggingVCard] = useState(false);

  const [exportScope, setExportScope] = useState<"all" | "personal" | "group">("all");
  const [exportGroupId, setExportGroupId] = useState<string>(groups[0]?.id ?? "");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const setContacts = (updater: (prev: AddressContact[]) => AddressContact[]) =>
    sectionStore.update((draft) => ({ ...draft, contacts: updater(draft.contacts) }));
  const setGroups = (updater: (prev: typeof groups) => typeof groups) =>
    sectionStore.update((draft) => ({ ...draft, groups: updater(draft.groups) }));
  const setDistributionLists = (
    updater: (prev: DistributionList[]) => DistributionList[],
  ) =>
    sectionStore.update((draft) => ({
      ...draft,
      distributionLists: updater(draft.distributionLists),
    }));

  const copyText = (value: string, label: string) => {
    void navigator.clipboard?.writeText(value);
    onToast(`${label} کپی شد`);
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return contacts.filter((contact) => {
      if (activeBook !== "all" && (contact.addressBookId ?? "personal") !== activeBook) {
        return false;
      }
      if (onlyStarred && !contact.starred) return false;
      if (activeGroup !== "all" && !contact.groupIds.includes(activeGroup)) return false;
      if (!q) return true;
      return [contact.name, contact.email, contact.phone, contact.role, contact.org ?? ""]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [contacts, activeBook, onlyStarred, activeGroup, query]);

  const sharedContacts = useMemo(
    () => contacts.filter((contact) => contact.addressBookId === "shared"),
    [contacts],
  );

  const exportCandidates = useMemo(() => {
    if (exportScope === "personal") {
      return contacts.filter((c) => (c.addressBookId ?? "personal") === "personal");
    }
    if (exportScope === "group" && exportGroupId) {
      return contacts.filter((c) => c.groupIds.includes(exportGroupId));
    }
    return contacts;
  }, [contacts, exportScope, exportGroupId]);

  const groupById = (id: string) => groups.find((group) => group.id === id);

  const downloadVCard = (items: AddressContact[], filename = "contacts.vcf") => {
    if (items.length === 0) {
      onToast("مخاطبی برای برون‌بری انتخاب نشده است");
      return;
    }
    const url = URL.createObjectURL(
      new Blob([toVCardString(items)], { type: "text/vcard;charset=utf-8" }),
    );
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = filename;
    anchor.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    onToast(`${items.length.toLocaleString("fa-IR")} مخاطب برون‌بری شد`);
  };

  const handleVCardFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      setImportText(text);
      const parsed = parseVCardText(text);
      setImportPreview(parsed);
      if (parsed.length === 0) onToast("پرونده vCard معتبری یافت نشد");
    };
    reader.readAsText(file);
  };

  const confirmImport = () => {
    const source = importPreview.length ? importPreview : parseVCardText(importText);
    if (source.length === 0) {
      onToast("ابتدا دادهٔ vCard معتبر وارد کنید");
      return;
    }
    const prepared = source.map((c) => ({
      ...c,
      addressBookId: importTargetBook,
      groupIds: importTargetGroup ? [importTargetGroup] : [],
    }));
    setContacts((prev) => [...prev, ...prepared]);
    setImportText("");
    setImportPreview([]);
    setTab("contacts");
    onToast(`${prepared.length.toLocaleString("fa-IR")} مخاطب درون‌ریزی شد`);
  };

  const saveContact = () => {
    if (!editing) return;
    if (!editing.name.trim() || !editing.email.includes("@")) return;
    if (editing.id) {
      setContacts((prev) => prev.map((item) => (item.id === editing.id ? editing : item)));
      onToast("مخاطب ویرایش شد");
    } else {
      setContacts((prev) => [...prev, { ...editing, id: `c${Date.now()}` }]);
      onToast("مخاطب جدید افزوده شد");
    }
    setEditing(null);
  };

  const saveDistributionList = () => {
    if (!editingList) return;
    if (!editingList.name.trim() || !editingList.email.includes("@")) return;
    if (editingList.id) {
      setDistributionLists((prev) =>
        prev.map((item) => (item.id === editingList.id ? editingList : item)),
      );
      onToast("فهرست توزیع به‌روزرسانی شد");
    } else {
      setDistributionLists((prev) => [
        ...prev,
        { ...editingList, id: `dl${Date.now()}` },
      ]);
      onToast("فهرست توزیع جدید ساخته شد");
    }
    setEditingList(null);
    setMemberInput("");
  };

  const addMemberToList = (email: string) => {
    const clean = email.trim();
    if (!editingList || !clean.includes("@")) return;
    if (editingList.members.includes(clean)) return;
    setEditingList({ ...editingList, members: [...editingList.members, clean] });
    setMemberInput("");
  };

  const pageMeta: Record<ContactsTab, { title: string; subtitle: string; icon: React.ReactNode }> = {
    contacts: {
      title: "همه مخاطبان",
      subtitle: "مدیریت مخاطبان شخصی و سازمانی، جست‌وجو، نشان‌گذاری و ویرایش اطلاعات تماس",
      icon: <ContactRound size={22} />,
    },
    groups: {
      title: "گروه‌های مخاطبان",
      subtitle: "دسته‌بندی مخاطبان با رنگ‌بندی و مشاهدهٔ سریع اعضای هر گروه",
      icon: <Users size={22} />,
    },
    distribution: {
      title: "فهرست‌های توزیع",
      subtitle: "ارسال هم‌زمان بخشنامه‌ها و مکاتبات به یک نشانی گروهی واحد با کنترل دسترسی",
      icon: <Tags size={22} />,
    },
    shared: {
      title: "مخاطبان مشترک",
      subtitle: "دفترچه واحدها و دفاتر دانشگاه و مسیرهای همگام‌سازی CardDAV",
      icon: <BriefcaseBusiness size={22} />,
    },
    import: {
      title: "درون‌ریزی مخاطبان",
      subtitle: "افزودن مخاطبان از پروندهٔ vCard (.vcf) با پیش‌نمایش قبل از ثبت نهایی",
      icon: <Import size={22} />,
    },
    export: {
      title: "برون‌بری مخاطبان",
      subtitle: "دریافت خروجی استاندارد vCard 3.0 سازگار با موبایل، Thunderbird و Outlook",
      icon: <Download size={22} />,
    },
  };
  const currentMeta = pageMeta[tab];

  return (
    <SectionShell
      tone="contacts"
      icon={currentMeta.icon}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
      stats={[
        { label: "مخاطب", value: contacts.length },
        { label: "گروه", value: groups.length },
        { label: "فهرست", value: distributionLists.length },
      ]}
      onClose={onClose}
      actions={
        tab === "contacts" ? (
          <button
            type="button"
            className="m01-section-btn m01-section-btn--primary"
            onClick={() => setEditing(emptyContact())}
          >
            <Plus size={14} />
            <span>مخاطب جدید</span>
          </button>
        ) : undefined
      }
    >
      {/* ---------- Tab 1: All Contacts ---------- */}
      {tab === "contacts" && (
        <>
          <div className="m01-section-toolbar">
            <div className="m01-section-toolbar-row">
              <div className="m01-section-search">
                <Search size={15} />
                <input
                  type="text"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="جست‌وجوی نام، ایمیل، تلفن یا واحد سازمانی..."
                  className="m01-section-input"
                />
                {query && (
                  <button
                    type="button"
                    className="m01-sec-icon-btn"
                    aria-label="پاک کردن جست‌وجو"
                    onClick={() => setQuery("")}
                  >
                    <X size={13} />
                  </button>
                )}
              </div>
              <button
                type="button"
                className={`m01-section-chip ${onlyStarred ? "is-active" : ""}`}
                onClick={() => setOnlyStarred((v) => !v)}
              >
                <Star size={12} fill={onlyStarred ? "currentColor" : "none"} />
                <span>فقط نشان‌شده‌ها</span>
              </button>
              <select
                className="m01-section-select"
                style={{ width: "auto", minWidth: 160 }}
                aria-label="انتخاب دفترچه"
                value={activeBook}
                onChange={(event) => setActiveBook(event.target.value as "all" | AddressBookId)}
              >
                <option value="all">همه دفترچه‌ها</option>
                {ADDRESS_BOOKS.map((book) => (
                  <option key={book.id} value={book.id}>
                    {book.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="m01-section-chips">
              <button
                type="button"
                className={`m01-section-chip ${activeGroup === "all" ? "is-active" : ""}`}
                onClick={() => setActiveGroup("all")}
              >
                همه گروه‌ها
              </button>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={`m01-section-chip ${activeGroup === group.id ? "is-active" : ""}`}
                  onClick={() => setActiveGroup(group.id)}
                >
                  <span
                    className="m01-group-swatch-bar"
                    style={{ backgroundColor: group.color ?? "#3B6EF6", width: 9, height: 9, borderRadius: "50%" }}
                  />
                  {group.name}
                </button>
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="m01-section-empty">
              <span className="m01-section-empty-icon">
                <ContactRound size={20} />
              </span>
              <strong>مخاطبی با این فیلتر یافت نشد</strong>
              <p>عبارت جست‌وجو یا فیلتر گروه را تغییر دهید، یا یک مخاطب جدید ثبت کنید.</p>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={() => setEditing(emptyContact())}
              >
                <Plus size={14} />
                <span>افزودن مخاطب</span>
              </button>
            </div>
          ) : (
            <ul className="m01-contact-grid">
              {filtered.map((contact) => {
                const firstGroupColor =
                  groupById(contact.groupIds[0] ?? "")?.color ?? "#2563EB";
                return (
                  <li key={contact.id} className="m01-contact-card">
                    <div className="m01-contact-card-top">
                      <span
                        className="m01-sec-contact-avatar"
                        style={{ backgroundColor: firstGroupColor }}
                      >
                        {contact.name.trim().charAt(0) || "؟"}
                      </span>
                      <div className="m01-contact-info">
                        <strong>{contact.name}</strong>
                        <span className="m01-section-muted">
                          {contact.role || contact.department || "مخاطب"}
                        </span>
                      </div>
                      <button
                        type="button"
                        className={`m01-sec-icon-btn m01-sec-icon-btn--star ${
                          contact.starred ? "is-starred" : ""
                        }`}
                        aria-label={contact.starred ? "برداشتن ستاره" : "نشان کردن مخاطب"}
                        onClick={() =>
                          setContacts((prev) =>
                            prev.map((item) =>
                              item.id === contact.id
                                ? { ...item, starred: !item.starred }
                                : item,
                            ),
                          )
                        }
                      >
                        <Star size={14} fill={contact.starred ? "currentColor" : "none"} />
                      </button>
                    </div>

                    <div className="m01-contact-meta-list">
                      {contact.email && (
                        <span className="m01-contact-meta-row">
                          <Mail size={12} />
                          <span dir="ltr" className="m01-section-mono">
                            {contact.email}
                          </span>
                        </span>
                      )}
                      {contact.phone && (
                        <span className="m01-contact-meta-row">
                          <Phone size={12} />
                          <span dir="ltr" className="m01-section-mono">
                            {contact.phone}
                          </span>
                        </span>
                      )}
                      {contact.org && (
                        <span className="m01-contact-meta-row">
                          <Building2 size={12} />
                          <span>{contact.org}</span>
                        </span>
                      )}
                    </div>

                    <div className="m01-contact-card-footer">
                      <span className="m01-section-chips">
                        {contact.groupIds.map((gid) => {
                          const grp = groupById(gid);
                          return (
                            <span key={gid} className="m01-section-chip is-static">
                              {grp?.name ?? gid}
                            </span>
                          );
                        })}
                        {contact.addressBookId === "shared" && (
                          <span className="m01-badge-info">مشترک</span>
                        )}
                      </span>
                      <span className="m01-folder-row-actions">
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          aria-label="کپی ایمیل"
                          onClick={() => copyText(contact.email, "ایمیل مخاطب")}
                        >
                          <Copy size={13} />
                        </button>
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          aria-label="ویرایش مخاطب"
                          onClick={() => setEditing({ ...contact, groupIds: [...contact.groupIds] })}
                        >
                          <Pencil size={13} />
                        </button>
                        <button
                          type="button"
                          className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                          aria-label="حذف مخاطب"
                          onClick={() => {
                            setContacts((prev) =>
                              prev.filter((item) => item.id !== contact.id),
                            );
                            onToast("مخاطب حذف شد");
                          }}
                        >
                          <Trash2 size={13} />
                        </button>
                      </span>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </>
      )}

      {/* ---------- Tab 2: Groups ---------- */}
      {tab === "groups" && (
        <div className="m01-section-grid-2">
          <div className="m01-section-card">
            <h3 className="m01-section-card-title">
              <Users size={16} />
              <span>گروه‌ها</span>
            </h3>
            <ul className="m01-folder-row-list">
              {groups.map((group) => {
                const count = contacts.filter((c) => c.groupIds.includes(group.id)).length;
                return (
                  <li key={group.id} className="m01-folder-row">
                    {editingGroupId === group.id ? (
                      <>
                        <input
                          type="text"
                          value={editingGroupName}
                          onChange={(e) => setEditingGroupName(e.target.value)}
                          className="m01-section-input"
                          autoFocus
                        />
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          aria-label="ذخیره نام گروه"
                          onClick={() => {
                            if (editingGroupName.trim()) {
                              setGroups((prev) =>
                                prev.map((item) =>
                                  item.id === group.id
                                    ? { ...item, name: editingGroupName.trim() }
                                    : item,
                                ),
                              );
                              onToast("نام گروه به‌روزرسانی شد");
                            }
                            setEditingGroupId(null);
                          }}
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          aria-label="انصراف"
                          onClick={() => setEditingGroupId(null)}
                        >
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="m01-folder-row-name">
                          <span
                            className="m01-group-swatch-bar"
                            style={{ backgroundColor: group.color ?? "#3B6EF6" }}
                          />
                          <span>{group.name}</span>
                          <span className="m01-section-chip is-static">
                            {count.toLocaleString("fa-IR")} مخاطب
                          </span>
                        </span>
                        <span className="m01-folder-row-actions">
                          <button
                            type="button"
                            className="m01-section-btn m01-section-btn--sm"
                            onClick={() => {
                              setActiveGroup(group.id);
                              setTab("contacts");
                            }}
                          >
                            مشاهده اعضا
                          </button>
                          <button
                            type="button"
                            className="m01-sec-icon-btn"
                            aria-label="ویرایش گروه"
                            onClick={() => {
                              setEditingGroupId(group.id);
                              setEditingGroupName(group.name);
                            }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                            aria-label="حذف گروه"
                            onClick={() => {
                              setGroups((prev) => prev.filter((item) => item.id !== group.id));
                              setContacts((prev) =>
                                prev.map((contact) => ({
                                  ...contact,
                                  groupIds: contact.groupIds.filter((id) => id !== group.id),
                                })),
                              );
                              onToast("گروه حذف شد");
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        </span>
                      </>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="m01-section-card m01-section-card--subtle">
            <h3 className="m01-section-card-title">
              <Plus size={16} />
              <span>ساخت گروه جدید</span>
            </h3>
            <label className="m01-section-field">
              <span>نام گروه</span>
              <input
                type="text"
                value={newGroupName}
                onChange={(event) => setNewGroupName(event.target.value)}
                placeholder="مثلاً: شورای پژوهشی، فارغ‌التحصیلان..."
                className="m01-section-input"
              />
            </label>
            <div className="m01-section-field">
              <span>رنگ برچسب گروه</span>
              <div className="m01-color-swatches">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`m01-color-swatch ${newGroupColor === color ? "is-selected" : ""}`}
                    style={{ backgroundColor: color }}
                    aria-label={`رنگ ${color}`}
                    onClick={() => setNewGroupColor(color)}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newGroupName.trim()}
              onClick={() => {
                setGroups((prev) => [
                  ...prev,
                  { id: `g${Date.now()}`, name: newGroupName.trim(), color: newGroupColor },
                ]);
                setNewGroupName("");
                onToast("گروه جدید ساخته شد");
              }}
            >
              <Plus size={14} />
              <span>ساخت گروه</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Tab 3: Distribution Lists ---------- */}
      {tab === "distribution" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <Tags size={16} />
                <span>فهرست‌های توزیع ایمیل</span>
              </h3>
              <p className="m01-section-card-desc">
                ارسال هم‌زمان بخشنامه‌ها و مکاتبات به یک نشانی گروهی واحد با کنترل دسترسی فرستنده.
              </p>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              onClick={() => setEditingList(emptyList())}
            >
              <Plus size={14} />
              <span>فهرست توزیع جدید</span>
            </button>
          </div>

          <div className="m01-section-cards-grid">
            {distributionLists.map((list) => (
              <div key={list.id} className="m01-group-card">
                <div className="m01-section-card-head">
                  <strong>{list.name}</strong>
                  <span className="m01-badge-info">{MODERATION_LABELS[list.moderation]}</span>
                </div>
                <span className="m01-code-pill">{list.email}</span>
                <p className="m01-section-muted" style={{ margin: 0 }}>
                  {list.description || "بدون توضیح"}
                </p>
                <div className="m01-section-chips">
                  {list.members.slice(0, 4).map((member) => (
                    <span key={member} className="m01-section-chip is-static" dir="ltr">
                      {member}
                    </span>
                  ))}
                  {list.members.length > 4 && (
                    <span className="m01-section-chip is-static">
                      +{(list.members.length - 4).toLocaleString("fa-IR")} نفر دیگر
                    </span>
                  )}
                </div>
                <div className="m01-contact-card-footer">
                  <span className="m01-section-muted">
                    {list.members.length.toLocaleString("fa-IR")} عضو
                  </span>
                  <span className="m01-folder-row-actions">
                    <button
                      type="button"
                      className="m01-sec-icon-btn"
                      aria-label="کپی نشانی فهرست"
                      onClick={() => copyText(list.email, "نشانی فهرست")}
                    >
                      <Copy size={13} />
                    </button>
                    <button
                      type="button"
                      className="m01-sec-icon-btn"
                      aria-label="ویرایش فهرست"
                      onClick={() =>
                        setEditingList({ ...list, members: [...list.members] })
                      }
                    >
                      <Pencil size={13} />
                    </button>
                    <button
                      type="button"
                      className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                      aria-label="حذف فهرست"
                      onClick={() => {
                        setDistributionLists((prev) =>
                          prev.filter((item) => item.id !== list.id),
                        );
                        onToast("فهرست توزیع حذف شد");
                      }}
                    >
                      <Trash2 size={13} />
                    </button>
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ---------- Tab 4: Shared Address Books ---------- */}
      {tab === "shared" && (
        <>
          <div className="m01-section-card m01-section-card--accent">
            <h3 className="m01-section-card-title">
              <BriefcaseBusiness size={16} />
              <span>مسیرهای همگام‌سازی CardDAV</span>
            </h3>
            <ul className="m01-folder-row-list">
              {ADDRESS_BOOKS.map((book) => (
                <li key={book.id} className="m01-folder-row">
                  <span className="m01-folder-row-name">
                    <span>{book.name}</span>
                    {book.readonly && <span className="m01-badge-priority">فقط خواندنی</span>}
                    <span className="m01-section-muted">{book.description}</span>
                  </span>
                  <span className="m01-folder-row-actions">
                    <span className="m01-code-pill">{book.cardDavPath}</span>
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => copyText(book.cardDavPath, "نشانی CardDAV")}
                    >
                      <Copy size={12} />
                      <span>کپی</span>
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="m01-section-card">
            <h3 className="m01-section-card-title">دفاتر و واحدهای سازمانی</h3>
            <ul className="m01-contact-grid">
              {sharedContacts.map((contact) => (
                <li key={contact.id} className="m01-contact-card">
                  <div className="m01-contact-card-top">
                    <span className="m01-sec-contact-avatar">
                      {contact.name.trim().charAt(0)}
                    </span>
                    <div className="m01-contact-info">
                      <strong>{contact.name}</strong>
                      <span className="m01-section-muted">{contact.role}</span>
                    </div>
                  </div>
                  <div className="m01-contact-meta-list">
                    <span className="m01-contact-meta-row">
                      <Mail size={12} />
                      <span dir="ltr" className="m01-section-mono">{contact.email}</span>
                    </span>
                    <span className="m01-contact-meta-row">
                      <Phone size={12} />
                      <span dir="ltr" className="m01-section-mono">{contact.phone}</span>
                    </span>
                  </div>
                  <div className="m01-contact-card-footer">
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => {
                        setContacts((prev) => [
                          ...prev,
                          {
                            ...contact,
                            id: `c${Date.now()}`,
                            addressBookId: "personal",
                          },
                        ]);
                        onToast("رونوشت در مخاطبان شخصی ذخیره شد");
                      }}
                    >
                      <Plus size={12} />
                      <span>افزودن به شخصی</span>
                    </button>
                    <button
                      type="button"
                      className="m01-sec-icon-btn"
                      aria-label="کپی ایمیل"
                      onClick={() => copyText(contact.email, "ایمیل")}
                    >
                      <Copy size={13} />
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </>
      )}

      {/* ---------- Tab 5: Import ---------- */}
      {tab === "import" && (
        <div className="m01-section-card">
          <div>
            <h3 className="m01-section-card-title">
              <Import size={16} />
              <span>درون‌ریزی مخاطبان از پرونده vCard</span>
            </h3>
            <p className="m01-section-card-desc">
              فایل `.vcf` را رها کنید یا متن vCard را بچسبانید؛ پیش از ثبت نهایی، فهرست مخاطبان شناسایی‌شده را بررسی می‌کنید.
            </p>
          </div>

          <div
            className={`m01-section-dropzone ${isDraggingVCard ? "is-dragging" : ""}`}
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault();
              setIsDraggingVCard(true);
            }}
            onDragLeave={() => setIsDraggingVCard(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDraggingVCard(false);
              const file = e.dataTransfer.files?.[0];
              if (file) handleVCardFile(file);
            }}
          >
            <span className="m01-section-empty-icon">
              <FileUp size={20} />
            </span>
            <strong>فایل `.vcf` یا `.vcard` را اینجا رها کنید</strong>
            <p className="m01-section-muted" style={{ margin: 0 }}>
              یا برای انتخاب فایل از رایانه کلیک کنید
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".vcf,.vcard,text/vcard"
              hidden
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) handleVCardFile(file);
                event.target.value = "";
              }}
            />
          </div>

          <div className="m01-section-form-grid">
            <label className="m01-section-field">
              <span>دفترچه مقصد</span>
              <select
                className="m01-section-select"
                value={importTargetBook}
                onChange={(e) => setImportTargetBook(e.target.value as AddressBookId)}
              >
                <option value="personal">مخاطبان شخصی</option>
                <option value="collected">آدرس‌های گردآوری‌شده</option>
              </select>
            </label>
            <label className="m01-section-field">
              <span>گروه پیش‌فرض (اختیاری)</span>
              <select
                className="m01-section-select"
                value={importTargetGroup}
                onChange={(e) => setImportTargetGroup(e.target.value)}
              >
                <option value="">بدون گروه</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="m01-section-field m01-section-form-span-2">
              <span>یا متن vCard را مستقیماً وارد کنید</span>
              <textarea
                rows={5}
                dir="ltr"
                className="m01-section-textarea m01-section-mono"
                value={importText}
                onChange={(e) => {
                  const val = e.target.value;
                  setImportText(val);
                  setImportPreview(parseVCardText(val));
                }}
                placeholder={"BEGIN:VCARD\nVERSION:3.0\nFN:Dr. Rezaei\nEMAIL:rezaei@ustmb.ac.ir\nEND:VCARD"}
              />
            </label>
          </div>

          {importPreview.length > 0 && (
            <div className="m01-section-card m01-section-card--subtle">
              <strong style={{ fontSize: "0.8rem" }}>
                پیش‌نمایش: {importPreview.length.toLocaleString("fa-IR")} مخاطب شناسایی شد
              </strong>
              <ul className="m01-folder-row-list">
                {importPreview.slice(0, 6).map((item) => (
                  <li key={item.id} className="m01-folder-row">
                    <span className="m01-folder-row-name">{item.name}</span>
                    <span className="m01-section-mono" dir="ltr">{item.email || "—"}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="m01-folder-row-actions">
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!importText.trim()}
              onClick={confirmImport}
            >
              <Check size={14} />
              <span>تأیید و درون‌ریزی</span>
            </button>
            <button
              type="button"
              className="m01-section-btn"
              onClick={() => {
                setImportText("");
                setImportPreview([]);
              }}
            >
              پاک کردن فرم
            </button>
          </div>
        </div>
      )}

      {/* ---------- Tab 6: Export ---------- */}
      {tab === "export" && (
        <div className="m01-section-card">
          <div>
            <h3 className="m01-section-card-title">
              <Download size={16} />
              <span>برون‌بری مخاطبان (vCard 3.0)</span>
            </h3>
            <p className="m01-section-card-desc">
              محدودهٔ خروجی را مشخص کنید تا پرونده `.vcf` سازگار با گوشی، Thunderbird و Outlook تولید شود.
            </p>
          </div>

          <div className="m01-section-form-grid">
            <label className="m01-section-field">
              <span>محدودهٔ برون‌بری</span>
              <select
                className="m01-section-select"
                value={exportScope}
                onChange={(e) => setExportScope(e.target.value as "all" | "personal" | "group")}
              >
                <option value="all">همه مخاطبان ({contacts.length.toLocaleString("fa-IR")})</option>
                <option value="personal">فقط مخاطبان شخصی</option>
                <option value="group">فقط یک گروه مشخص</option>
              </select>
            </label>
            {exportScope === "group" && (
              <label className="m01-section-field">
                <span>انتخاب گروه</span>
                <select
                  className="m01-section-select"
                  value={exportGroupId}
                  onChange={(e) => setExportGroupId(e.target.value)}
                >
                  {groups.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <div className="m01-preview-box m01-section-mono" dir="ltr">
            {exportCandidates.length > 0
              ? toVCardString(exportCandidates.slice(0, 2)) +
                (exportCandidates.length > 2
                  ? `\r\n... (+${exportCandidates.length - 2} more contacts)`
                  : "")
              : "No contacts selected."}
          </div>

          <div className="m01-folder-row-actions">
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={exportCandidates.length === 0}
              onClick={() => downloadVCard(exportCandidates)}
            >
              <Download size={14} />
              <span>
                دانلود contacts.vcf ({exportCandidates.length.toLocaleString("fa-IR")} مخاطب)
              </span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Modal: Add / Edit Contact ---------- */}
      {editing && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditing(null)}>
          <div
            className="m01-section-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-label="ویرایش مخاطب"
          >
            <div className="m01-section-modal-header">
              <h3>
                <ContactRound size={18} />
                <span>{editing.id ? "ویرایش مخاطب" : "افزودن مخاطب جدید"}</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditing(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>

            <fieldset className="m01-section-fieldset">
              <legend>اطلاعات اصلی</legend>
              <div className="m01-section-form-grid">
                <label className="m01-section-field">
                  <span>نام</span>
                  <input
                    type="text"
                    value={editing.name}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    className="m01-section-input"
                    placeholder="دکتر یا مهندس..."
                  />
                </label>
                <label className="m01-section-field">
                  <span>ایمیل</span>
                  <input
                    type="email"
                    dir="ltr"
                    value={editing.email}
                    onChange={(event) => setEditing({ ...editing, email: event.target.value })}
                    className="m01-section-input"
                    placeholder="name@ustmb.ac.ir"
                  />
                </label>
                <label className="m01-section-field">
                  <span>تلفن</span>
                  <input
                    type="tel"
                    dir="ltr"
                    value={editing.phone}
                    onChange={(event) => setEditing({ ...editing, phone: event.target.value })}
                    className="m01-section-input"
                    placeholder="0111-3234567"
                  />
                </label>
                <label className="m01-section-field">
                  <span>دفترچه</span>
                  <select
                    className="m01-section-select"
                    value={editing.addressBookId ?? "personal"}
                    onChange={(event) =>
                      setEditing({
                        ...editing,
                        addressBookId: event.target.value as AddressBookId,
                      })
                    }
                  >
                    <option value="personal">مخاطبان شخصی</option>
                    <option value="collected">آدرس‌های گردآوری‌شده</option>
                  </select>
                </label>
              </div>
            </fieldset>

            <fieldset className="m01-section-fieldset">
              <legend>اطلاعات سازمانی و یادداشت</legend>
              <div className="m01-section-form-grid">
                <label className="m01-section-field">
                  <span>سازمان / دانشگاه</span>
                  <input
                    type="text"
                    value={editing.org ?? ""}
                    onChange={(event) => setEditing({ ...editing, org: event.target.value })}
                    className="m01-section-input"
                  />
                </label>
                <label className="m01-section-field">
                  <span>نقش / سمت</span>
                  <input
                    type="text"
                    value={editing.role}
                    onChange={(event) => setEditing({ ...editing, role: event.target.value })}
                    className="m01-section-input"
                  />
                </label>
                <label className="m01-section-field m01-section-form-span-2">
                  <span><MapPin size={12} style={{ verticalAlign: "-2px" }} /> نشانی</span>
                  <input
                    type="text"
                    value={editing.address ?? ""}
                    onChange={(event) => setEditing({ ...editing, address: event.target.value })}
                    className="m01-section-input"
                  />
                </label>
                <label className="m01-section-field m01-section-form-span-2">
                  <span>یادداشت</span>
                  <textarea
                    rows={2}
                    value={editing.notes ?? ""}
                    onChange={(event) => setEditing({ ...editing, notes: event.target.value })}
                    className="m01-section-textarea"
                  />
                </label>
              </div>
            </fieldset>

            <div className="m01-section-field">
              <span>عضویت در گروه‌ها</span>
              <div className="m01-section-chips">
                {groups.map((group) => {
                  const checked = editing.groupIds.includes(group.id);
                  return (
                    <button
                      key={group.id}
                      type="button"
                      className={`m01-section-chip ${checked ? "is-active" : ""}`}
                      onClick={() =>
                        setEditing({
                          ...editing,
                          groupIds: checked
                            ? editing.groupIds.filter((id) => id !== group.id)
                            : [...editing.groupIds, group.id],
                        })
                      }
                    >
                      {group.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditing(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={saveContact}
                disabled={!editing.name.trim() || !editing.email.includes("@")}
              >
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Modal: Add / Edit Distribution List ---------- */}
      {editingList && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditingList(null)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="فهرست توزیع"
          >
            <div className="m01-section-modal-header">
              <h3>
                <Tags size={18} />
                <span>{editingList.id ? "ویرایش فهرست توزیع" : "فهرست توزیع جدید"}</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditingList(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>

            <div className="m01-section-form-grid">
              <label className="m01-section-field">
                <span>نام فهرست</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingList.name}
                  onChange={(e) => setEditingList({ ...editingList, name: e.target.value })}
                />
              </label>
              <label className="m01-section-field">
                <span>نشانی گروهی</span>
                <input
                  type="email"
                  dir="ltr"
                  className="m01-section-input"
                  placeholder="team@ustmb.ac.ir"
                  value={editingList.email}
                  onChange={(e) => setEditingList({ ...editingList, email: e.target.value })}
                />
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>سیاست ارسال (Moderation)</span>
                <select
                  className="m01-section-select"
                  value={editingList.moderation}
                  onChange={(e) =>
                    setEditingList({
                      ...editingList,
                      moderation: e.target.value as DistributionList["moderation"],
                    })
                  }
                >
                  <option value="open">آزاد برای همه فرستنده‌ها</option>
                  <option value="members">فقط اعضای فهرست</option>
                  <option value="moderators">فقط مدیران تأییدشده</option>
                </select>
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>توضیحات</span>
                <textarea
                  rows={2}
                  className="m01-section-textarea"
                  value={editingList.description}
                  onChange={(e) =>
                    setEditingList({ ...editingList, description: e.target.value })
                  }
                />
              </label>
            </div>

            <div className="m01-section-field">
              <span>اعضا ({editingList.members.length.toLocaleString("fa-IR")})</span>
              <div className="m01-folder-create-row">
                <input
                  type="email"
                  dir="ltr"
                  className="m01-section-input"
                  placeholder="member@ustmb.ac.ir"
                  value={memberInput}
                  onChange={(e) => setMemberInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      addMemberToList(memberInput);
                    }
                  }}
                />
                <button
                  type="button"
                  className="m01-section-btn"
                  disabled={!memberInput.includes("@")}
                  onClick={() => addMemberToList(memberInput)}
                >
                  <Plus size={14} />
                  <span>افزودن</span>
                </button>
              </div>
              <div className="m01-section-chips">
                {editingList.members.map((member) => (
                  <button
                    key={member}
                    type="button"
                    className="m01-section-chip"
                    onClick={() =>
                      setEditingList({
                        ...editingList,
                        members: editingList.members.filter((m) => m !== member),
                      })
                    }
                  >
                    <span dir="ltr">{member}</span>
                    <X size={11} />
                  </button>
                ))}
              </div>
            </div>

            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditingList(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!editingList.name.trim() || !editingList.email.includes("@")}
                onClick={saveDistributionList}
              >
                ذخیره فهرست
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
