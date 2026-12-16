import React, { useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Search, X } from "lucide-react";

export interface GlassSearchItem {
  value: string;
  label: string;
  description?: string;
  icon?: React.ReactNode;
  keywords?: string[];
}

export interface GlassSearchLayer {
  value: string;
  label: string;
  icon?: React.ReactNode;
  items: GlassSearchItem[];
  emptyLabel?: string;
}

interface GlassSearchProps {
  label: string;
  placeholder: string;
  layers: GlassSearchLayer[];
  onAction: (item: GlassSearchItem, layer: GlassSearchLayer) => void;
  onQueryChange?: (query: string) => void;
  inputRef?: React.MutableRefObject<HTMLInputElement | null>;
}

const normalize = (value: string) => value.toLocaleLowerCase().trim();

const rankItems = (items: GlassSearchItem[], query: string): GlassSearchItem[] => {
  const q = normalize(query);
  if (!q) return [];
  return items
    .map((item) => {
      const label = normalize(item.label);
      let score = 0;
      if (label.startsWith(q)) score = 4;
      else if (label.split(/\s+/).some((word) => word.startsWith(q))) score = 3;
      else if (label.includes(q)) score = 2;
      else if (item.keywords?.some((keyword) => normalize(keyword).includes(q))) score = 1;
      return { item, score };
    })
    .filter((entry) => entry.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((entry) => entry.item);
};

const EASE_OUT: [number, number, number, number] = [0.23, 1, 0.32, 1];

export const GlassSearch: React.FC<GlassSearchProps> = ({
  label,
  placeholder,
  layers,
  onAction,
  onQueryChange,
  inputRef,
}) => {
  const [query, setQuery] = useState("");
  const [activeLayer, setActiveLayer] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isIdle, setIsIdle] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const internalRef = useRef<HTMLInputElement | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const fieldRef = inputRef ?? internalRef;

  const layer = layers.find((entry) => entry.value === activeLayer) ?? null;

  const results = useMemo(() => {
    const source = layer ? layer.items : layers.flatMap((entry) => entry.items);
    return rankItems(source, query);
  }, [layers, layer, query]);

  const updateQuery = (next: string) => {
    setQuery(next);
    setHighlight(0);
    setIsIdle(false);
    clearTimeout(idleTimer.current);
    onQueryChange?.(next);
  };

  const choose = (item: GlassSearchItem, sourceLayer: GlassSearchLayer) => {
    onAction(item, sourceLayer);
    updateQuery("");
    setActiveLayer(null);
    setIsOpen(false);
    setIsIdle(false);
    fieldRef.current?.blur();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!results.length) return;
      setHighlight((prev) => {
        const delta = event.key === "ArrowDown" ? 1 : -1;
        return (prev + delta + results.length) % results.length;
      });
      return;
    }
    if (event.key === "Enter") {
      const entry = results[highlight];
      const sourceLayer = layer ?? layers.find((candidate) => candidate.items.includes(entry));
      if (entry && sourceLayer) choose(entry, sourceLayer);
      return;
    }
    if (event.key === "Backspace" && !query && activeLayer) {
      event.preventDefault();
      setActiveLayer(null);
      return;
    }
    if (event.key === "Escape") {
      if (query) {
        updateQuery("");
      } else {
        setIsOpen(false);
        setIsIdle(false);
        fieldRef.current?.blur();
      }
    }
  };

  const showDroplets = isIdle && !query && !activeLayer;

  return (
    <div className="m01-gsearch" role="search">
      <div className={`m01-gsearch-field ${isOpen ? "is-open" : ""}`}>
        <Search size={16} className="m01-gsearch-icon" aria-hidden="true" />
        {activeLayer && layer && (
          <button
            type="button"
            className="m01-gsearch-layer-chip"
            onClick={() => setActiveLayer(null)}
            title="حذف فیلتر لایه"
          >
            {layer.label}
            <X size={11} />
          </button>
        )}
        <input
          ref={fieldRef}
          type="text"
          value={query}
          onChange={(event) => updateQuery(event.target.value)}
          onFocus={() => {
            setIsOpen(true);
            clearTimeout(idleTimer.current);
            idleTimer.current = setTimeout(() => setIsIdle(true), 350);
          }}
          onBlur={() => {
            clearTimeout(idleTimer.current);
            setIsIdle(false);
            setTimeout(() => setIsOpen(false), 120);
          }}
          onKeyDown={handleKeyDown}
          placeholder={activeLayer && layer ? `جست‌وجو در ${layer.label}...` : placeholder}
          aria-label={label}
          aria-expanded={isOpen && (results.length > 0 || showDroplets)}
          role="combobox"
          aria-controls="m01-gsearch-results"
          autoComplete="off"
        />
        {query && (
          <button
            type="button"
            className="m01-gsearch-clear"
            aria-label="پاک کردن جست‌وجو"
            onClick={() => {
              updateQuery("");
              fieldRef.current?.focus();
            }}
          >
            <X size={13} />
          </button>
        )}
      </div>

      <AnimatePresence>
        {isOpen && showDroplets && (
          <motion.div
            key="droplets"
            className="m01-gsearch-droplets"
            initial="hidden"
            animate="visible"
            exit={{ opacity: 0, scale: 0.9, y: -4, transition: { duration: 0.14, ease: EASE_OUT } }}
            variants={{ visible: { transition: { staggerChildren: 0.05 } } }}
          >
            {layers.slice(0, 4).map((entry) => (
              <motion.button
                key={entry.value}
                type="button"
                className="m01-gsearch-droplet"
                variants={{
                  hidden: { opacity: 0, scale: 0.4, filter: "blur(4px)" },
                  visible: { opacity: 1, scale: 1, filter: "blur(0px)" },
                }}
                transition={{ type: "spring", stiffness: 480, damping: 26 }}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => {
                  setActiveLayer(entry.value);
                  setIsIdle(false);
                  fieldRef.current?.focus();
                }}
              >
                <span className="m01-gsearch-droplet-icon">{entry.icon}</span>
                <span>{entry.label}</span>
              </motion.button>
            ))}
          </motion.div>
        )}

        {isOpen && !!query && results.length > 0 && (
          <motion.div
            key="results"
            id="m01-gsearch-results"
            className="m01-gsearch-results"
            role="listbox"
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0, transition: { duration: 0.18, ease: EASE_OUT } }}
            transition={{ type: "spring", stiffness: 420, damping: 34 }}
          >
            {layers.map((entry) => {
              if (activeLayer && entry.value !== activeLayer) return null;
              const layerResults = rankItems(entry.items, query);
              if (!layerResults.length) return null;
              return (
                <div key={entry.value} className="m01-gsearch-group">
                  {!activeLayer && (
                    <div className="m01-gsearch-group-label">
                      {entry.icon}
                      <span>{entry.label}</span>
                    </div>
                  )}
                  {layerResults.map((item) => {
                    const flatIndex = results.indexOf(item);
                    return (
                      <motion.button
                        key={`${entry.value}:${item.value}`}
                        type="button"
                        role="option"
                        aria-selected={flatIndex === highlight}
                        className={`m01-gsearch-item ${flatIndex === highlight ? "is-active" : ""}`}
                        initial={{ opacity: 0, y: 4, filter: "blur(3px)" }}
                        animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                        transition={{ duration: 0.18, ease: EASE_OUT }}
                        onMouseDown={(event) => event.preventDefault()}
                        onMouseEnter={() => setHighlight(flatIndex)}
                        onClick={() => choose(item, entry)}
                      >
                        {item.icon && <span className="m01-gsearch-item-icon">{item.icon}</span>}
                        <span className="m01-gsearch-item-texts">
                          <span className="m01-gsearch-item-label">{item.label}</span>
                          {item.description && (
                            <span className="m01-gsearch-item-desc">{item.description}</span>
                          )}
                        </span>
                      </motion.button>
                    );
                  })}
                </div>
              );
            })}
          </motion.div>
        )}

        {isOpen && !!query && results.length === 0 && (
          <motion.div
            key="empty"
            className="m01-gsearch-empty"
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
          >
            <span className="m01-gsearch-empty-title">
              {layer?.emptyLabel ?? "در نامه‌ها، مخاطبان و پوشه‌ها نتیجه‌ای"} پیدا نشد
            </span>
            <span className="m01-gsearch-empty-hint">
              عبارت جست‌وجو: «{query}» — املای آن را بررسی کنید یا عبارت کوتاه‌تری بنویسید
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
