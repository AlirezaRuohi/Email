import React, { useMemo, useState } from "react";
import { ChevronRight, ChevronLeft, Plus, Trash2, X } from "lucide-react";
import type { CalendarEvent, TaskItem } from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import { SectionShell } from "./SectionShell";

export type CalendarTab = "calendar" | "tasks";

interface CalendarPageProps {
  initialTab: CalendarTab;
  onClose: () => void;
  onToast: (message: string) => void;
}

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

const toISO = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

export const CalendarPage: React.FC<CalendarPageProps> = ({
  initialTab,
  onClose,
  onToast,
}) => {
  const [tab, setTab] = useState<CalendarTab>(initialTab);
  const [syncedInitialTab, setSyncedInitialTab] = useState(initialTab);
  if (syncedInitialTab !== initialTab) {
    setSyncedInitialTab(initialTab);
    setTab(initialTab);
  }
  const [cursor, setCursor] = useState(() => new Date());
  const { events, tasks } = useSectionData();
  const setEvents = (updater: (prev: CalendarEvent[]) => CalendarEvent[]) =>
    sectionStore.update((draft) => ({ ...draft, events: updater(draft.events) }));
  const setTasks = (updater: (prev: TaskItem[]) => TaskItem[]) =>
    sectionStore.update((draft) => ({ ...draft, tasks: updater(draft.tasks) }));
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("09:00");
  const [eventLocation, setEventLocation] = useState("");
  const [newTaskTitle, setNewTaskTitle] = useState("");

  const monthLabel = useMemo(
    () =>
      cursor.toLocaleDateString("fa-IR", { month: "long", year: "numeric" }),
    [cursor],
  );

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = first.getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: (Date | null)[] = Array.from({ length: startOffset }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      list.push(new Date(year, month, day));
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [cursor]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((event) => {
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    });
    return map;
  }, [events]);

  const shiftMonth = (delta: number) => {
    setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  const closeEventModal = () => {
    setEditingDate(null);
    setEditingEventId(null);
    setEventTitle("");
    setEventLocation("");
  };

  const saveEvent = () => {
    if (!editingDate || !eventTitle.trim()) return;
    const title = eventTitle.trim();
    const location = eventLocation.trim();
    if (editingEventId) {
      setEvents((prev) =>
        prev.map((item) =>
          item.id === editingEventId
            ? { ...item, title, date: editingDate, time: eventTime, location }
            : item,
        ),
      );
      onToast("رویداد ویرایش شد");
    } else {
      setEvents((prev) => [
        ...prev,
        { id: `e${Date.now()}`, title, date: editingDate, time: eventTime, location },
      ]);
      onToast("رویداد به تقویم افزوده شد");
    }
    closeEventModal();
  };

  const deleteEvent = () => {
    if (!editingEventId) return;
    setEvents((prev) => prev.filter((item) => item.id !== editingEventId));
    onToast("رویداد حذف شد");
    closeEventModal();
  };

  return (
    <SectionShell
      title="تقویم و وظایف"
      subtitle="تقویم ماهانه رویدادها و فهرست وظایف — مشابه Calendar & Tasks در Zimbra"
      onClose={onClose}
      actions={
        tab === "tasks" ? (
          <div className="m01-folder-create-row">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(event) => setNewTaskTitle(event.target.value)}
              placeholder="وظیفه جدید..."
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newTaskTitle.trim()}
              onClick={() => {
                setTasks((prev) => [
                  ...prev,
                  { id: `t${Date.now()}`, title: newTaskTitle.trim(), due: toISO(new Date()), done: false, priority: "normal" },
                ]);
                setNewTaskTitle("");
              }}
            >
              <Plus size={14} />
              <span>افزودن</span>
            </button>
          </div>
        ) : undefined
      }
    >
      <div className="m01-section-tabs" role="tablist">
        <button type="button" role="tab" aria-selected={tab === "calendar"} className={`m01-section-tab ${tab === "calendar" ? "is-active" : ""}`} onClick={() => setTab("calendar")}>
          تقویم
        </button>
        <button type="button" role="tab" aria-selected={tab === "tasks"} className={`m01-section-tab ${tab === "tasks" ? "is-active" : ""}`} onClick={() => setTab("tasks")}>
          وظایف
        </button>
      </div>

      {tab === "calendar" && (
        <div className="m01-section-card">
          <div className="m01-calendar-toolbar">
            <button type="button" className="m01-sec-icon-btn" onClick={() => shiftMonth(-1)} aria-label="ماه قبل">
              <ChevronRight size={16} />
            </button>
            <strong>{monthLabel}</strong>
            <button type="button" className="m01-sec-icon-btn" onClick={() => shiftMonth(1)} aria-label="ماه بعد">
              <ChevronLeft size={16} />
            </button>
            <button type="button" className="m01-section-btn" onClick={() => setCursor(new Date())}>
              امروز
            </button>
          </div>
          <div className="m01-calendar-grid">
            {WEEKDAYS.map((day) => (
              <span key={day} className="m01-calendar-weekday">{day}</span>
            ))}
            {cells.map((date, index) => {
              if (!date) return <span key={`empty-${index}`} className="m01-calendar-cell is-empty" />;
              const iso = toISO(date);
              const dayEvents = eventsByDate.get(iso) ?? [];
              const isToday = iso === toISO(new Date());
              return (
                <div key={iso} className={`m01-calendar-cell ${isToday ? "is-today" : ""}`}>
                  <button
                    type="button"
                    className="m01-calendar-day"
                    onClick={() => {
                      setEditingEventId(null);
                      setEventTitle("");
                      setEventLocation("");
                      setEditingDate(iso);
                    }}
                    title="افزودن رویداد"
                  >
                    {date.getDate().toLocaleString("fa-IR")}
                  </button>
                  {dayEvents.map((event) => (
                    <button
                      key={event.id}
                      type="button"
                      className="m01-calendar-event"
                      title={`${event.time} — ${event.title} (کلیک برای ویرایش)`}
                      onClick={() => {
                        setEditingEventId(event.id);
                        setEditingDate(event.date);
                        setEventTitle(event.title);
                        setEventTime(event.time);
                        setEventLocation(event.location);
                      }}
                    >
                      {event.title}
                    </button>
                  ))}
                </div>
              );
            })}
          </div>
          <p className="m01-section-muted">برای افزودن رویداد روی شماره روز کلیک کنید؛ برای حذف، روی رویداد کلیک کنید.</p>
        </div>
      )}

      {tab === "tasks" && (
        <div className="m01-section-card">
          <h3 className="m01-section-card-title">فهرست وظایف</h3>
          {tasks.length === 0 ? (
            <p className="m01-section-empty">وظیفه‌ای ثبت نشده است.</p>
          ) : (
            <ul className="m01-folder-row-list">
              {tasks.map((task) => (
                <li key={task.id} className="m01-folder-row">
                  <label className="m01-section-toggle-row">
                    <input
                      type="checkbox"
                      checked={task.done}
                      onChange={() =>
                        setTasks((prev) =>
                          prev.map((item) => (item.id === task.id ? { ...item, done: !item.done } : item)),
                        )
                      }
                    />
                    <span className={task.done ? "m01-task-done" : ""}>{task.title}</span>
                  </label>
                  <span className="m01-folder-row-actions">
                    {task.priority === "high" && <span className="m01-badge-priority">اولویت بالا</span>}
                    <span className="m01-section-muted">{task.due}</span>
                    <button
                      type="button"
                      className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                      aria-label="حذف وظیفه"
                      onClick={() => setTasks((prev) => prev.filter((item) => item.id !== task.id))}
                    >
                      <Trash2 size={14} />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      {editingDate && (
        <div className="m01-section-modal-backdrop" onClick={closeEventModal}>
          <div className="m01-section-modal" onClick={(event) => event.stopPropagation()} role="dialog" aria-label="رویداد">
            <div className="m01-section-modal-header">
              <h3>{editingEventId ? "ویرایش رویداد" : "رویداد جدید"} — {editingDate}</h3>
              <button type="button" className="m01-sec-icon-btn" onClick={closeEventModal} aria-label="بستن">
                <X size={15} />
              </button>
            </div>
            <label className="m01-section-field">
              <span>عنوان</span>
              <input type="text" value={eventTitle} onChange={(event) => setEventTitle(event.target.value)} className="m01-section-input" autoFocus />
            </label>
            <div className="m01-folder-create-row">
              <label className="m01-section-field">
                <span>ساعت</span>
                <input type="time" value={eventTime} onChange={(event) => setEventTime(event.target.value)} className="m01-section-input" />
              </label>
              <label className="m01-section-field">
                <span>مکان</span>
                <input type="text" value={eventLocation} onChange={(event) => setEventLocation(event.target.value)} className="m01-section-input" />
              </label>
            </div>
            <div className="m01-section-modal-footer">
              {editingEventId && (
                <button type="button" className="m01-section-btn m01-section-btn--danger" onClick={deleteEvent}>
                  <Trash2 size={14} />
                  <span>حذف رویداد</span>
                </button>
              )}
              <button type="button" className="m01-section-btn" onClick={closeEventModal}>انصراف</button>
              <button type="button" className="m01-section-btn m01-section-btn--primary" onClick={saveEvent} disabled={!eventTitle.trim()}>
                ذخیره رویداد
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
