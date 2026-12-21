import React from "react";
import { X } from "lucide-react";

interface SectionShellProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const SectionShell: React.FC<SectionShellProps> = ({
  title,
  subtitle,
  onClose,
  actions,
  children,
}) => (
  <section className="m01-section-page" data-section-shell>
    <header className="m01-section-header">
      <div>
        <h2 className="m01-section-title">{title}</h2>
        {subtitle ? <p className="m01-section-subtitle">{subtitle}</p> : null}
      </div>
      <div className="m01-section-header-actions">
        {actions}
        <button
          type="button"
          className="m01-section-close"
          onClick={onClose}
          aria-label="بستن بخش"
          title="بستن و بازگشت به مکاتبات"
        >
          <X size={16} strokeWidth={2.6} />
        </button>
      </div>
    </header>
    <div className="m01-section-body m01-custom-scroll">{children}</div>
  </section>
);
