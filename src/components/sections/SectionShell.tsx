import React from "react";
import { X } from "lucide-react";

export type SectionTone = "contacts" | "calendar" | "settings" | "security" | "folders";

export interface SectionStat {
  label: string;
  value: string | number;
}

interface SectionShellProps {
  title: string;
  subtitle?: string;
  icon?: React.ReactNode;
  tone?: SectionTone;
  stats?: SectionStat[];
  onClose: () => void;
  actions?: React.ReactNode;
  children: React.ReactNode;
}

export const SectionShell: React.FC<SectionShellProps> = ({
  title,
  subtitle,
  icon,
  tone = "settings",
  stats,
  onClose,
  actions,
  children,
}) => (
  <section className={`m01-section-page m01-section-page--${tone}`} data-section-shell>
    <header className="m01-section-header">
      <div className="m01-section-heading">
        {icon ? (
          <span className={`m01-section-emblem m01-section-emblem--${tone}`} aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <div className="m01-section-heading-text">
          <h2 className="m01-section-title">{title}</h2>
          {subtitle ? <p className="m01-section-subtitle">{subtitle}</p> : null}
        </div>
      </div>

      <div className="m01-section-header-right">
        {stats && stats.length > 0 ? (
          <div className="m01-section-stats" aria-label="خلاصه وضعیت">
            {stats.map((stat) => (
              <span key={stat.label} className="m01-section-stat">
                <strong>
                  {typeof stat.value === "number"
                    ? stat.value.toLocaleString("fa-IR")
                    : stat.value}
                </strong>
                <span>{stat.label}</span>
              </span>
            ))}
          </div>
        ) : null}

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
      </div>
    </header>
    <div className="m01-section-body m01-custom-scroll">{children}</div>
  </section>
);
