import React, { useEffect, useRef, useState } from "react";
import {
  Search,
  Bell,
  Moon,
  Sun,
  Volume2,
  VolumeX,
  ShieldCheck,
} from "lucide-react";
import { FlyingPigeon } from "./FlyingPigeon";

export interface AppHeaderProps {
  userName: string;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  isNightShift: boolean;
  onToggleNightShift: () => void;
  isMuted: boolean;
  onToggleMute: () => void;
  onUiClick: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  userName,
  searchQuery,
  onSearchChange,
  isNightShift,
  onToggleNightShift,
  isMuted,
  onToggleMute,
  onUiClick,
}) => {
  const searchRef = useRef<HTMLInputElement | null>(null);
  const [logoError, setLogoError] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const userInitials = userName.trim().slice(0, 2) || "مح";

  return (
    <header className="m01-header">
      <FlyingPigeon />

      {/* راست: لوگوی دانشگاه و عنوان سامانه */}
      <div className="m01-header-brand">
        <div className="m01-brand-emblem">
          {!logoError ? (
            <img
              src="/images/telegraph/logo.png"
              alt="لوگوی دانشگاه علوم و فنون مازندران"
              className="m01-brand-logo-img"
              onError={() => setLogoError(true)}
            />
          ) : (
            <ShieldCheck size={20} color="#2563EB" />
          )}
        </div>
        <div className="m01-brand-texts">
          <h1 className="m01-brand-title">دانشگاه علوم و فنون مازندران</h1>
          <span dir="ltr" className="m01-brand-sub">
            USTMB . Mazandaran University of Science and Technology
          </span>
        </div>
      </div>

      {/* وسط: نوار جست‌وجو */}
      <form
        className="m01-header-search"
        onSubmit={(e) => {
          e.preventDefault();
          onUiClick();
          searchRef.current?.focus();
        }}
      >
        <Search size={16} className="m01-search-icon" />
        <input
          ref={searchRef}
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="جست‌وجو در پیام‌ها و مخاطبان... [⌘K]"
          className="m01-search-input"
        />
        <button type="submit" className="m01-search-btn">
          جست‌وجو
        </button>
      </form>

      {/* چپ: کنترل‌های صدا، تم شب/روز، اعلان و حساب کاربری */}
      <div className="m01-header-actions">
        <button
          type="button"
          onClick={onToggleMute}
          title={isMuted ? "روشن کردن صدا" : "قطع صدا"}
          aria-label={isMuted ? "روشن کردن صدا" : "قطع صدا"}
          className={`m01-icon-btn ${isMuted ? "m01-icon-btn--muted" : ""}`}
        >
          {isMuted ? <VolumeX size={16} /> : <Volume2 size={16} />}
        </button>

        <button
          type="button"
          onClick={() => {
            onUiClick();
            onToggleNightShift();
          }}
          title={isNightShift ? "حالت روز" : "حالت شب"}
          aria-label={isNightShift ? "حالت روز" : "حالت شب"}
          className="m01-icon-btn"
        >
          {isNightShift ? <Sun size={16} /> : <Moon size={16} />}
        </button>

        <button
          type="button"
          onClick={onUiClick}
          title="اعلان‌ها"
          aria-label="اعلان‌ها"
          className="m01-icon-btn"
        >
          <Bell size={16} />
          <span className="m01-bell-dot" />
        </button>

        <div className="m01-user-pill">
          <span className="m01-user-avatar">{userInitials}</span>
          <span className="m01-user-name">{userName}</span>
        </div>
      </div>
    </header>
  );
};