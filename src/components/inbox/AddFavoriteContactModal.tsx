import React, { useEffect, useMemo, useState } from "react";
import { Check, Search, Star, X } from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";
import { playUiButtonClick } from "../../utils/soundEffects";
import type { FavoriteContact } from "../../types/mail";

interface AddFavoriteContactModalProps {
  existingEmails: string[];
  isMuted?: boolean;
  onClose: () => void;
  onAdd: (contacts: FavoriteContact[]) => void;
}

interface ContactCandidate {
  id: string;
  name: string;
  email: string;
  department: string;
  letter: string;
  avatarBg: string;
  avatarColor: string;
}

const CONTACT_CANDIDATES: ContactCandidate[] = [
  {
    id: "p1",
    name: "رضا علی پناهی",
    email: "r.panahi@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ع",
    avatarBg: "#DCFCE7",
    avatarColor: "#166534",
  },
  {
    id: "p2",
    name: "محمد رضا قاسمی",
    email: "m.ghasemi@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "م",
    avatarBg: "#FEF3C7",
    avatarColor: "#92400E",
  },
  {
    id: "p3",
    name: "دکتر سعید حسینی",
    email: "s.hoseini@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "س",
    avatarBg: "#DBEAFE",
    avatarColor: "#1E40AF",
  },
  {
    id: "p4",
    name: "رضا فرهمند",
    email: "f.farahmand@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ف",
    avatarBg: "#FCE7F3",
    avatarColor: "#9D174D",
  },
  {
    id: "p5",
    name: "دکتر کیوان فرهادی",
    email: "k.ferhadi@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ک",
    avatarBg: "#EDE9FE",
    avatarColor: "#5B21B6",
  },
  {
    id: "p6",
    name: "مهندس سارا محمدی",
    email: "s.mohammadi@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "س",
    avatarBg: "#CCFBF1",
    avatarColor: "#0F766E",
  },
  {
    id: "p7",
    name: "علی اکبر نجفی",
    email: "a.najafi@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ن",
    avatarBg: "#FFEDD5",
    avatarColor: "#C2410C",
  },
  {
    id: "p8",
    name: "مریم اسدی",
    email: "m.asadi@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "ا",
    avatarBg: "#FCE7F3",
    avatarColor: "#BE185D",
  },
  {
    id: "p9",
    name: "دکتر حمید رضایی",
    email: "h.rezaei@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ر",
    avatarBg: "#DBEAFE",
    avatarColor: "#1D4ED8",
  },
  {
    id: "p10",
    name: "زهرا کریمی",
    email: "z.karimi@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ک",
    avatarBg: "#FEF9C3",
    avatarColor: "#A16207",
  },
  {
    id: "p11",
    name: "امیرحسین صادقی",
    email: "a.sadeghi@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "ص",
    avatarBg: "#DCFCE7",
    avatarColor: "#15803D",
  },
  {
    id: "p12",
    name: "نرگس شریفی",
    email: "n.sharifi@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "ش",
    avatarBg: "#EDE9FE",
    avatarColor: "#6D28D9",
  },
  {
    id: "p13",
    name: "دکتر مهدی توکلی",
    email: "m.tavakoli@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ت",
    avatarBg: "#CCFBF1",
    avatarColor: "#115E59",
  },
  {
    id: "p14",
    name: "فاطمه حسین‌زاده",
    email: "f.hosseinzadeh@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ح",
    avatarBg: "#FFEDD5",
    avatarColor: "#9A3412",
  },
  {
    id: "p15",
    name: "سینا عباسی",
    email: "a.abbasi@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "ع",
    avatarBg: "#DBEAFE",
    avatarColor: "#1E3A8A",
  },
  {
    id: "p16",
    name: "الهام رستمی",
    email: "e.rostami@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "ر",
    avatarBg: "#FCE7F3",
    avatarColor: "#9D174D",
  },
  {
    id: "p17",
    name: "پارسا نادری",
    email: "p.naderi@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ن",
    avatarBg: "#FEF3C7",
    avatarColor: "#B45309",
  },
  {
    id: "p18",
    name: "شیما قنبری",
    email: "sh.ghanbari@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ق",
    avatarBg: "#DCFCE7",
    avatarColor: "#166534",
  },
  {
    id: "p19",
    name: "دکتر فرزاد امینی",
    email: "f.amini@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "ا",
    avatarBg: "#EDE9FE",
    avatarColor: "#5B21B6",
  },
  {
    id: "p20",
    name: "لیلا موسوی",
    email: "l.mousavi@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "م",
    avatarBg: "#CCFBF1",
    avatarColor: "#0F766E",
  },
  {
    id: "p21",
    name: "بهنام کاظمی",
    email: "b.kazemi@ustmb.ac.ir",
    department: "گروه علوم و کامپیوتر",
    letter: "ک",
    avatarBg: "#FFEDD5",
    avatarColor: "#C2410C",
  },
  {
    id: "p22",
    name: "آتنا صالحی",
    email: "a.salehi@ustmb.ac.ir",
    department: "امور اداری",
    letter: "ص",
    avatarBg: "#DBEAFE",
    avatarColor: "#1E40AF",
  },
  {
    id: "p23",
    name: "دکتر یاسر ملکی",
    email: "y.maleki@ustmb.ac.ir",
    department: "مدیریت فناوری",
    letter: "م",
    avatarBg: "#FEF9C3",
    avatarColor: "#A16207",
  },
  {
    id: "p24",
    name: "رؤیا حیدری",
    email: "r.heydari@ustmb.ac.ir",
    department: "ندای اتفاقیات",
    letter: "ح",
    avatarBg: "#FCE7F3",
    avatarColor: "#BE185D",
  },
];

