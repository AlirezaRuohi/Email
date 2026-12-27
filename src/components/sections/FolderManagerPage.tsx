import React, { useState } from "react";
import {
  FolderOpen,
  Lock,
  Pencil,
  Plus,
  Trash2,
  Check,
  X,
  Inbox,
  FileText,
  Send,
  Clock3,
  Ban,
  Archive,
  Star,
  Bell,
  Eye,
  EyeOff,
} from "lucide-react";
import type { CustomFolder, MailFolder } from "../../types/mail";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

const SYSTEM_FOLDERS: { id: MailFolder; label: string; icon: React.ReactNode }[] = [
  { id: "inbox", label: "صندوق ورودی", icon: <Inbox size={14} /> },
  { id: "drafts", label: "پیش‌نویس‌ها", icon: <FileText size={14} /> },
  { id: "sent", label: "ارسال‌شده‌ها", icon: <Send size={14} /> },
  { id: "outbox", label: "صندوق خروجی", icon: <Clock3 size={14} /> },
  { id: "junk", label: "هرزنامه", icon: <Ban size={14} /> },
  { id: "trash", label: "زباله‌دان", icon: <Trash2 size={14} /> },
  { id: "archive", label: "بایگانی", icon: <Archive size={14} /> },
  { id: "starred", label: "ستاره‌دار", icon: <Star size={14} /> },
  { id: "reminders", label: "یادآورها", icon: <Bell size={14} /> },
];

const COLOR_PRESETS = ["#E11D48", "#2563EB", "#0F9F6E", "#D97706", "#8B5CF6", "#0EA5E9"];

interface FolderManagerPageProps {
  customFolders: CustomFolder[];
  onCreate: (name: string) => void;
  onRename: (id: CustomFolder["id"], name: string) => void;
  onDelete: (id: CustomFolder["id"]) => void;
  onClose: () => void;
  onToast?: (message: string) => void;
}

