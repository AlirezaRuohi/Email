import React, { useCallback, useRef } from "react";
import type { FavoriteContact } from "../../types/mail";

interface FavoriteContactsProps {
  contacts: FavoriteContact[];
  selectedContactEmail: string | null;
  onSelectContact: (email: string | null) => void;
}

const MORPH_PATHS = {
  previous: { chevron: "M14 7L9 12L14 17", stem: "M16 12H8" },
  next: { chevron: "M10 7L15 12L10 17", stem: "M8 12H16" },
} as const;

export const FavoriteContacts: React.FC<FavoriteContactsProps> = ({
  contacts,
  selectedContactEmail,
  onSelectContact,
}) => {
  const rowRef = useRef<HTMLDivElement>(null);

  const scrollContacts = useCallback((direction: 1 | -1) => {
    const row = rowRef.current;
    if (!row) return;
    const amount = Math.max(row.clientWidth * 0.8, 120);
    row.scrollBy({ left: direction * amount, behavior: "smooth" });
  }, []);

  return (
    <div className="m01-contacts-block">
      <div className="m01-contacts-header">
        <span className="m01-contacts-title">مخاطبان برگزیده</span>
      </div>

      <div className="m01-contacts-strip">
        <div className="m01-contacts-row" ref={rowRef}>
          {contacts.map((contact) => {
            const isSelected = selectedContactEmail === contact.email;
            const bg = contact.badgeColor ?? contact.badgeBg ?? "#E8E6F8";

            return (
              <button
                key={contact.id}
                type="button"
                onClick={() =>
                  onSelectContact(isSelected ? null : contact.email)
                }
                className={`m01-contact-item ${
                  isSelected ? "m01-contact-item--selected" : ""
                }`}
              >
                <div
                  className="m01-contact-circle"
                  style={{ backgroundColor: bg }}
                >
                  <span className="m01-contact-letter">{contact.initials}</span>
                  {typeof contact.unreadCount === "number" && (
                    <span className="m01-contact-unread">
                      {contact.unreadCount}
                    </span>
                  )}
                </div>
                <span className="m01-contact-name">{contact.name}</span>
              </button>
            );
          })}
        </div>

        <div
          className="m01-contacts-arrows"
          role="group"
          aria-label="جابه‌جایی مخاطبان برگزیده"
        >
          <button
            type="button"
            onClick={() => scrollContacts(1)}
            className="m01-clean-arrow m01-clean-arrow--previous"
            aria-label="مخاطبان قبلی"
            title="قبلی"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="m01-morph-icon">
              <path className="m01-morph-chevron" d={MORPH_PATHS.previous.chevron} />
              <path className="m01-morph-stem" d={MORPH_PATHS.previous.stem} />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => scrollContacts(-1)}
            className="m01-clean-arrow m01-clean-arrow--next"
            aria-label="مخاطبان بعدی"
            title="بعدی"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true" className="m01-morph-icon">
              <path className="m01-morph-chevron" d={MORPH_PATHS.next.chevron} />
              <path className="m01-morph-stem" d={MORPH_PATHS.next.stem} />
            </svg>
          </button>
        </div>
      </div>
    </div>
  );
};
