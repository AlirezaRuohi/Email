import React, { useEffect, useRef } from "react";
import { Search } from "lucide-react";

export interface AppHeaderProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onUiClick: () => void;
}

export const AppHeader: React.FC<AppHeaderProps> = ({
  searchQuery,
  onSearchChange,
  onUiClick,
}) => {
  const searchRef = useRef<HTMLInputElement | null>(null);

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

  return (
    <header className="m01-header m01-header--search">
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
          aria-label="جست‌وجو در پیام‌ها و مخاطبان"
        />
        <button type="submit" className="m01-search-btn">جست‌وجو</button>
      </form>
    </header>
  );
};
