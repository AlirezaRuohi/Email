import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import {
  CalendarDays,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  X,
} from "lucide-react";
import {
  formatPersianCalendarDay,
  formatPersianDate,
  formatPersianTime,
  getAdjacentPersianMonth,
  getInitialScheduledDate,
  getPersianCalendarMonth,
  type ComposeSchedule,
  type ComposeScheduleValue,
} from "./composeSchedule";

interface ComposeSchedulePickerProps {
  schedule: ComposeSchedule;
  scheduledAt?: string;
  onChange: (value: ComposeScheduleValue) => void;
  onOpenChange: (open: boolean) => void;
}

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const TIME_OPTIONS = Array.from({ length: 48 }, (_, index) => {
  const hour = Math.floor(index / 2);
  const minute = (index % 2) * 30;
  return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
});

type ScheduleDropdownPosition = {
  top: number;
  left: number;
  width: number;
  maxHeight: number;
};

const getDropdownPosition = (
  anchor: HTMLButtonElement | null,
  kind: "calendar" | "time",
): ScheduleDropdownPosition | null => {
  if (!anchor || typeof window === "undefined") return null;

  const bounds = anchor.getBoundingClientRect();
  const width = Math.min(
    kind === "calendar" ? 340 : 240,
    window.innerWidth - 24,
  );
  const preferredHeight = kind === "calendar" ? 280 : 220;
  const spaceBelow = window.innerHeight - bounds.bottom - 12;
  const spaceAbove = bounds.top - 12;
  const opensBelow =
    spaceBelow >= preferredHeight || spaceBelow >= spaceAbove;
  const maxHeight = Math.max(
    140,
    Math.min(preferredHeight, opensBelow ? spaceBelow : spaceAbove),
  );
  const top = opensBelow
    ? bounds.bottom + 8
    : Math.max(12, bounds.top - maxHeight - 8);
  const left = Math.max(
    12,
    Math.min(bounds.right - width, window.innerWidth - width - 12),
  );

  return {
    top: top + window.scrollY,
    left: left + window.scrollX,
    width,
    maxHeight,
  };
};

const sameLocalDay = (first: Date, second: Date) =>
  first.getFullYear() === second.getFullYear() &&
  first.getMonth() === second.getMonth() &&
  first.getDate() === second.getDate();

const startOfDay = (date: Date) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate());

const setDatePart = (date: Date, selectedDate: Date) => {
  const next = new Date(date);
  next.setFullYear(
    selectedDate.getFullYear(),
    selectedDate.getMonth(),
    selectedDate.getDate(),
  );
  return next;
};

const setTimePart = (date: Date, time: string) => {
  const [hours, minutes] = time.split(":").map(Number);
  const next = new Date(date);
  next.setHours(hours, minutes, 0, 0);
  return next;
};