export const FolderManagerPage: React.FC<FolderManagerPageProps> = ({
  customFolders,
  onCreate,
  onRename,
  onDelete,
  onClose,
  onToast,
}) => {
  const { folderMeta } = useSectionData();
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState(COLOR_PRESETS[0]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const setMeta = (id: string, patch: { subscribed?: boolean; color?: string }) =>
    sectionStore.update((draft) => ({
      ...draft,
      folderMeta: {
        ...draft.folderMeta,
        [id]: {
          subscribed: draft.folderMeta[id]?.subscribed ?? true,
          color: draft.folderMeta[id]?.color,
          ...patch,
        },
      },
    }));

  const submitCreate = () => {
    const name = newName.trim();
    if (!name) return;
    onCreate(name);
    setNewName("");
  };

  const submitRename = () => {
    const name = editingName.trim();
    if (editingId && name) onRename(editingId as CustomFolder["id"], name);
    setEditingId(null);
  };

  return (
    <SectionShell
      tone="folders"
      icon={<FolderOpen size={22} />}
      title="مدیریت پوشه‌ها"
      subtitle="ساخت، تغییر رنگ، تغییر نام و کنترل اشتراک IMAP پوشه‌های سفارشی"
      stats={[
        { label: "پوشه سیستم", value: SYSTEM_FOLDERS.length },
        { label: "پوشه سفارشی", value: customFolders.length },
      ]}
      onClose={onClose}
    >
      <div className="m01-section-card m01-section-card--subtle">
        <div className="m01-section-card-head">
          <h3 className="m01-section-card-title">
            <Lock size={15} />
            <span>پوشه‌های سیستم</span>
          </h3>
          <span className="m01-section-muted">غیرقابل حذف</span>
        </div>
        <div className="m01-system-folder-grid">
          {SYSTEM_FOLDERS.map((folder) => (
            <div key={folder.id} className="m01-system-folder-tile">
              <span>
                {folder.icon}
                {folder.label}
              </span>
              <Lock size={11} className="m01-section-muted" />
            </div>
          ))}
        </div>
      </div>

      <div className="m01-section-grid-2">
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">
            <FolderOpen size={16} />
            <span>پوشه‌های سفارشی</span>
          </h3>
          {customFolders.length === 0 ? (
            <div className="m01-section-empty">
              <span className="m01-section-empty-icon">
                <FolderOpen size={20} />
              </span>
              <strong>هنوز پوشه سفارشی نساخته‌اید</strong>
              <p>برای دسته‌بندی بهتر مکاتبات، از فرم کناری یک پوشه جدید ایجاد کنید.</p>
            </div>
          ) : (
            <ul className="m01-folder-row-list">
              {customFolders.map((folder) => {
                const meta = folderMeta[folder.id];
                const subscribed = meta?.subscribed ?? true;
                const color = meta?.color ?? "#E11D48";
                return (
                  <li key={folder.id} className="m01-folder-row">
                    {editingId === folder.id ? (
                      <>
                        <input
                          type="text"
                          value={editingName}
                          onChange={(event) => setEditingName(event.target.value)}
                          onKeyDown={(event) => {
                            if (event.key === "Enter") submitRename();
                            if (event.key === "Escape") setEditingId(null);
                          }}
                          className="m01-section-input"
                          autoFocus
                        />
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          onClick={submitRename}
                          aria-label="ذخیره نام"
                        >
                          <Check size={14} />
                        </button>
                        <button
                          type="button"
                          className="m01-sec-icon-btn"
                          onClick={() => setEditingId(null)}
                          aria-label="انصراف"
                        >
                          <X size={14} />
                        </button>
                      </>
                    ) : (
                      <>
                        <span className="m01-folder-row-name">
                          <button
                            type="button"
                            className="m01-group-swatch-bar"
                            style={{ backgroundColor: color, cursor: "pointer", padding: 0 }}
                            title="تغییر رنگ پوشه"
                            aria-label={`تغییر رنگ ${folder.name}`}
                            onClick={() => {
                              const nextIdx = (COLOR_PRESETS.indexOf(color) + 1) % COLOR_PRESETS.length;
                              setMeta(folder.id, { color: COLOR_PRESETS[nextIdx] });
                            }}
                          />
                          <span>{folder.name}</span>
                        </span>
                        <span className="m01-folder-row-actions">
                          <button
                            type="button"
                            className={`m01-section-btn m01-section-btn--sm ${subscribed ? "is-on" : ""}`}
                            title="اشتراک در همگام‌سازی IMAP"
                            onClick={() => {
                              setMeta(folder.id, { subscribed: !subscribed });
                              onToast?.(
                                !subscribed ? "پوشه در همگام‌سازی فعال شد" : "پوشه از همگام‌سازی خارج شد",
                              );
                            }}
                          >
                            {subscribed ? <Eye size={12} /> : <EyeOff size={12} />}
                            <span>{subscribed ? "فعال" : "پنهان"}</span>
                          </button>
                          <button
                            type="button"
                            className="m01-sec-icon-btn"
                            aria-label={`ویرایش ${folder.name}`}
                            onClick={() => {
                              setEditingId(folder.id);
                              setEditingName(folder.name);
                            }}
                          >
                            <Pencil size={13} />
                          </button>
                          <button
                            type="button"
                            className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                            aria-label={`حذف ${folder.name}`}
                            onClick={() => onDelete(folder.id)}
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
          )}
        </div>

        <div className="m01-section-card m01-section-card--subtle">
          <h3 className="m01-section-card-title">
            <Plus size={16} />
            <span>ساخت پوشه جدید</span>
          </h3>
          <label className="m01-section-field">
            <span>نام پوشه</span>
            <input
              type="text"
              value={newName}
              onChange={(event) => setNewName(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter") submitCreate();
              }}
              placeholder="نام پوشه جدید..."
              className="m01-section-input"
            />
          </label>
          <div className="m01-section-field">
            <span>رنگ برچسب</span>
            <div className="m01-color-swatches">
              {COLOR_PRESETS.map((color) => (
                <button
                  key={color}
                  type="button"
                  className={`m01-color-swatch ${newColor === color ? "is-selected" : ""}`}
                  style={{ backgroundColor: color }}
                  aria-label={`رنگ ${color}`}
                  onClick={() => setNewColor(color)}
                />
              ))}
            </div>
            <span className="m01-section-field-hint">
              نامه‌های پوشه‌های حذف‌شده به‌صورت امن به صندوق ورودی منتقل می‌شوند.
            </span>
          </div>
          <button
            type="button"
            className="m01-section-btn m01-section-btn--primary"
            onClick={submitCreate}
            disabled={!newName.trim()}
          >
            <Plus size={14} />
            <span>ساخت پوشه</span>
          </button>
        </div>
      </div>
    </SectionShell>
  );
};
