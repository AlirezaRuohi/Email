import React from "react";
import { ChevronRight, ChevronLeft } from "lucide-react";
import type { FavoriteContact } from "../../types/mail";

interface FavoriteContactsProps {
  contacts: FavoriteContact[];
  selectedContactEmail: string | null;
  onSelectContact: (email: string | null) => void;
}

export const FavoriteContacts: React.FC<FavoriteContactsProps> = ({
  contacts,
  selectedContactEmail,
  onSelectContact,
}) => {
  return (
    <div className="m01-contacts-block">
      <div className="m01-contacts-header">
        <span className="m01-contacts-title">مخاطبان برگزیده</span>
      </div>

      <div className="m01-contacts-strip">
        <div className="m01-contacts-row">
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

        <div className="m01-contacts-arrows">
          <button
            type="button"
            onClick={() => onSelectContact(null)}
            className="m01-clean-arrow"
            title="قبلی / همه"
          >
            <ChevronRight size={17} strokeWidth={2.2} />
          </button>
          <button
            type="button"
            onClick={() => onSelectContact(null)}
            className="m01-clean-arrow"
            title="بعدی"
          >
            <ChevronLeft size={17} strokeWidth={2.2} />
          </button>
        </div>
      </div>
    </div>
  );
};