export const ComposeSchedulePicker = ({
  schedule,
  scheduledAt,
  onChange,
  onOpenChange,
}: ComposeSchedulePickerProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const dateTriggerRef = useRef<HTMLButtonElement>(null);
  const timeTriggerRef = useRef<HTMLButtonElement>(null);
  const calendarDropdownRef = useRef<HTMLDivElement>(null);
  const timeDropdownRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [isTimeOpen, setIsTimeOpen] = useState(false);
  const [isNightMode, setIsNightMode] = useState(false);
  const [calendarPosition, setCalendarPosition] =
    useState<ScheduleDropdownPosition | null>(null);
  const [timePosition, setTimePosition] =
    useState<ScheduleDropdownPosition | null>(null);
  const [selectedAt, setSelectedAt] = useState(() =>
    getInitialScheduledDate(schedule, scheduledAt),
  );
  const [calendarMonth, setCalendarMonth] = useState(() =>
    getInitialScheduledDate(schedule, scheduledAt),
  );
  const prefersReducedMotion = useReducedMotion();
  const calendar = getPersianCalendarMonth(calendarMonth);
  const now = new Date();
  const isSelectedTimeValid = selectedAt.getTime() > now.getTime();
  const triggerLabel =
    schedule === "now"
      ? "ارسال فوری"
      : schedule === "end-of-day"
        ? "انتهای وقت اداری امروز"
        : schedule === "next-week"
          ? "شنبه هفته آینده، ۰۸:۰۰"
          : `${formatPersianDate(selectedAt)}، ${formatPersianTime(selectedAt)}`;

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target) &&
        !calendarDropdownRef.current?.contains(event.target) &&
        !timeDropdownRef.current?.contains(event.target)
      ) {
        setIsOpen(false);
        onOpenChange(false);
        setIsCalendarOpen(false);
        setIsTimeOpen(false);
        setCalendarPosition(null);
        setTimePosition(null);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (isCalendarOpen) {
        setIsCalendarOpen(false);
        setCalendarPosition(null);
      } else if (isTimeOpen) {
        setIsTimeOpen(false);
        setTimePosition(null);
      } else {
        setIsOpen(false);
        onOpenChange(false);
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCalendarOpen, isOpen, isTimeOpen, onOpenChange]);

  useEffect(() => {
    if (!isCalendarOpen && !isTimeOpen) return;

    const updateDropdownPosition = () => {
      if (isCalendarOpen) {
        setCalendarPosition(
          getDropdownPosition(dateTriggerRef.current, "calendar"),
        );
      }
      if (isTimeOpen) {
        setTimePosition(getDropdownPosition(timeTriggerRef.current, "time"));
      }
    };

    window.addEventListener("resize", updateDropdownPosition);
    document.addEventListener("scroll", updateDropdownPosition, true);
    return () => {
      window.removeEventListener("resize", updateDropdownPosition);
      document.removeEventListener("scroll", updateDropdownPosition, true);
    };
  }, [isCalendarOpen, isTimeOpen]);

  const closePicker = () => {
    setIsOpen(false);
    onOpenChange(false);
    setIsCalendarOpen(false);
    setIsTimeOpen(false);
    setCalendarPosition(null);
    setTimePosition(null);
  };

  const setPickerOpen = (open: boolean) => {
    setIsOpen(open);
    onOpenChange(open);
    if (open) {
      setIsNightMode(!!rootRef.current?.closest(".utl-night"));
    }
  };

  const choosePreset = (value: ComposeScheduleValue) => {
    const date = getInitialScheduledDate(value.schedule, value.scheduledAt);
    setSelectedAt(date);
    setCalendarMonth(date);
    onChange({
      ...value,
      scheduledAt: value.schedule === "custom" ? value.scheduledAt : undefined,
    });
    closePicker();
  };

  const applyCustomSchedule = () => {
    if (!isSelectedTimeValid) return;
    onChange({
      schedule: "custom",
      scheduledAt: selectedAt.toISOString(),
    });
    closePicker();
  };

  const selectDate = (date: Date) => {
    setSelectedAt((current) => setDatePart(current, date));
    setIsCalendarOpen(false);
    setCalendarPosition(null);
  };

  const selectTime = (time: string) => {
    setSelectedAt((current) => setTimePart(current, time));
    setIsTimeOpen(false);
    setTimePosition(null);
  };

  const calendarDropdown = (
    <motion.div
      id="m01-schedule-calendar"
      className="m01-schedule-calendar"
      role="dialog"
      aria-label="انتخاب تاریخ"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
    >
      <div className="m01-schedule-calendar-head">
        <button
          type="button"
          onClick={() =>
            setCalendarMonth((month) => getAdjacentPersianMonth(month, -1))
          }
          aria-label="ماه قبل"
        >
          <ChevronRight size={17} />
        </button>
        <strong>{calendar.label}</strong>
        <button
          type="button"
          onClick={() =>
            setCalendarMonth((month) => getAdjacentPersianMonth(month, 1))
          }
          aria-label="ماه بعد"
        >
          <ChevronLeft size={17} />
        </button>
      </div>
      <div className="m01-schedule-calendar-grid">
        {WEEKDAYS.map((day, index) => (
          <span
            key={`${day}-${index}`}
            className="m01-schedule-weekday"
            aria-hidden="true"
          >
            {day}
          </span>
        ))}
        {calendar.days.map((date) => {
          const isInMonth = calendar.monthDays.some(
            (monthDay) =>
              monthDay.getTime() ===
              new Date(
                date.getFullYear(),
                date.getMonth(),
                date.getDate(),
              ).getTime(),
          );
          const isPast =
            startOfDay(date).getTime() < startOfDay(now).getTime();
          const isSelected = sameLocalDay(date, selectedAt);
          return (
            <button
              key={date.toISOString()}
              type="button"
              className={[
                "m01-schedule-calendar-day",
                isInMonth ? "" : "is-outside",
                isSelected ? "is-selected" : "",
              ]
                .filter(Boolean)
                .join(" ")}
              onClick={() => selectDate(date)}
              disabled={!isInMonth || isPast}
              aria-label={formatPersianDate(date)}
              aria-pressed={isSelected}
            >
              {formatPersianCalendarDay(date)}
            </button>
          );
        })}
      </div>
    </motion.div>
  );

  const timeDropdown = (
    <motion.div
      id="m01-schedule-time-list"
      className="m01-schedule-time-list"
      role="listbox"
      aria-label="انتخاب ساعت"
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 4 }}
      transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
    >
      {TIME_OPTIONS.map((time) => {
        const [hours, minutes] = time.split(":").map(Number);
        const optionDate = new Date(selectedAt);
        optionDate.setHours(hours, minutes, 0, 0);
        const isPast =
          optionDate.getTime() <= now.getTime() &&
          sameLocalDay(selectedAt, now);
        const isSelected =
          selectedAt.getHours() === hours &&
          selectedAt.getMinutes() === minutes;
        return (
          <button
            key={time}
            type="button"
            role="option"
            aria-selected={isSelected}
            className={isSelected ? "is-selected" : ""}
            disabled={isPast}
            onClick={() => selectTime(time)}
          >
            <span>{formatPersianTime(optionDate)}</span>
            {isSelected && <Check size={14} aria-hidden="true" />}
          </button>
        );
      })}
    </motion.div>
  );

  return (
    <>
      <div
        ref={rootRef}
        className="m01-compose-schedule m01-compose-menu-anchor m01-schedule-picker"
        dir="rtl"
      >
      <button
        type="button"
        className="m01-compose-schedule-trigger"
        onClick={() => {
          setPickerOpen(!isOpen);
          setIsCalendarOpen(false);
          setIsTimeOpen(false);
          setCalendarPosition(null);
          setTimePosition(null);
        }}
        aria-label={`زمان ارسال: ${triggerLabel}`}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        aria-controls="m01-schedule-popover"
      >
        <CalendarDays size={15} aria-hidden="true" />
        <span>{triggerLabel}</span>
        <ChevronDown size={14} aria-hidden="true" />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div
            id="m01-schedule-popover"
            className="m01-schedule-popover"
            role="dialog"
            aria-label="زمان‌بندی ارسال"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
          >
            <header className="m01-schedule-popover-head">
              <span className="m01-schedule-popover-icon" aria-hidden="true">
                <CalendarDays size={16} />
              </span>
              <div>
                <strong>زمان‌بندی ارسال</strong>
                <small>تاریخ و ساعت دلخواه را انتخاب کنید</small>
              </div>
              <button
                type="button"
                className="m01-schedule-close"
                onClick={closePicker}
                aria-label="بستن زمان‌بندی"
              >
                <X size={16} />
              </button>
            </header>

            <div className="m01-schedule-fields">
              <div className="m01-schedule-field m01-schedule-date-field">
                <span className="m01-schedule-field-label">تاریخ</span>
                <button
                  ref={dateTriggerRef}
                  type="button"
                  className="m01-schedule-select"
                  onClick={() => {
                    const nextOpen = !isCalendarOpen;
                    if (nextOpen) {
                      setCalendarMonth(selectedAt);
                      setIsNightMode(!!rootRef.current?.closest(".utl-night"));
                      setCalendarPosition(
                        getDropdownPosition(dateTriggerRef.current, "calendar"),
                      );
                    } else {
                      setCalendarPosition(null);
                    }
                    setIsCalendarOpen(nextOpen);
                    setIsTimeOpen(false);
                    setTimePosition(null);
                  }}
                  aria-expanded={isCalendarOpen}
                  aria-haspopup="dialog"
                  aria-controls="m01-schedule-calendar"
                  aria-label={`انتخاب تاریخ، ${formatPersianDate(selectedAt)}`}
                >
                  <span>{formatPersianDate(selectedAt)}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="m01-schedule-field m01-schedule-time-field">
                <span className="m01-schedule-field-label">ساعت</span>
                <button
                  ref={timeTriggerRef}
                  type="button"
                  className="m01-schedule-select"
                  onClick={() => {
                    const nextOpen = !isTimeOpen;
                    if (nextOpen) {
                      setIsNightMode(!!rootRef.current?.closest(".utl-night"));
                      setTimePosition(
                        getDropdownPosition(timeTriggerRef.current, "time"),
                      );
                    } else {
                      setTimePosition(null);
                    }
                    setIsTimeOpen(nextOpen);
                    setIsCalendarOpen(false);
                    setCalendarPosition(null);
                  }}
                  aria-expanded={isTimeOpen}
                  aria-haspopup="listbox"
                  aria-controls="m01-schedule-time-list"
                  aria-label={`انتخاب ساعت، ${formatPersianTime(selectedAt)}`}
                >
                  <span>{formatPersianTime(selectedAt)}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="m01-schedule-shortcuts" aria-label="زمان‌های پیشنهادی">
              <span>پیشنهادها</span>
              <button
                type="button"
                onClick={() =>
                  choosePreset({
                    schedule: "end-of-day",
                  })
                }
              >
                انتهای وقت امروز
              </button>
              <button
                type="button"
                onClick={() =>
                  choosePreset({
                    schedule: "next-week",
                  })
                }
              >
                شنبه آینده، ۰۸:۰۰
              </button>
            </div>

            <div className="m01-schedule-summary">
              <Clock3 size={14} aria-hidden="true" />
              <span>
                ارسال در {formatPersianDate(selectedAt)}، ساعت{" "}
                {formatPersianTime(selectedAt)}
              </span>
            </div>

            <footer className="m01-schedule-popover-actions">
              <button
                type="button"
                className="m01-schedule-now"
                onClick={() => choosePreset({ schedule: "now" })}
              >
                ارسال فوری
              </button>
              <button
                type="button"
                className="m01-schedule-apply"
                onClick={applyCustomSchedule}
                disabled={!isSelectedTimeValid}
              >
                <CalendarDays size={15} aria-hidden="true" />
                ثبت زمان‌بندی
              </button>
            </footer>
          </motion.div>
        )}
      </AnimatePresence>
      </div>
      {typeof document !== "undefined" &&
        createPortal(
          <>
            <AnimatePresence>
              {isCalendarOpen && calendarPosition && (
                <motion.div
                  ref={calendarDropdownRef}
                  className={`m01-schedule-dropdown-portal ${isNightMode ? "utl-night" : ""}`}
                  style={{
                    top: calendarPosition.top,
                    left: calendarPosition.left,
                    width: calendarPosition.width,
                    maxHeight: calendarPosition.maxHeight,
                    zIndex: 1200,
                  }}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                >
                  {calendarDropdown}
                </motion.div>
              )}
            </AnimatePresence>
            <AnimatePresence>
              {isTimeOpen && timePosition && (
                <motion.div
                  ref={timeDropdownRef}
                  className={`m01-schedule-dropdown-portal ${isNightMode ? "utl-night" : ""}`}
                  style={{
                    top: timePosition.top,
                    left: timePosition.left,
                    width: timePosition.width,
                    maxHeight: timePosition.maxHeight,
                    zIndex: 1200,
                  }}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 4 }}
                  transition={{ duration: prefersReducedMotion ? 0 : 0.14 }}
                >
                  {timeDropdown}
                </motion.div>
              )}
            </AnimatePresence>
          </>,
          document.body,
        )}
    </>
  );
};
