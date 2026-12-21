import React, { useEffect } from "react";
import { Check, X } from "lucide-react";
import type { MailLabel } from "../../types/mail";

interface LabelPickerModalProps {
  labels: MailLabel[];
  labelsOfSelected: Record<string, boolean>;
  onToggle: (labelId: string) => void;
  onClose: () => void;
}

export const LabelPickerModal: React.FC<LabelPickerModalProps> = ({
  labels,
  labelsOfSelected,
  onToggle,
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
    <div className="m01-section-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="برچسب‌گذاری">
      <div className="m01-section-modal-header">
        <h3>برچسب‌گذاری پیام‌های انتخاب‌شده</h3>
        <button type="button" className="m01-sec-icon-btn" onClick={onClose} aria-label="بستن">
          <X size={15} />
        </button>
      </div>
      <p className="m01-section-muted">با کلیک روی هر برچسب، آن را برای همه پیام‌های انتخاب‌شده اضافه یا حذف می‌کنید.</p>
      <ul className="m01-folder-row-list">
        {labels.map((label) => {
          const checked = labelsOfSelected[label.id] ?? false;
          return (
            <li key={label.id}>
              <button type="button" className="m01-folder-pick-row" onClick={() => onToggle(label.id)}>
                <span className="m01-folder-row-name">
                  <span className="m01-label-dot" style={{ backgroundColor: label.color }} />
                  {label.name}
                </span>
                <span className={`m01-label-check ${checked ? "is-checked" : ""}`}>
                  {checked && <Check size={13} strokeWidth={3} />}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  </div>
);
};
