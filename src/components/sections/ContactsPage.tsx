import React, { useEffect, useRef, useState } from "react";
import { Plus, Pencil, Trash2, Search, Import, Download, Users, X } from "lucide-react";
import type { AddressContact } from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type ContactsTab = "contacts" | "groups";
export type ContactsFocus = "import" | "export" | null;

interface ContactsPageProps {
  initialTab: ContactsTab;
  focus?: ContactsFocus;
  onClose: () => void;
  onToast: (message: string) => void;
}

const emptyContact = (): AddressContact => ({
  id: "",
  name: "",
  email: "",
  phone: "",
  role: "",
  groupIds: [],
});

export const ContactsPage: React.FC<ContactsPageProps> = ({
  initialTab,
  focus = null,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<ContactsTab>(initialTab);
  const [syncedInitialTab, setSyncedInitialTab] = useState(initialTab);
  if (syncedInitialTab !== initialTab) {
    setSyncedInitialTab(initialTab);
    setTab(initialTab);
  }
  const { contacts, groups } = useSectionData();
  const [query, setQuery] = useState("");
  const [activeGroup, setActiveGroup] = useState<string>("all");
  const [editing, setEditing] = useState<AddressContact | null>(null);
  const [newGroupName, setNewGroupName] = useState("");
  const setContacts = (updater: (prev: AddressContact[]) => AddressContact[]) =>
    sectionStore.update((draft) => ({ ...draft, contacts: updater(draft.contacts) }));
  const setGroups = (updater: (prev: typeof groups) => typeof groups) =>
    sectionStore.update((draft) => ({ ...draft, groups: updater(draft.groups) }));
  const fileInputRef = useRef<HTMLInputElement>(null);
  const exportRef = useRef<HTMLButtonElement>(null);
  const showImportPanel = focus === "import";

  useEffect(() => {
    if (focus === "import") {
      fileInputRef.current?.click();
    } else if (focus === "export") {
      exportRef.current?.focus();
    }
  }, [focus]);

  const filtered = contacts.filter((contact) => {
    const matchesQuery =
      !query.trim() ||
      contact.name.includes(query.trim()) ||
      contact.email.includes(query.trim()) ||
      contact.phone.includes(query.trim());
    const matchesGroup = activeGroup === "all" || contact.groupIds.includes(activeGroup);
    return matchesQuery && matchesGroup;
  });

  const groupName = (id: string) => groups.find((group) => group.id === id)?.name ?? id;

  const exportVCard = () => {
    const cards = filtered
      .map((contact) =>
        [
          "BEGIN:VCARD",
          "VERSION:3.0",
          `FN:${contact.name}`,
          `EMAIL:${contact.email}`,
          `TEL:${contact.phone}`,
          `NOTE:${contact.role}`,
          "END:VCARD",
        ].join("\r\n"),
      )
      .join("\r\n");
    const url = URL.createObjectURL(new Blob([cards], { type: "text/vcard;charset=utf-8" }));
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "contacts.vcf";
    anchor.click();
    URL.revokeObjectURL(url);
    onToast(`${filtered.length.toLocaleString("fa-IR")} مخاطب برون‌بری شد`);
  };

  const importVCard = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? "");
      const blocks = text.split("BEGIN:VCARD").slice(1);
      const imported: AddressContact[] = [];
      const stamp = Date.now();
      blocks.forEach((block, index) => {
        const pick = (key: string) =>
          block.match(new RegExp(`${key}[^:]*:(.*)`))?.[1]?.trim() ?? "";
        const name = pick("FN") || `مخاطب ${index + 1}`;
        imported.push({
          id: `c${stamp}-${index}`,
          name,
          email: pick("EMAIL"),
          phone: pick("TEL"),
          role: pick("NOTE"),
          groupIds: [],
        });
      });
      if (imported.length > 0) {
        setContacts((prev) => [...prev, ...imported]);
        onToast(`${imported.length.toLocaleString("fa-IR")} مخاطب درون‌ریزی شد`);
      } else {
        onToast("پرونده vCard معتبری یافت نشد");
      }
    };
    reader.readAsText(file);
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

  return (
    <SectionShell
      title="دفترچه مخاطبان"
      subtitle="مخاطبان، گروه‌ها و درون‌ریزی/برون‌بری vCard — مشابه Address Book در Roundcube"
      onClose={onClose}
      actions={
        <>
          <button type="button" className="m01-section-btn" onClick={() => fileInputRef.current?.click()}>
            <Import size={14} />
            <span>درون‌ریزی vCard</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".vcf,.vcard,text/vcard"
            hidden
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) importVCard(file);
              event.target.value = "";
            }}
          />
          <button ref={exportRef} type="button" className="m01-section-btn" onClick={exportVCard}>
            <Download size={14} />
            <span>برون‌بری vCard</span>
          </button>
          <button type="button" className="m01-section-btn m01-section-btn--primary" onClick={() => setEditing(emptyContact())}>
            <Plus size={14} />
            <span>مخاطب جدید</span>
          </button>
        </>
      }
    >
      <div className="m01-section-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "contacts"} className={`m01-section-tab ${tab === "contacts" ? "is-active" : ""}`} onClick={() => setTab("contacts")}>
          همه مخاطبان
        </button>
        <button type="button" role="tab" aria-selected={tab === "groups"} className={`m01-section-tab ${tab === "groups" ? "is-active" : ""}`} onClick={() => setTab("groups")}>
          گروه‌های مخاطبان
        </button>
      </div>

      {tab === "contacts" && (
        <>
          {showImportPanel && (
            <div className="m01-section-card">
              <h3 className="m01-section-card-title">درون‌ریزی مخاطبان از پرونده vCard</h3>
              <p className="m01-section-muted">
                پرونده .vcf را انتخاب کنید؛ مخاطبان موجود به فهرست اضافه می‌شوند و حذف نمی‌شوند.
              </p>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={() => fileInputRef.current?.click()}
              >
                <Import size={14} />
                <span>انتخاب پرونده vCard</span>
              </button>
            </div>
          )}
          <div className="m01-section-toolbar">
            <div className="m01-section-search">
              <Search size={14} />
              <input
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="جست‌وجوی نام، ایمیل یا تلفن..."
                className="m01-section-input"
              />
            </div>
            <div className="m01-section-chips">
              <button type="button" className={`m01-section-chip ${activeGroup === "all" ? "is-active" : ""}`} onClick={() => setActiveGroup("all")}>
                همه
              </button>
              {groups.map((group) => (
                <button
                  key={group.id}
                  type="button"
                  className={`m01-section-chip ${activeGroup === group.id ? "is-active" : ""}`}
                  onClick={() => setActiveGroup(group.id)}
                >
                  {group.name}
                </button>
              ))}
            </div>
          </div>
          {filtered.length === 0 ? (
            <p className="m01-section-empty">مخاطبی یافت نشد.</p>
          ) : (
            <ul className="m01-contact-grid">
              {filtered.map((contact) => (
                <li key={contact.id} className="m01-contact-card">
                  <span className="m01-sec-contact-avatar">{contact.name.trim().charAt(0) || "؟"}</span>
                  <div className="m01-contact-info">
                    <strong>{contact.name}</strong>
                    <span dir="ltr">{contact.email}</span>
                    <span dir="ltr">{contact.phone}</span>
                    <span className="m01-section-muted">{contact.role}</span>
                    <span className="m01-section-chips">
                      {contact.groupIds.map((groupId) => (
                        <span key={groupId} className="m01-section-chip is-static">{groupName(groupId)}</span>
                      ))}
                    </span>
                  </div>
                  <span className="m01-folder-row-actions">
                    <button type="button" className="m01-sec-icon-btn" aria-label="ویرایش مخاطب" onClick={() => setEditing({ ...contact })}>
                      <Pencil size={14} />
                    </button>
                    <button
                      type="button"
                      className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                      aria-label="حذف مخاطب"
                      onClick={() => {
                        setContacts((prev) => prev.filter((item) => item.id !== contact.id));
                        onToast("مخاطب حذف شد");
                      }}
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}

      {tab === "groups" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">گروه‌ها</h3>
          <ul className="m01-folder-row-list">
            {groups.map((group) => (
              <li key={group.id} className="m01-folder-row">
                <span className="m01-folder-row-name">
                  <Users size={15} />
                  {group.name}
                  <span className="m01-section-muted">
                    {" "}({contacts.filter((contact) => contact.groupIds.includes(group.id)).length.toLocaleString("fa-IR")} مخاطب)
                  </span>
                </span>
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
                  }}
                >
                  <Trash2 size={14} />
                </button>
              </li>
            ))}
          </ul>
          <div className="m01-folder-create-row">
            <input
              type="text"
              value={newGroupName}
              onChange={(event) => setNewGroupName(event.target.value)}
              placeholder="نام گروه جدید..."
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newGroupName.trim()}
              onClick={() => {
                setGroups((prev) => [...prev, { id: `g${Date.now()}`, name: newGroupName.trim() }]);
                setNewGroupName("");
              }}
            >
              <Plus size={14} />
              <span>ساخت گروه</span>
            </button>
          </div>
        </div>
      )}

      {editing && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditing(null)}>
          <div className="m01-section-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="ویرایش مخاطب">
            <div className="m01-section-modal-header">
              <h3>{editing.id ? "ویرایش مخاطب" : "مخاطب جدید"}</h3>
              <button type="button" className="m01-sec-icon-btn" onClick={() => setEditing(null)} aria-label="بستن">
                <X size={15} />
              </button>
            </div>
            <label className="m01-section-field">
              <span>نام</span>
              <input type="text" value={editing.name} onChange={(event) => setEditing({ ...editing, name: event.target.value })} className="m01-section-input" />
            </label>
            <label className="m01-section-field">
              <span>ایمیل</span>
              <input type="email" dir="ltr" value={editing.email} onChange={(event) => setEditing({ ...editing, email: event.target.value })} className="m01-section-input" />
            </label>
            <label className="m01-section-field">
              <span>تلفن</span>
              <input type="tel" dir="ltr" value={editing.phone} onChange={(event) => setEditing({ ...editing, phone: event.target.value })} className="m01-section-input" />
            </label>
            <label className="m01-section-field">
              <span>نقش / توضیح</span>
              <input type="text" value={editing.role} onChange={(event) => setEditing({ ...editing, role: event.target.value })} className="m01-section-input" />
            </label>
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
            <div className="m01-section-modal-footer">
              <button type="button" className="m01-section-btn" onClick={() => setEditing(null)}>انصراف</button>
              <button type="button" className="m01-section-btn m01-section-btn--primary" onClick={saveContact} disabled={!editing.name.trim() || !editing.email.includes("@")}>
                ذخیره
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
