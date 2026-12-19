import React, { useCallback, useRef } from "react";
import { Plus, Star } from "lucide-react";
import type { FavoriteContact } from "../../types/mail";

interface FavoriteContactsProps {
  contacts: FavoriteContact[];
  selectedContactEmail: string | null;
  onSelectContact: (email: string | null) => void;
  storyCountByEmail: Record<string, number>;
  storyUnreadByEmail: Record<string, number>;
  onAddContact?: () => void;
  onOpenStories: (email: string) => void;
}

const MORPH_PATHS = {
  previous: { chevron: "M14 7L9 12L14 17", stem: "M16 12H8" },
  next: { chevron: "M10 7L15 12L10 17", stem: "M8 12H16" },
} as const;

const RING_VIEWBOX = 56;
const RING_CENTER = RING_VIEWBOX / 2;
const RING_RADIUS = 24.5;
const RING_CIRCUMFERENCE = 2 * Math.PI * RING_RADIUS;
const RING_SEGMENT_GAP = 7;
const RING_MAX_SEGMENTS = 12;

export const StoryRing: React.FC<{
  segments: number;
  totalSegments?: number;
  color: string;
  emptyColor?: string;
}> = ({
  segments,
  totalSegments = segments,
  color,
  emptyColor = "rgba(100, 116, 139, 0.32)",
}) => {
  const total = Math.max(0, Math.floor(totalSegments));
  const remaining = Math.max(0, Math.min(Math.floor(segments), total));
  const track = {
    cx: RING_CENTER,
    cy: RING_CENTER,
    r: RING_RADIUS,
    fill: "none",
    strokeWidth: 2.5,
    strokeLinecap: "round" as const,
  };
  const progress = {
    ...track,
    strokeWidth: 3.5,
  };

  return (
    <svg
      viewBox={`0 0 ${RING_VIEWBOX} ${RING_VIEWBOX}`}
      aria-hidden="true"
      className="m01-contact-ring"
    >
      <circle {...track} stroke={emptyColor} />
      {total > RING_MAX_SEGMENTS ? (
        remaining > 0 ? (
          <circle
            {...progress}
            stroke={color}
            strokeDasharray={`${RING_CIRCUMFERENCE * (remaining / total)} ${RING_CIRCUMFERENCE}`}
            transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
          />
        ) : null
      ) : (
        Array.from({ length: remaining }, (_, index) => {
          const segmentLength = RING_CIRCUMFERENCE / total;
          const dashLength = Math.max(
            segmentLength - RING_SEGMENT_GAP,
            segmentLength * 0.45,
          );
          return (
            <circle
              key={index}
              {...progress}
              stroke={color}
              strokeDasharray={`${dashLength} ${RING_CIRCUMFERENCE - dashLength}`}
              strokeDashoffset={-index * segmentLength}
              transform={`rotate(-90 ${RING_CENTER} ${RING_CENTER})`}
            />
          );
        })
      )}
    </svg>
  );
};

export const FavoriteContacts: React.FC<FavoriteContactsProps> = ({
  contacts,
  selectedContactEmail,
  onSelectContact,
  storyCountByEmail,
  storyUnreadByEmail,
  onAddContact,
  onOpenStories,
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
        <div className="m01-contacts-heading">
          <span className="m01-contacts-star" aria-hidden="true">
            <Star size={15} strokeWidth={2.4} />
          </span>
          <span className="m01-contacts-title">مخاطبان برگزیده</span>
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

      <div className="m01-contacts-row" ref={rowRef}>
        {contacts.map((contact) => {
          const isSelected = selectedContactEmail === contact.email;
          const cardBg = contact.badgeBg ?? contact.badgeColor ?? "#E8E6F8";
          const ringColor = contact.ringColor ?? "#64748B";
          const storyCount = storyCountByEmail[contact.email] ?? 0;
          const storyUnreadCount = storyUnreadByEmail[contact.email] ?? 0;
          const isOnline = contact.isOnline ?? contact.online ?? false;

          const hasStories = storyUnreadCount > 0;

          return (
            <div
              key={contact.id}
              className={`m01-contact-item ${
                isSelected ? "m01-contact-item--selected" : ""
              }`}
              style={{ backgroundColor: cardBg }}
            >
              <span
                className={`m01-contact-presence ${
                  isOnline ? "m01-contact-presence--online" : ""
                }`}
                title={isOnline ? "آنلاین" : "آفلاین"}
              />
              <button
                type="button"
                className="m01-contact-avatar-btn"
                onClick={() =>
                  hasStories
                    ? onOpenStories(contact.email)
                    : onSelectContact(isSelected ? null : contact.email)
                }
                aria-label={
                  hasStories
                    ? `نمایش ${storyUnreadCount.toLocaleString("fa-IR")} استوری ${contact.name}`
                    : `مشاهده مکاتبات با ${contact.name}`
                }
                title={hasStories ? "نمایش استوری‌ها" : "مشاهده مکاتبات"}
              >
                <div className="m01-contact-avatar">
                  <StoryRing
                    segments={storyUnreadCount}
                    totalSegments={storyCount}
                    color={ringColor}
                  />
                  <span className="m01-contact-letter">{contact.initials}</span>
                  {storyUnreadCount > 0 && (
                    <span
                      className="m01-contact-unread"
                      style={{ backgroundColor: ringColor }}
                      aria-label={`${storyUnreadCount.toLocaleString("fa-IR")} استوری نخوانده`}
                    >
                      {storyUnreadCount.toLocaleString("fa-IR")}
                    </span>
                  )}
                </div>
              </button>
              <button
                type="button"
                className="m01-contact-text-btn"
                onClick={() =>
                  onSelectContact(isSelected ? null : contact.email)
                }
                aria-label={`مشاهده مکاتبات با ${contact.name}`}
              >
                <span className="m01-contact-name">{contact.name}</span>
                <span className="m01-contact-role">
                  {contact.role}
                  {storyUnreadCount > 1
                    ? ` • ${storyUnreadCount.toLocaleString("fa-IR")} پیام`
                    : ""}
                </span>
              </button>
            </div>
          );
        })}

        <button
          type="button"
          className="m01-contact-add"
          onClick={onAddContact}
          aria-label="افزودن مخاطب"
          title="افزودن مخاطب"
        >
          <span className="m01-contact-add-icon">
            <Plus size={20} strokeWidth={2.6} />
          </span>
          <span className="m01-contact-add-label">افزودن مخاطب</span>
        </button>
      </div>
    </div>
  );
};
