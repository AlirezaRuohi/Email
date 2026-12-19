import React, { useCallback, useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Link2,
  Mail,
  Paperclip,
  X,
} from "lucide-react";
import type { FavoriteContact, MailMessage, StoryOrigin } from "../../types/mail";
import { playActivitySound } from "../../utils/soundEffects";
import { StoryRing } from "./FavoriteContacts";

interface ContactStoryViewerProps {
  contact: FavoriteContact;
  stories: MailMessage[];
  origin: StoryOrigin;
  isMuted: boolean;
  onClose: () => void;
  onViewFullMessage: (messageId: string) => void;
  onMarkStorySeen: (messageId: string, origin: StoryOrigin) => void;
  onQuickReply: (contact: FavoriteContact) => void;
}

const faNumber = (value: number) => value.toLocaleString("fa-IR");

const slideDuration = (message: MailMessage) => {
  const text = `${message.subject} ${message.preview ?? ""} ${(message.bodyParagraphs ?? []).join(" ")}`;
  return Math.min(9500, Math.max(4500, 3600 + text.length * 42));
};

export const ContactStoryViewer: React.FC<ContactStoryViewerProps> = ({
  contact,
  stories,
  origin,
  isMuted,
  onClose,
  onViewFullMessage,
  onMarkStorySeen,
  onQuickReply,
}) => {
  const [slides] = useState<MailMessage[]>(() => [...stories]);
  const [index, setIndex] = useState(0);
  const [loadedSlideId, setLoadedSlideId] = useState<string | null>(null);
  const [seenSlideIds, setSeenSlideIds] = useState<Set<string>>(() => new Set());
  const [direction, setDirection] = useState<"next" | "prev">("next");
  const current = slides[index];
  const currentId = current?.id;
  const isLoaded = currentId !== undefined && loadedSlideId === currentId;
  const remaining = slides.filter((slide) => !seenSlideIds.has(slide.id)).length;

  useEffect(() => {
    playActivitySound("select-card", isMuted);
  }, [isMuted]);

  const goNext = useCallback(() => {
    setDirection("next");
    if (index < slides.length - 1) {
      setIndex(index + 1);
    } else {
      onClose();
    }
  }, [slides.length, index, onClose]);

  const goPrev = useCallback(() => {
    setDirection("prev");
    setIndex((prev) => Math.max(0, prev - 1));
  }, []);

  useEffect(() => {
    if (!currentId) return;
    const timer = window.setTimeout(() => {
      setLoadedSlideId(currentId);
      setSeenSlideIds((prev) => new Set(prev).add(currentId));
      onMarkStorySeen(currentId, origin);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [currentId, origin, onMarkStorySeen]);

  useEffect(() => {
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
      else if (event.key === "ArrowLeft") goNext();
      else if (event.key === "ArrowRight") goPrev();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [goNext, goPrev, onClose]);

  if (!current) return null;

  const duration = slideDuration(current);
  const accent = contact.ringColor ?? "#7C3AED";
  const attachment = current.attachments?.[0];
  const bodyText =
    current.bodyParagraphs?.[0] ?? current.preview ?? current.subject;

  return (
    <motion.div
      className="m01-story-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.18 }}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <button
        type="button"
        className="m01-story-nav"
        onClick={goPrev}
        disabled={index === 0}
        aria-label="استوری قبلی"
        title="قبلی"
      >
        <ChevronRight size={20} strokeWidth={2.6} />
      </button>

      <motion.div
        className="m01-story-modal"
        style={{ "--story-accent": accent } as React.CSSProperties}
        initial={{ opacity: 0, scale: 0.94, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.96, y: 10 }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        role="dialog"
        aria-label={`استوری ${contact.name}`}
      >
        <div className="m01-story-head">
          <div className="m01-story-user">
            <div className="m01-story-avatar">
              <StoryRing
                segments={remaining}
                totalSegments={slides.length}
                color={accent}
              />
              <span className="m01-contact-letter">{contact.initials}</span>
              {(contact.isOnline ?? contact.online ?? false) && (
                <span className="m01-contact-presence m01-contact-presence--online" />
              )}
            </div>
            <div className="m01-story-identity">
              <span className="m01-story-name">{contact.name}</span>
              <span className="m01-story-meta">
                {contact.role} • {contact.email}
              </span>
            </div>
          </div>
          <button
            type="button"
            className="m01-story-close"
            onClick={onClose}
            aria-label="بستن استوری‌ها"
          >
            <X size={14} strokeWidth={2.6} />
            <span>بستن</span>
          </button>
        </div>

        <div className="m01-story-progress" aria-hidden="true">
          {slides.map((slide, slideIndex) => (
            <span
              key={slide.id}
              className={`m01-story-progress-seg ${
                slideIndex === index ? "is-current" : ""
              } ${slideIndex < index ? "is-done" : ""}`}
            >
              {slideIndex === index && isLoaded && (
                <span
                  key={`fill-${index}`}
                  className="m01-story-progress-fill"
                  style={{ animationDuration: `${duration}ms` }}
                  onAnimationEnd={goNext}
                />
              )}
            </span>
          ))}
        </div>

        <div className="m01-story-count" aria-live="polite">
          {faNumber(remaining)} استوری باقی‌مانده
        </div>

        {isLoaded ? (
          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={current.id}
              className="m01-story-slide"
              initial={{ opacity: 0, x: direction === "next" ? -64 : 64 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: direction === "next" ? 64 : -64 }}
              transition={{ duration: 0.26, ease: "easeOut" }}
            >
              <div className="m01-story-time-row">
                <Clock size={13} />
                <span>{current.timestamp}</span>
              </div>

              <span className="m01-story-chip">
                {current.categoryLabel}
                {current.isHighPriority ? " • اولویت بالا" : ""}
              </span>

              <h3 className="m01-story-subject">{current.subject}</h3>

              <p className="m01-story-body">{bodyText}</p>

              {attachment && (
                <span className="m01-story-attachment">
                  <Paperclip size={13} />
                  <span>
                    {attachment.name} ({attachment.size})
                  </span>
                </span>
              )}
            </motion.div>
          </AnimatePresence>
        ) : (
          <div className="m01-story-loading" role="status">
            در حال لود استوری...
          </div>
        )}

        <div className="m01-story-footer">
          <button
            type="button"
            className="m01-story-btn"
            onClick={() => onViewFullMessage(current.id)}
          >
            <Link2 size={14} />
            <span>مشاهده کامل پیام</span>
          </button>

          <div className="m01-story-footer-group">
            <button
              type="button"
              className="m01-story-btn"
              onClick={goNext}
              aria-label="استوری بعدی"
            >
              <ChevronLeft size={14} />
              <span>استوری بعدی</span>
            </button>
            <button
              type="button"
              className="m01-story-btn m01-story-btn--reply"
              onClick={() => onQuickReply(contact)}
            >
              <Mail size={14} />
              <span>پاسخ سریع</span>
            </button>
          </div>
        </div>
      </motion.div>

      <button
        type="button"
        className="m01-story-nav"
        onClick={goNext}
        aria-label="استوری بعدی"
        title="بعدی"
      >
        <ChevronLeft size={20} strokeWidth={2.6} />
      </button>
    </motion.div>
  );
};
