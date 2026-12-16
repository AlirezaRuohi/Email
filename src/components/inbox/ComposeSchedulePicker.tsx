import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { KeyboardEvent as ReactKeyboardEvent } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  X,
} from "lucide-react";
import { playActivitySound } from "../../utils/soundEffects";
import {
  formatPersianCalendarDay,
  formatPersianDate,
  formatPersianTime,
  getAdjacentPersianMonth,
  getInitialScheduledDate,
  getPersianCalendarMonth,
  parseTimeInput,
  toLatinDigits,
  type ComposeSchedule,
  type ComposeScheduleValue,
} from "./composeSchedule";

interface ComposeSchedulePickerProps {
  schedule: ComposeSchedule;
  scheduledAt?: string;
  onChange: (value: ComposeScheduleValue) => void;
  onOpenChange: (open: boolean) => void;
  isMuted?: boolean;
}

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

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

const setTimePart = (date: Date, hours: number, minutes: number) => {
  const next = new Date(date);
  next.setHours(hours, minutes, 0, 0);
  return next;
};

export const ComposeSchedulePicker = ({
  schedule,
  scheduledAt,
  onChange,
  onOpenChange,
  isMuted = false,
}: ComposeSchedulePickerProps) => {
  const rootRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [timeDraft, setTimeDraft] = useState<string>(() =>
    toLatinDigits(formatPersianTime(getInitialScheduledDate(schedule, scheduledAt))),
  );
  const [isTimeValid, setIsTimeValid] = useState(true);
  const [selectedAt, setSelectedAt] = useState(() =>
    getInitialScheduledDate(schedule, scheduledAt),
  );
  const [calendarMonth, setCalendarMonth] = useState(() =>
    getInitialScheduledDate(schedule, scheduledAt),
  );
  const [checkedAt, setCheckedAt] = useState(0);
  const prefersReducedMotion = useReducedMotion();
  const calendar = useMemo(
    () => getPersianCalendarMonth(calendarMonth),
    [calendarMonth],
  );
  const isSelectedTimeValid = selectedAt.getTime() > checkedAt;
  const triggerLabel =
    schedule === "now"
      ? "ارسال فوری"
      : schedule === "end-of-day"
        ? "انتهای وقت اداری امروز"
        : schedule === "next-week"
          ? "شنبه هفته آینده، ۰۸:۰۰"
          : `${formatPersianDate(selectedAt)}، ${formatPersianTime(selectedAt)}`;

  const sound = useCallback(
    (activity: Parameters<typeof playActivitySound>[0]) =>
      playActivitySound(activity, isMuted),
    [isMuted],
  );

  const closePicker = useCallback(() => {
    setIsOpen(false);
    onOpenChange(false);
    setIsCalendarOpen(false);
  }, [onOpenChange]);

  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !rootRef.current?.contains(event.target)
      ) {
        closePicker();
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      event.stopPropagation();
      if (isCalendarOpen) {
        setIsCalendarOpen(false);
      } else {
        closePicker();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [closePicker, isCalendarOpen, isOpen]);

  const openPicker = () => {
    setIsOpen(true);
    onOpenChange(true);
    setCheckedAt(Date.now());
    setIsCalendarOpen(false);
    setTimeDraft(toLatinDigits(formatPersianTime(selectedAt)));
    setIsTimeValid(true);
  };

  const choosePreset = (value: ComposeScheduleValue) => {
    sound("select-card");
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
    sound("tab-switch");
    onChange({
      schedule: "custom",
      scheduledAt: selectedAt.toISOString(),
    });
    closePicker();
  };

  const selectDate = (date: Date) => {
    sound("select-card");
    setSelectedAt((current) => setDatePart(current, date));
    setCalendarMonth(date);
    setIsCalendarOpen(false);
  };

  const commitTime = (raw: string) => {
    const parsed = parseTimeInput(raw);
    if (!parsed) {
      setIsTimeValid(false);
      setTimeDraft(toLatinDigits(formatPersianTime(selectedAt)));
      return;
    }
    setIsTimeValid(true);
    setTimeDraft(
      `${String(parsed.hours).padStart(2, "0")}:${String(parsed.minutes).padStart(2, "0")}`,
    );
    setSelectedAt((current) => setTimePart(current, parsed.hours, parsed.minutes));
  };

  const handleTimeKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
    event.preventDefault();
    const step = event.key === "ArrowUp" ? 5 : -5;
    const next = new Date(selectedAt);
    next.setMinutes(next.getMinutes() + step);
    const hours = next.getHours();
    const minutes = next.getMinutes();
    setTimeDraft(`${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`);
    setIsTimeValid(true);
    setSelectedAt((current) => setTimePart(current, hours, minutes));
  };

  const today = startOfDay(new Date());

  return (
    <div
      ref={rootRef}
      className="m01-compose-schedule m01-compose-menu-anchor m01-schedule-picker"
      dir="rtl"
    >
      <button
        type="button"
        className="m01-compose-schedule-trigger"
        onClick={() => {
          if (isOpen) {
            sound("section-close");
            closePicker();
          } else {
            sound("section-open");
            openPicker();
          }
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
                onClick={() => {
                  sound("section-close");
                  closePicker();
                }}
                aria-label="بستن زمان‌بندی"
              >
                <X size={16} />
              </button>
            </header>

            <div className="m01-schedule-fields">
              <div className="m01-schedule-field m01-schedule-date-field">
                <span className="m01-schedule-field-label">تاریخ</span>
                <button
                  type="button"
                  className="m01-schedule-select"
                  onClick={() => {
                    const nextOpen = !isCalendarOpen;
                    sound(nextOpen ? "section-open" : "section-close");
                    if (nextOpen) setCalendarMonth(selectedAt);
                    setIsCalendarOpen(nextOpen);
                  }}
                  aria-expanded={isCalendarOpen}
                  aria-label={`انتخاب تاریخ، ${formatPersianDate(selectedAt)}`}
                >
                  <span>{formatPersianDate(selectedAt)}</span>
                  <ChevronDown size={15} aria-hidden="true" />
                </button>
              </div>

              <div className="m01-schedule-field m01-schedule-time-field">
                <span className="m01-schedule-field-label">ساعت</span>
                <div
                  className={`m01-schedule-time-input ${isTimeValid ? "" : "is-invalid"}`}
                >
                  <Clock3 size={14} aria-hidden="true" />
                  <input
                    type="text"
                    inputMode="numeric"
                    dir="ltr"
                    value={timeDraft}
                    onChange={(event) => {
                      setTimeDraft(event.target.value);
                      setIsTimeValid(true);
                    }}
                    onKeyDown={handleTimeKeyDown}
                    onBlur={(event) => commitTime(event.target.value)}
                    placeholder="08:30"
                    aria-invalid={!isTimeValid}
                    aria-label="ساعت ارسال؛ مثل 8:30 یا 14:00. با کلیدهای بالا و پایین هم می‌توانید تغییر دهید"
                  />
                </div>
              </div>
            </div>
            <AnimatePresence initial={false}>
              {!isTimeValid && (
                <motion.p
                  className="m01-schedule-time-error"
                  role="alert"
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: "auto" }}
                  exit={{ opacity: 0, height: 0 }}
                >
                  ساعت معتبر نیست — مثلا 8:30 یا 14:00 وارد کنید.
                </motion.p>
              )}
            </AnimatePresence>

            <AnimatePresence initial={false}>
              {isCalendarOpen && (
                <motion.div
                  className="m01-schedule-calendar"
                  role="grid"
                  aria-label="انتخاب تاریخ"
                  initial={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
                  }
                  animate={
                    prefersReducedMotion
                      ? { opacity: 1 }
                      : { opacity: 1, height: "auto" }
                  }
                  exit={
                    prefersReducedMotion ? { opacity: 0 } : { opacity: 0, height: 0 }
                  }
                  transition={{ duration: prefersReducedMotion ? 0 : 0.18 }}
                  style={{ overflow: "hidden" }}
                >
                  <div className="m01-schedule-calendar-head">
                    <button
                      type="button"
                      onClick={() => {
                        sound("nav-switch");
                        setCalendarMonth((month) =>
                          getAdjacentPersianMonth(month, -1),
                        );
                      }}
                      aria-label="ماه قبل"
                    >
                      <ChevronRight size={17} />
                    </button>
                    <strong>{calendar.label}</strong>
                    <button
                      type="button"
                      onClick={() => {
                        sound("nav-switch");
                        setCalendarMonth((month) =>
                          getAdjacentPersianMonth(month, 1),
                        );
                      }}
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
                      const isPast = startOfDay(date).getTime() < today.getTime();
                      const isInMonth = calendar.monthDays.some(
                        (monthDay) => monthDay.getTime() === date.getTime(),
                      );
                      const isSelected = sameLocalDay(date, selectedAt);
                      return (
                        <button
                          key={date.toISOString()}
                          type="button"
                          role="gridcell"
                          className={[
                            "m01-schedule-calendar-day",
                            isInMonth ? "" : "is-outside",
                            isSelected ? "is-selected" : "",
                          ]
                            .filter(Boolean)
                            .join(" ")}
                          onClick={() => selectDate(date)}
                          disabled={isPast}
                          aria-label={formatPersianDate(date)}
                          aria-pressed={isSelected}
                        >
                          {formatPersianCalendarDay(date)}
                        </button>
                      );
                    })}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="m01-schedule-shortcuts" aria-label="زمان‌های پیشنهادی">
              <span>پیشنهادها</span>
              <button
                type="button"
                onClick={() => choosePreset({ schedule: "end-of-day" })}
              >
                انتهای وقت امروز
              </button>
              <button
                type="button"
                onClick={() => choosePreset({ schedule: "next-week" })}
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
  );
};
