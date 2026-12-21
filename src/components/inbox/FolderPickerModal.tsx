import React, { useEffect } from "react";
import { FolderOpen, X, Archive, Inbox, Send, FileText, Clock3, Ban, Trash2, Star, Bell } from "lucide-react";
import type { CustomFolder, MailFolder } from "../../types/mail";

const SYSTEM_FOLDERS: { id: MailFolder; label: string; icon: React.ReactNode }[] = [
  { id: "inbox", label: "صندوق ورودی", icon: <Inbox size={15} /> },
  { id: "archive", label: "بایگانی", icon: <Archive size={15} /> },
  { id: "sent", label: "ارسال‌شده‌ها", icon: <Send size={15} /> },
  { id: "drafts", label: "پیش‌نویس‌ها", icon: <FileText size={15} /> },
  { id: "outbox", label: "صندوق خروجی", icon: <Clock3 size={15} /> },
  { id: "junk", label: "هرزنامه", icon: <Ban size={15} /> },
  { id: "trash", label: "زباله‌دان", icon: <Trash2 size={15} /> },
  { id: "starred", label: "ستاره‌دار", icon: <Star size={15} /> },
  { id: "reminders", label: "یادآورها", icon: <Bell size={15} /> },
];

interface FolderPickerModalProps {
  mode: "move" | "copy";
  count: number;
  customFolders: CustomFolder[];
  onSelect: (folder: MailFolder) => void;
  onClose: () => void;
}

export const FolderPickerModal: React.FC<FolderPickerModalProps> = ({
  mode,
  count,
  customFolders,
  onSelect,
  onClose,
}) => {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
  <div className="m01-section-modal-backdrop" onClick={onClose}>
    <div className="m01-section-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-label={mode === "move" ? "انتقال به پوشه" : "کپی به پوشه"}>
      <div className="m01-section-modal-header">
        <h3>
          {mode === "move" ? "انتقال به پوشه" : "کپی به پوشه"} ({count.toLocaleString("fa-IR")} پیام)
        </h3>
        <button type="button" className="m01-sec-icon-btn" onClick={onClose} aria-label="بستن">
          <X size={15} />
        </button>
      </div>
      <ul className="m01-folder-row-list">
        {SYSTEM_FOLDERS.map((folder) => (
          <li key={folder.id}>
            <button type="button" className="m01-folder-pick-row" onClick={() => onSelect(folder.id)}>
              <span className="m01-folder-row-name">{folder.icon}{folder.label}</span>
            </button>
          </li>
        ))}
        {customFolders.map((folder) => (
          <li key={folder.id}>
            <button type="button" className="m01-folder-pick-row" onClick={() => onSelect(folder.id)}>
              <span className="m01-folder-row-name">
                <FolderOpen size={15} />
                {folder.name}
                <span className="m01-section-muted"> (سفارشی)</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  </div>
);
};
