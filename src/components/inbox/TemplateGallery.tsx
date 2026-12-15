import React from "react";
import { motion } from "framer-motion";
import { FileText, Play, Pencil, Trash2, Plus } from "lucide-react";
import type { MailTemplate } from "../../types/mail";

interface TemplateGalleryProps {
  templates: MailTemplate[];
  onUse: (template: MailTemplate) => void;
  onEdit: (template: MailTemplate) => void;
  onDelete: (template: MailTemplate) => void;
  onCreate: () => void;
}

export const TemplateGallery: React.FC<TemplateGalleryProps> = ({
  templates,
  onUse,
  onEdit,
  onDelete,
  onCreate,
}) => {
  return (
    <section className="m01-list-column m01-templates-page">
      <div className="m01-inbox-title-row">
        <h2 className="m01-inbox-title">قالب‌های مکاتبه</h2>
        <span className="m01-inbox-count-badge">{templates.length} قالب</span>
      </div>
      <p className="m01-templates-intro">
        قالب‌های آماده برای نگارش سریع نامه‌های تکراری؛ با «استفاده» متن قالب در پنجره نگارش باز می‌شود.
      </p>

      <div className="m01-templates-grid m01-custom-scroll">
        {templates.map((template, index) => (
          <motion.article
            key={template.id}
            className="m01-template-card"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: index * 0.05 }}
          >
            <header className="m01-template-head">
              <span className="m01-template-icon">
                <FileText size={16} />
              </span>
              <div className="m01-template-titles">
                <h3>{template.title}</h3>
                <span className="m01-template-meta">
                  {template.categoryLabel} · {template.usageCount} بار استفاده
                </span>
              </div>
            </header>
            <p className="m01-template-subject" dir="auto">{template.subject}</p>
            <p className="m01-template-body">{template.body}</p>
            <footer className="m01-template-actions">
              <button type="button" className="m01-template-btn m01-template-btn--use" onClick={() => onUse(template)}>
                <Play size={13} />
                <span>استفاده</span>
              </button>
              <button type="button" className="m01-template-btn" onClick={() => onEdit(template)}>
                <Pencil size={13} />
                <span>ویرایش</span>
              </button>
              <button
                type="button"
                className="m01-template-btn m01-template-btn--delete"
                onClick={() => onDelete(template)}
                aria-label={`حذف قالب ${template.title}`}
              >
                <Trash2 size={13} />
                <span>حذف</span>
              </button>
            </footer>
          </motion.article>
        ))}

        <button type="button" className="m01-template-card m01-template-card--new" onClick={onCreate}>
          <Plus size={22} />
          <span>قالب جدید</span>
        </button>
      </div>
    </section>
  );
};