const DEFAULT_VISIBLE_CANDIDATES = 10;

const DEPARTMENT_PILLS = [
  { id: "admin", label: "اداری", bg: "#FEE2E2", color: "#B91C1C" },
  { id: "research", label: "پژوهشی", bg: "#DCFCE7", color: "#166534" },
  { id: "educational", label: "آموزشی", bg: "#FEF9C3", color: "#A16207" },
  { id: "student", label: "دانشجویی", bg: "#DBEAFE", color: "#1D4ED8" },
];

export const AddFavoriteContactModal: React.FC<AddFavoriteContactModalProps> = ({
  existingEmails,
  isMuted = false,
  onClose,
  onAdd,
}) => {
  const [search, setSearch] = useState("");
  const [selectedIds, setSelectedIds] = useState<string[]>([
    "p1",
    "p2",
  ]);
  const [activePills, setActivePills] = useState<string[]>([]);
  const [showAllRegistered, setShowAllRegistered] = useState(false);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      playActivitySound("section-close", isMuted);
      onClose();
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [isMuted, onClose]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const pool = showAllRegistered
      ? CONTACT_CANDIDATES
      : CONTACT_CANDIDATES.slice(0, DEFAULT_VISIBLE_CANDIDATES);
    if (!query) return pool;
    return pool.filter(
      (candidate) =>
        candidate.name.toLowerCase().includes(query) ||
        candidate.email.toLowerCase().includes(query) ||
        candidate.department.toLowerCase().includes(query),
    );
  }, [search, showAllRegistered]);

  const toggleSelected = (id: string) => {
    playUiButtonClick("default");
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const handleAdd = () => {
    const picked = CONTACT_CANDIDATES.filter(
      (candidate) =>
        selectedIds.includes(candidate.id) &&
        !existingEmails.includes(candidate.email),
    );
    if (picked.length === 0) {
      onClose();
      return;
    }
    playUiButtonClick("default");
    onAdd(
      picked.map((candidate, index) => ({
        id: `fav-${candidate.id}-${Date.now() + index}`,
        name: candidate.name,
        role: candidate.department,
        email: candidate.email,
        initials: candidate.email.charAt(0).toUpperCase(),
        badgeColor: candidate.avatarBg,
        badgeBg: candidate.avatarBg,
        ringColor: candidate.avatarColor,
        isOnline: true,
        online: true,
      })),
    );
  };

  return (
    <div
      className="m01-addcontact-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          playActivitySound("section-close", isMuted);
          onClose();
        }
      }}
    >
      <section className="m01-addcontact-panel" role="dialog" aria-modal="true">
        <header className="m01-addcontact-head">
          <div className="m01-addcontact-titles">
            <div className="m01-addcontact-title-row">
              <h2 className="m01-addcontact-title">افزودن مخاطب برگزیده</h2>
              <span className="m01-addcontact-star" aria-hidden="true">
                <Star size={14} fill="#111111" strokeWidth={0} />
              </span>
            </div>
            <p className="m01-addcontact-desc">
              افزودن مخاطب برگزیده برای دسترسی سریع و آسان به ارسال نامه مکاتبه
            </p>
          </div>
          <button
            type="button"
            className="m01-addcontact-close"
            aria-label="بستن"
            title="بستن"
            onClick={() => {
              playActivitySound("section-close", isMuted);
              onClose();
            }}
          >
            <X size={15} strokeWidth={2.6} />
          </button>
        </header>

        <div className="m01-addcontact-searches">
          <label className="m01-addcontact-search">
            <Search size={14} strokeWidth={2.4} />
            <input
              type="text"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="جستجوی مخاطب (نام، ایمیل یا شماره)"
            />
          </label>
          <label className="m01-addcontact-search">
            <Search size={14} strokeWidth={2.4} />
            <input
              type="text"
              placeholder="جستجو در لیست مکاتبات..."
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>
        </div>

        <div className="m01-addcontact-list m01-custom-scroll">
          {filtered.length === 0 && (
            <p className="m01-addcontact-empty">
              مخاطبی مطابق با عبارت جست‌وجو یافت نشد.
            </p>
          )}
          {filtered.map((candidate) => {
            const isSelected = selectedIds.includes(candidate.id);
            const alreadyAdded = existingEmails.includes(candidate.email);
            return (
              <button
                type="button"
                key={candidate.id}
                className={`m01-addcontact-person ${
                  isSelected ? "is-selected" : ""
                }`}
                onClick={() => toggleSelected(candidate.id)}
              >
                <span className="m01-addcontact-info">
                  <span
                    className="m01-addcontact-avatar"
                    style={{ backgroundColor: candidate.avatarBg, color: candidate.avatarColor }}
                  >
                    {candidate.letter}
                  </span>
                  <span className="m01-addcontact-texts">
                    <span className="m01-addcontact-name">
                      {candidate.name}
                      {alreadyAdded && <em>(افزوده‌شده)</em>}
                    </span>
                    <span className="m01-addcontact-email" dir="ltr">
                      {candidate.email}
                    </span>
                  </span>
                  <span className="m01-addcontact-dept">{candidate.department}</span>
                </span>
                <span
                  className={`m01-addcontact-check ${isSelected ? "is-checked" : ""}`}
                  aria-hidden="true"
                >
                  {isSelected && <Check size={12} strokeWidth={4} color="#FFFFFF" />}
                </span>
              </button>
            );
          })}
        </div>

        <div className="m01-addcontact-pills">
          {DEPARTMENT_PILLS.map((pill) => {
            const isActive = activePills.includes(pill.id);
            return (
              <button
                type="button"
                key={pill.id}
                className={`m01-addcontact-pill ${isActive ? "is-active" : ""}`}
                style={{
                  backgroundColor: isActive ? pill.bg : "var(--bg-surface)",
                  color: isActive ? pill.color : "var(--text-secondary)",
                }}
                onClick={() => {
                  playUiButtonClick("default");
                  setActivePills((prev) =>
                    prev.includes(pill.id)
                      ? prev.filter((item) => item !== pill.id)
                      : [...prev, pill.id],
                  );
                }}
              >
                {isActive && <Check size={11} strokeWidth={3.4} />}
                <span>{pill.label}</span>
              </button>
            );
          })}
        </div>

        <label className="m01-addcontact-exception">
          <input
            type="checkbox"
            checked={showAllRegistered}
            onChange={(event) => setShowAllRegistered(event.target.checked)}
          />
          <span>نمایش تمام افراد ثبت‌نام‌شده در سامانه</span>
        </label>

        <footer className="m01-addcontact-footer">
          <button
            type="button"
            className="m01-addcontact-cancel"
            onClick={() => {
              playActivitySound("section-close", isMuted);
              onClose();
            }}
          >
            انصراف
          </button>
          <button
            type="button"
            className="m01-addcontact-confirm"
            onClick={handleAdd}
          >
            <span>افزودن به برگزیده‌ها</span>
            <span className="m01-addcontact-confirm-plus">+</span>
          </button>
        </footer>
      </section>
    </div>
  );
};
