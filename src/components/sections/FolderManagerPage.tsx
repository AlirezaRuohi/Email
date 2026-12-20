import React, { useState } from "react";
import { FolderOpen, Lock, Pencil, Plus, Trash2, Check, X } from "lucide-react";
import type { CustomFolder, MailFolder } from "../../types/mail";
import { SectionShell } from "./SectionShell";

const SYSTEM_FOLDERS: { id: MailFolder; label: string }[] = [
  { id: "inbox", label: "صندوق ورودی" },
  { id: "drafts", label: "پیش‌نویس‌ها" },
  { id: "sent", label: "ارسال‌شده‌ها" },
  { id: "outbox", label: "صندوق خروجی" },
  { id: "junk", label: "هرزنامه" },
  { id: "trash", label: "زباله‌دان" },
  { id: "archive", label: "بایگانی" },
  { id: "starred", label: "ستاره‌دار" },
  { id: "reminders", label: "یادآورها" },
];

interface FolderManagerPageProps {
  customFolders: CustomFolder[];
  onCreate: (name: string) => void;
  onRename: (id: CustomFolder["id"], name: string) => void;
  onDelete: (id: CustomFolder["id"]) => void;
  onClose: () => void;
}

export const FolderManagerPage: React.FC<FolderManagerPageProps> = ({
  customFolders,
  onCreate,
  onRename,
  onDelete,
  onClose,
}) => {
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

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
      title="مدیریت پوشه‌ها"
      subtitle="پوشه‌های سفارشی بسازید؛ پوشه‌های سیستم قابل حذف نیستند و نامه‌های پوشه حذف‌شده به صندوق ورودی منتقل می‌شوند."
      onClose={onClose}
    >
      <div className="m01-section-card">
        <h3 className="m01-section-card-title">پوشه‌های سیستم</h3>
        <ul className="m01-folder-row-list">
          {SYSTEM_FOLDERS.map((folder) => (
            <li key={folder.id} className="m01-folder-row">
              <span className="m01-folder-row-name">
                <FolderOpen size={15} />
                {folder.label}
              </span>
              <span className="m01-folder-protected">
                <Lock size={12} />
                سیستم
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="m01-section-card">
        <h3 className="m01-section-card-title">پوشه‌های سفارشی</h3>
        <div className="m01-folder-create-row">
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
        {customFolders.length === 0 ? (
          <p className="m01-section-empty">هنوز پوشه سفارشی نساخته‌اید.</p>
        ) : (
          <ul className="m01-folder-row-list">
            {customFolders.map((folder) => (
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
                    <button type="button" className="m01-sec-icon-btn" onClick={submitRename} aria-label="ذخیره نام">
                      <Check size={14} />
                    </button>
                    <button type="button" className="m01-sec-icon-btn" onClick={() => setEditingId(null)} aria-label="انصراف">
                      <X size={14} />
                    </button>
                  </>
                ) : (
                  <>
                    <span className="m01-folder-row-name">
                      <FolderOpen size={15} />
                      {folder.name}
                    </span>
                    <span className="m01-folder-row-actions">
                      <button
                        type="button"
                        className="m01-sec-icon-btn"
                        aria-label={`ویرایش ${folder.name}`}
                        onClick={() => {
                          setEditingId(folder.id);
                          setEditingName(folder.name);
                        }}
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                        aria-label={`حذف ${folder.name}`}
                        onClick={() => onDelete(folder.id)}
                      >
                        <Trash2 size={14} />
                      </button>
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </SectionShell>
  );
};
