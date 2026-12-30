import React, { useMemo, useState } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Trash2,
  X,
  CalendarDays,
  CalendarClock,
  ListTodo,
  Users,
  BriefcaseBusiness,
  MapPin,
  Clock,
  Eye,
  EyeOff,
  Copy,
  Pencil,
  Search,
} from "lucide-react";
import type {
  CalendarEvent,
  CalendarResource,
  CalendarSource,
  TaskItem,
} from "../../data/mockSections";
import { sectionStore, useSectionData } from "../../services/sectionStore";
import {
  dateToJalali,
  formatJalaliMonthYear,
  getIranSolarHoliday,
  isoToJalaliLabel,
  jalaliMonthLength,
  jalaliToDate,
  jalaliToISO,
} from "../../utils/jalali";
import { SectionShell } from "./SectionShell";

export type CalendarTab = "calendar" | "agenda" | "tasks" | "shared" | "resources";

interface CalendarPageProps {
  initialTab: CalendarTab;
  onClose: () => void;
  onToast: (message: string) => void;
}

const WEEKDAYS = ["ش", "ی", "د", "س", "چ", "پ", "ج"];
const COLOR_PRESETS = ["#2563EB", "#0F9F6E", "#8B5CF6", "#D97706", "#E11D48", "#0EA5E9"];

const STATUS_LABELS: Record<NonNullable<CalendarEvent["status"]>, string> = {
  confirmed: "قطعی",
  tentative: "موقت",
  free: "آزاد",
};

const RESOURCE_STATUS_LABELS: Record<CalendarResource["status"], { label: string; cls: string }> = {
  available: { label: "آماده رزرو", cls: "m01-badge-default" },
  busy: { label: "رزروشده", cls: "m01-badge-priority" },
  maintenance: { label: "در حال سرویس", cls: "m01-badge-danger" },
};

const ACCESS_LABELS: Record<CalendarSource["access"], string> = {
  owner: "مالک",
  "read-write": "خواندن و نوشتن",
  read: "فقط خواندنی",
};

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
  const { events, tasks, calendars, resources, preferences, profile } = useSectionData();
  const isJalali = preferences.dateFormat !== "gregorian";
  const [jalaliCursor, setJalaliCursor] = useState(() => {
    const today = dateToJalali(new Date());
    return { jy: today.jy, jm: today.jm };
  });

  const setEvents = (updater: (prev: CalendarEvent[]) => CalendarEvent[]) =>
    sectionStore.update((draft) => ({ ...draft, events: updater(draft.events) }));
  const setTasks = (updater: (prev: TaskItem[]) => TaskItem[]) =>
    sectionStore.update((draft) => ({ ...draft, tasks: updater(draft.tasks) }));
  const setCalendars = (updater: (prev: CalendarSource[]) => CalendarSource[]) =>
    sectionStore.update((draft) => ({ ...draft, calendars: updater(draft.calendars) }));

  // Event modal state
  const [editingDate, setEditingDate] = useState<string | null>(null);
  const [editingEventId, setEditingEventId] = useState<string | null>(null);
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("09:00");
  const [eventEndTime, setEventEndTime] = useState("10:00");
  const [eventAllDay, setEventAllDay] = useState(false);
  const [eventLocation, setEventLocation] = useState("");
  const [eventCalendarId, setEventCalendarId] = useState("cal-personal");
  const [eventStatus, setEventStatus] = useState<NonNullable<CalendarEvent["status"]>>("confirmed");
  const [eventResourceId, setEventResourceId] = useState("");
  const [eventAttendeesText, setEventAttendeesText] = useState("");
  const [eventDesc, setEventDesc] = useState("");

  // Agenda filter
  const [agendaQuery, setAgendaQuery] = useState("");
  const [agendaCalId, setAgendaCalId] = useState("all");

  // Task state
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [taskFilter, setTaskFilter] = useState<"all" | "active" | "done" | "high">("all");
  const [editingTask, setEditingTask] = useState<TaskItem | null>(null);

  // Calendar creation state
  const [newCalName, setNewCalName] = useState("");
  const [newCalColor, setNewCalColor] = useState(COLOR_PRESETS[0]);

  // Resource filter
  const [resourceFilter, setResourceFilter] = useState<"all" | "room" | "equipment">("all");

  const visibleCalIds = useMemo(
    () => new Set(calendars.filter((c) => c.visible).map((c) => c.id)),
    [calendars],
  );

  const calById = (id?: string) =>
    calendars.find((c) => c.id === id) ?? calendars[0];

  const monthLabel = useMemo(
    () =>
      isJalali
        ? formatJalaliMonthYear(jalaliCursor.jy, jalaliCursor.jm)
        : cursor.toLocaleDateString("fa-IR", { month: "long", year: "numeric" }),
    [isJalali, jalaliCursor, cursor],
  );

  type CalendarCell = {
    iso: string;
    dayLabel: number;
    holiday: string | null;
  } | null;

  // Persian week starts on Saturday (JS getDay(): Sun=0 .. Sat=6 -> Sat=0 .. Fri=6)
  const cells = useMemo<CalendarCell[]>(() => {
    if (isJalali) {
      const firstDate = jalaliToDate(jalaliCursor.jy, jalaliCursor.jm, 1);
      const startOffset = (firstDate.getDay() + 1) % 7;
      const daysInMonth = jalaliMonthLength(jalaliCursor.jy, jalaliCursor.jm);
      const list: CalendarCell[] = Array.from({ length: startOffset }, () => null);
      for (let jd = 1; jd <= daysInMonth; jd += 1) {
        list.push({
          iso: jalaliToISO(jalaliCursor.jy, jalaliCursor.jm, jd),
          dayLabel: jd,
          holiday: getIranSolarHoliday(jalaliCursor.jm, jd),
        });
      }
      while (list.length % 7 !== 0) list.push(null);
      return list;
    }

    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 1) % 7;
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: CalendarCell[] = Array.from({ length: startOffset }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      const d = new Date(year, month, day);
      const j = dateToJalali(d);
      list.push({
        iso: toISO(d),
        dayLabel: day,
        holiday: getIranSolarHoliday(j.jm, j.jd),
      });
    }
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [isJalali, jalaliCursor, cursor]);

  const shiftMonth = (delta: number) => {
    if (isJalali) {
      setJalaliCursor((prev) => {
        let jm = prev.jm + delta;
        let jy = prev.jy;
        if (jm > 12) {
          jm = 1;
          jy += 1;
        } else if (jm < 1) {
          jm = 12;
          jy -= 1;
        }
        return { jy, jm };
      });
    } else {
      setCursor((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
    }
  };

  const jumpToToday = () => {
    const now = new Date();
    setCursor(now);
    const j = dateToJalali(now);
    setJalaliCursor({ jy: j.jy, jm: j.jm });
  };

  const formatDateDisplay = (iso: string) =>
    isJalali ? isoToJalaliLabel(iso) : iso;

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((event) => {
      if (event.calendarId && !visibleCalIds.has(event.calendarId)) return;
      const list = map.get(event.date) ?? [];
      list.push(event);
      map.set(event.date, list);
    });
    return map;
  }, [events, visibleCalIds]);

  const agendaGroups = useMemo(() => {
    const q = agendaQuery.trim().toLowerCase();
    const filtered = events
      .filter((e) => {
        if (agendaCalId !== "all" && e.calendarId !== agendaCalId) return false;
        if (!q) return true;
        return [e.title, e.location, e.description ?? ""].join(" ").toLowerCase().includes(q);
      })
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`));

    const grouped = new Map<string, CalendarEvent[]>();
    filtered.forEach((e) => {
      const list = grouped.get(e.date) ?? [];
      list.push(e);
      grouped.set(e.date, list);
    });
    return Array.from(grouped.entries());
  }, [events, agendaQuery, agendaCalId]);

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (taskFilter === "active") return !t.done;
      if (taskFilter === "done") return t.done;
      if (taskFilter === "high") return t.priority === "high";
      return true;
    });
  }, [tasks, taskFilter]);

  const filteredResources = useMemo(
    () =>
      resources.filter((r) => resourceFilter === "all" || r.type === resourceFilter),
    [resources, resourceFilter],
  );

  const openNewEvent = (iso = toISO(new Date()), preset?: { location?: string; resourceId?: string }) => {
    setEditingEventId(null);
    setEditingDate(iso);
    setEventTitle("");
    setEventTime("09:00");
    setEventEndTime("10:00");
    setEventAllDay(false);
    setEventLocation(preset?.location ?? "");
    setEventCalendarId("cal-personal");
    setEventStatus("confirmed");
    setEventResourceId(preset?.resourceId ?? "");
    setEventAttendeesText("");
    setEventDesc("");
  };

  const openEditEvent = (event: CalendarEvent) => {
    setEditingEventId(event.id);
    setEditingDate(event.date);
    setEventTitle(event.title);
    setEventTime(event.time);
    setEventEndTime(event.endTime ?? "10:00");
    setEventAllDay(Boolean(event.allDay));
    setEventLocation(event.location);
    setEventCalendarId(event.calendarId ?? "cal-personal");
    setEventStatus(event.status ?? "confirmed");
    setEventResourceId(event.resourceId ?? "");
    setEventAttendeesText((event.attendees ?? []).join(", "));
    setEventDesc(event.description ?? "");
  };

  const closeEventModal = () => {
    setEditingDate(null);
    setEditingEventId(null);
  };

  const saveEvent = () => {
    if (!editingDate || !eventTitle.trim()) return;
    const attendees = eventAttendeesText
      .split(/[,;،\s]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    const payload: Omit<CalendarEvent, "id"> = {
      title: eventTitle.trim(),
      date: editingDate,
      time: eventAllDay ? "00:00" : eventTime,
      endTime: eventAllDay ? "23:59" : eventEndTime,
      allDay: eventAllDay,
      location: eventLocation.trim(),
      calendarId: eventCalendarId,
      status: eventStatus,
      resourceId: eventResourceId || undefined,
      attendees: attendees.length ? attendees : undefined,
      description: eventDesc.trim() || undefined,
    };
    if (editingEventId) {
      setEvents((prev) =>
        prev.map((item) => (item.id === editingEventId ? { ...item, ...payload } : item)),
      );
      onToast("رویداد ویرایش شد");
    } else {
      setEvents((prev) => [...prev, { id: `e${Date.now()}`, ...payload }]);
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

  const pageMeta: Record<CalendarTab, { title: string; subtitle: string; icon: React.ReactNode }> = {
    calendar: {
      title: "تقویم من",
      subtitle: "نمای ماهانه جلسات و رویدادها با تفکیک رنگی بر اساس منبع تقویم",
      icon: <CalendarDays size={22} />,
    },
    agenda: {
      title: "دستورکار و رویدادها",
      subtitle: "نمای زمانی و پیوستهٔ تمام رویدادها با قابلیت جست‌وجو و فیلتر تقویم",
      icon: <CalendarClock size={22} />,
    },
    tasks: {
      title: "وظایف",
      subtitle: "مدیریت کارهای روزانه، اولویت‌بندی، سررسید و پیگیری درصد پیشرفت",
      icon: <ListTodo size={22} />,
    },
    shared: {
      title: "تقویم‌های مشترک",
      subtitle: "مدیریت نمایش تقویم‌های اشتراکی، ساخت تقویم جدید و لینک‌های CalDAV",
      icon: <Users size={22} />,
    },
    resources: {
      title: "منابع و اتاق‌ها",
      subtitle: "بررسی وضعیت سالن‌های جلسه و تجهیزات و رزرو سریع در تقویم",
      icon: <BriefcaseBusiness size={22} />,
    },
  };
  const currentMeta = pageMeta[tab];

  const todayIso = toISO(new Date());

  return (
    <SectionShell
      tone="calendar"
      icon={currentMeta.icon}
      title={currentMeta.title}
      subtitle={currentMeta.subtitle}
      stats={[
        { label: "رویداد", value: events.length },
        { label: "وظیفه باز", value: tasks.filter((t) => !t.done).length },
        { label: "تقویم", value: calendars.length },
      ]}
      onClose={onClose}
      actions={
        tab === "calendar" || tab === "agenda" ? (
          <button
            type="button"
            className="m01-section-btn m01-section-btn--primary"
            onClick={() => openNewEvent()}
          >
            <Plus size={14} />
            <span>رویداد جدید</span>
          </button>
        ) : undefined
      }
    >
      {/* ---------- Tab 1: Monthly Calendar ---------- */}
      {tab === "calendar" && (
        <div className="m01-calendar-layout">
          <div className="m01-section-card">
            <div className="m01-calendar-toolbar">
              <div className="m01-calendar-nav">
                <button
                  type="button"
                  className="m01-sec-icon-btn"
                  onClick={() => shiftMonth(-1)}
                  aria-label="ماه قبل"
                >
                  <ChevronRight size={16} />
                </button>
                <strong>{monthLabel}</strong>
                <button
                  type="button"
                  className="m01-sec-icon-btn"
                  onClick={() => shiftMonth(1)}
                  aria-label="ماه بعد"
                >
                  <ChevronLeft size={16} />
                </button>
              </div>
              <div className="m01-folder-row-actions">
                <button
                  type="button"
                  className="m01-section-btn m01-section-btn--sm"
                  onClick={() =>
                    sectionStore.update((draft) => ({
                      ...draft,
                      preferences: {
                        ...draft.preferences,
                        dateFormat: isJalali ? "gregorian" : "jalali",
                      },
                    }))
                  }
                >
                  {isJalali ? "نمای میلادی" : "نمای شمسی"}
                </button>
                <button
                  type="button"
                  className="m01-section-btn m01-section-btn--sm"
                  onClick={jumpToToday}
                >
                  امروز
                </button>
              </div>
            </div>

            <div className="m01-calendar-grid">
              {WEEKDAYS.map((day) => (
                <span key={day} className="m01-calendar-weekday">
                  {day}
                </span>
              ))}
              {cells.map((cell, index) => {
                if (!cell) {
                  return <span key={`empty-${index}`} className="m01-calendar-cell is-empty" />;
                }
                const { iso, dayLabel, holiday } = cell;
                const dayEvents = eventsByDate.get(iso) ?? [];
                const isToday = iso === todayIso;
                const isFriday = index % 7 === 6;
                return (
                  <div
                    key={iso}
                    className={`m01-calendar-cell ${isToday ? "is-today" : ""} ${holiday || isFriday ? "is-holiday" : ""}`}
                  >
                    <button
                      type="button"
                      className="m01-calendar-day"
                      onClick={() => openNewEvent(iso)}
                      title={holiday ? `افزودن رویداد — ${holiday}` : "افزودن رویداد"}
                    >
                      {dayLabel.toLocaleString("fa-IR")}
                    </button>
                    {holiday && (
                      <span className="m01-calendar-holiday" title={holiday}>
                        {holiday}
                      </span>
                    )}
                    {dayEvents.map((event) => {
                      const cal = calById(event.calendarId);
                      const color = cal?.color ?? "#2563EB";
                      return (
                        <button
                          key={event.id}
                          type="button"
                          className="m01-calendar-event"
                          style={
                            {
                              "--ev-color": color,
                              "--ev-soft": `${color}20`,
                            } as React.CSSProperties
                          }
                          title={`${event.time} — ${event.title} (کلیک برای ویرایش)`}
                          onClick={() => openEditEvent(event)}
                        >
                          {event.title}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
            <p className="m01-section-muted" style={{ margin: 0 }}>
              برای ثبت رویداد روی شماره روز کلیک کنید؛ برای ویرایش یا حذف، روی عنوان رویداد بزنید.
            </p>
          </div>

          <aside className="m01-section-card m01-section-card--subtle">
            <h3 className="m01-section-card-title">تقویم‌های نمایش‌داده‌شده</h3>
            <div className="m01-calendar-legend">
              {calendars.map((cal) => (
                <button
                  key={cal.id}
                  type="button"
                  className={`m01-legend-item ${cal.visible ? "" : "is-hidden"}`}
                  onClick={() =>
                    setCalendars((prev) =>
                      prev.map((item) =>
                        item.id === cal.id ? { ...item, visible: !item.visible } : item,
                      ),
                    )
                  }
                >
                  <span
                    className="m01-group-swatch-bar"
                    style={{ backgroundColor: cal.color }}
                  />
                  <span style={{ flex: 1, textAlign: "right" }}>{cal.name}</span>
                  {cal.visible ? <Eye size={13} /> : <EyeOff size={13} />}
                </button>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* ---------- Tab 2: Agenda ---------- */}
      {tab === "agenda" && (
        <>
          <div className="m01-section-toolbar">
            <div className="m01-section-toolbar-row">
              <div className="m01-section-search">
                <Search size={15} />
                <input
                  type="text"
                  className="m01-section-input"
                  value={agendaQuery}
                  onChange={(e) => setAgendaQuery(e.target.value)}
                  placeholder="جست‌وجو در عنوان، مکان یا شرح رویداد..."
                />
              </div>
              <select
                className="m01-section-select"
                style={{ width: "auto", minWidth: 180 }}
                value={agendaCalId}
                onChange={(e) => setAgendaCalId(e.target.value)}
                aria-label="فیلتر تقویم"
              >
                <option value="all">همه تقویم‌ها</option>
                {calendars.map((cal) => (
                  <option key={cal.id} value={cal.id}>
                    {cal.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {agendaGroups.length === 0 ? (
            <div className="m01-section-empty">
              <span className="m01-section-empty-icon">
                <CalendarClock size={20} />
              </span>
              <strong>رویدادی در دستورکار نیست</strong>
              <p>با ثبت رویداد جدید، برنامهٔ روزانهٔ شما به ترتیب زمانی اینجا نمایش داده می‌شود.</p>
            </div>
          ) : (
            agendaGroups.map(([date, dayEvents]) => (
              <div key={date} className="m01-agenda-group">
                <span className="m01-agenda-date">
                  <CalendarDays size={13} />
                  <span>{formatDateDisplay(date)}</span>
                  {date === todayIso && <span className="m01-badge-info">امروز</span>}
                </span>
                {dayEvents.map((ev) => {
                  const cal = calById(ev.calendarId);
                  return (
                    <div
                      key={ev.id}
                      className="m01-agenda-item"
                      style={{ "--ev-color": cal?.color ?? "#2563EB" } as React.CSSProperties}
                    >
                      <span className="m01-agenda-time" dir="ltr">
                        {ev.allDay ? "تمام روز" : `${ev.time}${ev.endTime ? `–${ev.endTime}` : ""}`}
                      </span>
                      <div style={{ flex: 1, minWidth: 180 }}>
                        <div style={{ fontWeight: 900, fontSize: "0.86rem" }}>{ev.title}</div>
                        <div className="m01-section-muted">
                          {ev.location ? (
                            <span style={{ marginInlineEnd: 10 }}>
                              <MapPin size={11} style={{ verticalAlign: "-2px" }} /> {ev.location}
                            </span>
                          ) : null}
                          {cal?.name}
                        </div>
                      </div>
                      <span className={ev.status === "tentative" ? "m01-badge-priority" : "m01-badge-default"}>
                        {STATUS_LABELS[ev.status ?? "confirmed"]}
                      </span>
                      <button
                        type="button"
                        className="m01-sec-icon-btn"
                        aria-label="ویرایش رویداد"
                        onClick={() => openEditEvent(ev)}
                      >
                        <Pencil size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            ))
          )}
        </>
      )}

      {/* ---------- Tab 3: Tasks ---------- */}
      {tab === "tasks" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <h3 className="m01-section-card-title">
              <ListTodo size={16} />
              <span>فهرست وظایف</span>
            </h3>
            <div className="m01-section-chips">
              {([
                { id: "all", label: "همه" },
                { id: "active", label: "در حال انجام" },
                { id: "done", label: "انجام‌شده" },
                { id: "high", label: "اولویت بالا" },
              ] as const).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className={`m01-section-chip ${taskFilter === chip.id ? "is-active" : ""}`}
                  onClick={() => setTaskFilter(chip.id)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="m01-folder-create-row">
            <input
              type="text"
              value={newTaskTitle}
              onChange={(event) => setNewTaskTitle(event.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newTaskTitle.trim()) {
                  setTasks((prev) => [
                    ...prev,
                    {
                      id: `t${Date.now()}`,
                      title: newTaskTitle.trim(),
                      due: toISO(new Date()),
                      done: false,
                      priority: "normal",
                      category: "عمومی",
                      progress: 0,
                    },
                  ]);
                  setNewTaskTitle("");
                }
              }}
              placeholder="عنوان وظیفه جدید..."
              className="m01-section-input"
            />
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newTaskTitle.trim()}
              onClick={() => {
                setTasks((prev) => [
                  ...prev,
                  {
                    id: `t${Date.now()}`,
                    title: newTaskTitle.trim(),
                    due: toISO(new Date()),
                    done: false,
                    priority: "normal",
                    category: "عمومی",
                    progress: 0,
                  },
                ]);
                setNewTaskTitle("");
                onToast("وظیفه جدید ثبت شد");
              }}
            >
              <Plus size={14} />
              <span>افزودن</span>
            </button>
          </div>

          {filteredTasks.length === 0 ? (
            <div className="m01-section-empty">
              <span className="m01-section-empty-icon">
                <ListTodo size={20} />
              </span>
              <strong>وظیفه‌ای در این فیلتر ثبت نشده است</strong>
            </div>
          ) : (
            <ul className="m01-folder-row-list">
              {filteredTasks.map((task) => {
                const progress = task.done ? 100 : (task.progress ?? 0);
                return (
                  <li key={task.id} className="m01-folder-row">
                    <label className="m01-section-toggle-row" style={{ flex: 1, minWidth: 0 }}>
                      <input
                        type="checkbox"
                        checked={task.done}
                        onChange={() =>
                          setTasks((prev) =>
                            prev.map((item) =>
                              item.id === task.id
                                ? { ...item, done: !item.done, progress: !item.done ? 100 : item.progress }
                                : item,
                            ),
                          )
                        }
                      />
                      <span className={task.done ? "m01-task-done" : ""}>
                        {task.title}
                        {task.category ? (
                          <span className="m01-section-chip is-static" style={{ marginInlineStart: 8 }}>
                            {task.category}
                          </span>
                        ) : null}
                      </span>
                    </label>
                    <span className="m01-folder-row-actions">
                      <div className="m01-progress-track" title={`پیشرفت: ${progress}%`}>
                        <div className="m01-progress-fill" style={{ width: `${progress}%` }} />
                      </div>
                      {task.priority === "high" && (
                        <span className="m01-badge-danger">فوری</span>
                      )}
                      <span className="m01-code-pill">{task.due}</span>
                      <button
                        type="button"
                        className="m01-sec-icon-btn"
                        aria-label="ویرایش وظیفه"
                        onClick={() => setEditingTask({ ...task })}
                      >
                        <Pencil size={13} />
                      </button>
                      <button
                        type="button"
                        className="m01-sec-icon-btn m01-sec-icon-btn--danger"
                        aria-label="حذف وظیفه"
                        onClick={() =>
                          setTasks((prev) => prev.filter((item) => item.id !== task.id))
                        }
                      >
                        <Trash2 size={13} />
                      </button>
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}

      {/* ---------- Tab 4: Shared Calendars ---------- */}
      {tab === "shared" && (
        <div className="m01-section-grid-2">
          <div className="m01-section-card">
            <h3 className="m01-section-card-title">
              <Users size={16} />
              <span>تقویم‌های فعال و اشتراکی</span>
            </h3>
            <ul className="m01-folder-row-list">
              {calendars.map((cal) => (
                <li key={cal.id} className="m01-folder-row m01-folder-row--column">
                  <div className="m01-section-card-head">
                    <span className="m01-folder-row-name">
                      <span
                        className="m01-group-swatch-bar"
                        style={{ backgroundColor: cal.color }}
                      />
                      <span>{cal.name}</span>
                      <span className="m01-badge-info">{ACCESS_LABELS[cal.access]}</span>
                    </span>
                    <button
                      type="button"
                      className={`m01-section-btn m01-section-btn--sm ${cal.visible ? "is-on" : ""}`}
                      onClick={() =>
                        setCalendars((prev) =>
                          prev.map((item) =>
                            item.id === cal.id ? { ...item, visible: !item.visible } : item,
                          ),
                        )
                      }
                    >
                      {cal.visible ? <Eye size={12} /> : <EyeOff size={12} />}
                      <span>{cal.visible ? "نمایش" : "پنهان"}</span>
                    </button>
                  </div>
                  <div className="m01-folder-row-actions">
                    <span className="m01-code-pill" style={{ flex: 1 }}>
                      {cal.calDavPath}
                    </span>
                    <button
                      type="button"
                      className="m01-section-btn m01-section-btn--sm"
                      onClick={() => {
                        void navigator.clipboard?.writeText(cal.calDavPath);
                        onToast("لینک CalDAV کپی شد");
                      }}
                    >
                      <Copy size={12} />
                      <span>کپی</span>
                    </button>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          <div className="m01-section-card m01-section-card--subtle">
            <h3 className="m01-section-card-title">
              <Plus size={16} />
              <span>ساخت تقویم جدید</span>
            </h3>
            <label className="m01-section-field">
              <span>نام تقویم</span>
              <input
                type="text"
                className="m01-section-input"
                value={newCalName}
                onChange={(e) => setNewCalName(e.target.value)}
                placeholder="مثلاً: جلسات گروه کامپیوتر"
              />
            </label>
            <div className="m01-section-field">
              <span>رنگ تقویم</span>
              <div className="m01-color-swatches">
                {COLOR_PRESETS.map((color) => (
                  <button
                    key={color}
                    type="button"
                    className={`m01-color-swatch ${newCalColor === color ? "is-selected" : ""}`}
                    style={{ backgroundColor: color }}
                    aria-label={`رنگ ${color}`}
                    onClick={() => setNewCalColor(color)}
                  />
                ))}
              </div>
            </div>
            <button
              type="button"
              className="m01-section-btn m01-section-btn--primary"
              disabled={!newCalName.trim()}
              onClick={() => {
                const id = `cal-${Date.now()}`;
                setCalendars((prev) => [
                  ...prev,
                  {
                    id,
                    name: newCalName.trim(),
                    color: newCalColor,
                    owner: profile.email || "m.hosseini@ustmb.ac.ir",
                    kind: "personal",
                    access: "owner",
                    visible: true,
                    calDavPath: `https://mail.ustmb.ac.ir/SOGo/dav/${profile.email || "m.hosseini@ustmb.ac.ir"}/Calendar/${id}/`,
                  },
                ]);
                setNewCalName("");
                onToast("تقویم جدید ساخته شد");
              }}
            >
              <Plus size={14} />
              <span>ایجاد تقویم</span>
            </button>
          </div>
        </div>
      )}

      {/* ---------- Tab 5: Resources & Rooms ---------- */}
      {tab === "resources" && (
        <div className="m01-section-card">
          <div className="m01-section-card-head">
            <div>
              <h3 className="m01-section-card-title">
                <BriefcaseBusiness size={16} />
                <span>اتاق‌های جلسه و تجهیزات قابل رزرو</span>
              </h3>
              <p className="m01-section-card-desc">
                وضعیت سالن‌ها را بررسی کنید و مستقیماً فرم رزرو را در تقویم باز کنید.
              </p>
            </div>
            <div className="m01-section-chips">
              {([
                { id: "all", label: "همه" },
                { id: "room", label: "اتاق و سالن" },
                { id: "equipment", label: "تجهیزات" },
              ] as const).map((chip) => (
                <button
                  key={chip.id}
                  type="button"
                  className={`m01-section-chip ${resourceFilter === chip.id ? "is-active" : ""}`}
                  onClick={() => setResourceFilter(chip.id)}
                >
                  {chip.label}
                </button>
              ))}
            </div>
          </div>

          <div className="m01-section-cards-grid">
            {filteredResources.map((res) => {
              const badge = RESOURCE_STATUS_LABELS[res.status];
              return (
                <div key={res.id} className="m01-group-card">
                  <div className="m01-section-card-head">
                    <strong>{res.name}</strong>
                    <span className={badge.cls}>{badge.label}</span>
                  </div>
                  <div className="m01-section-muted">
                    <MapPin size={12} style={{ verticalAlign: "-2px" }} /> {res.location}
                    {res.capacity ? ` • ظرفیت: ${res.capacity.toLocaleString("fa-IR")} نفر` : ""}
                  </div>
                  {res.nextBooking && (
                    <div className="m01-section-muted">
                      <Clock size={12} style={{ verticalAlign: "-2px" }} /> {res.nextBooking}
                    </div>
                  )}
                  <div className="m01-section-chips">
                    {res.features.map((feat) => (
                      <span key={feat} className="m01-section-chip is-static">
                        {feat}
                      </span>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="m01-section-btn m01-section-btn--primary"
                    disabled={res.status === "maintenance"}
                    onClick={() =>
                      openNewEvent(todayIso, {
                        location: res.name,
                        resourceId: res.id,
                      })
                    }
                  >
                    <Plus size={14} />
                    <span>رزرو سریع</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ---------- Modal: Event Form ---------- */}
      {editingDate && (
        <div className="m01-section-modal-backdrop" onClick={closeEventModal}>
          <div
            className="m01-section-modal"
            onClick={(event) => event.stopPropagation()}
            role="dialog"
            aria-label="رویداد"
          >
            <div className="m01-section-modal-header">
              <h3>
                <CalendarDays size={18} />
                <span>
                  {editingEventId ? "ویرایش رویداد" : "رویداد جدید"} — {formatDateDisplay(editingDate)}
                </span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={closeEventModal}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>

            <div className="m01-section-form-grid">
              <label className="m01-section-field m01-section-form-span-2">
                <span>عنوان</span>
                <input
                  type="text"
                  value={eventTitle}
                  onChange={(event) => setEventTitle(event.target.value)}
                  className="m01-section-input"
                  placeholder="مثلاً: جلسه شورای آموزشی"
                  autoFocus
                />
              </label>

              <label className="m01-section-field">
                <span>تاریخ</span>
                <input
                  type="date"
                  value={editingDate}
                  onChange={(e) => setEditingDate(e.target.value)}
                  className="m01-section-input"
                />
              </label>

              <label className="m01-section-field">
                <span>تقویم</span>
                <select
                  className="m01-section-select"
                  value={eventCalendarId}
                  onChange={(e) => setEventCalendarId(e.target.value)}
                >
                  {calendars.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="m01-section-toggle-row m01-section-form-span-2">
                <input
                  type="checkbox"
                  checked={eventAllDay}
                  onChange={(e) => setEventAllDay(e.target.checked)}
                />
                <span>رویداد تمام‌روز</span>
              </label>

              {!eventAllDay && (
                <>
                  <label className="m01-section-field">
                    <span>ساعت شروع</span>
                    <input
                      type="time"
                      value={eventTime}
                      onChange={(event) => setEventTime(event.target.value)}
                      className="m01-section-input"
                    />
                  </label>
                  <label className="m01-section-field">
                    <span>ساعت پایان</span>
                    <input
                      type="time"
                      value={eventEndTime}
                      onChange={(event) => setEventEndTime(event.target.value)}
                      className="m01-section-input"
                    />
                  </label>
                </>
              )}

              <label className="m01-section-field">
                <span>مکان</span>
                <input
                  type="text"
                  value={eventLocation}
                  onChange={(event) => setEventLocation(event.target.value)}
                  className="m01-section-input"
                  placeholder="نام سالن یا لینک جلسه"
                />
              </label>

              <label className="m01-section-field">
                <span>رزرو اتاق / تجهیز</span>
                <select
                  className="m01-section-select"
                  value={eventResourceId}
                  onChange={(e) => setEventResourceId(e.target.value)}
                >
                  <option value="">بدون رزرو منبع</option>
                  {resources
                    .filter((r) => r.status !== "maintenance")
                    .map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name}
                      </option>
                    ))}
                </select>
              </label>

              <label className="m01-section-field">
                <span>وضعیت حضور</span>
                <select
                  className="m01-section-select"
                  value={eventStatus}
                  onChange={(e) =>
                    setEventStatus(e.target.value as NonNullable<CalendarEvent["status"]>)
                  }
                >
                  <option value="confirmed">قطعی (مشغول)</option>
                  <option value="tentative">موقت (پیشنهادی)</option>
                  <option value="free">آزاد</option>
                </select>
              </label>

              <label className="m01-section-field">
                <span>دعوت‌شدگان (ایمیل با ویرگول)</span>
                <input
                  type="text"
                  dir="ltr"
                  value={eventAttendeesText}
                  onChange={(e) => setEventAttendeesText(e.target.value)}
                  className="m01-section-input"
                  placeholder="aamini@ust.ac.ir, ..."
                />
              </label>

              <label className="m01-section-field m01-section-form-span-2">
                <span>شرح / دستور جلسه</span>
                <textarea
                  rows={2}
                  value={eventDesc}
                  onChange={(e) => setEventDesc(e.target.value)}
                  className="m01-section-textarea"
                />
              </label>
            </div>

            <div className="m01-section-modal-footer">
              {editingEventId && (
                <button
                  type="button"
                  className="m01-section-btn m01-section-btn--danger"
                  onClick={deleteEvent}
                >
                  <Trash2 size={14} />
                  <span>حذف رویداد</span>
                </button>
              )}
              <button
                type="button"
                className="m01-section-btn"
                onClick={closeEventModal}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                onClick={saveEvent}
                disabled={!eventTitle.trim()}
              >
                ذخیره رویداد
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---------- Modal: Edit Task ---------- */}
      {editingTask && (
        <div className="m01-section-modal-backdrop" onClick={() => setEditingTask(null)}>
          <div
            className="m01-section-modal"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-label="ویرایش وظیفه"
          >
            <div className="m01-section-modal-header">
              <h3>
                <ListTodo size={18} />
                <span>ویرایش وظیفه</span>
              </h3>
              <button
                type="button"
                className="m01-sec-icon-btn"
                onClick={() => setEditingTask(null)}
                aria-label="بستن"
              >
                <X size={15} />
              </button>
            </div>
            <div className="m01-section-form-grid">
              <label className="m01-section-field m01-section-form-span-2">
                <span>عنوان وظیفه</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingTask.title}
                  onChange={(e) => setEditingTask({ ...editingTask, title: e.target.value })}
                />
              </label>
              <label className="m01-section-field">
                <span>سررسید</span>
                <input
                  type="date"
                  className="m01-section-input"
                  value={editingTask.due}
                  onChange={(e) => setEditingTask({ ...editingTask, due: e.target.value })}
                />
              </label>
              <label className="m01-section-field">
                <span>اولویت</span>
                <select
                  className="m01-section-select"
                  value={editingTask.priority}
                  onChange={(e) =>
                    setEditingTask({
                      ...editingTask,
                      priority: e.target.value as TaskItem["priority"],
                    })
                  }
                >
                  <option value="high">بالا (فوری)</option>
                  <option value="normal">عادی</option>
                  <option value="low">کم</option>
                </select>
              </label>
              <label className="m01-section-field">
                <span>دسته‌بندی</span>
                <input
                  type="text"
                  className="m01-section-input"
                  value={editingTask.category ?? ""}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, category: e.target.value })
                  }
                />
              </label>
              <label className="m01-section-field">
                <span>پیشرفت ({editingTask.progress ?? 0}%)</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={editingTask.progress ?? 0}
                  onChange={(e) =>
                    setEditingTask({ ...editingTask, progress: Number(e.target.value) })
                  }
                />
              </label>
              <label className="m01-section-field m01-section-form-span-2">
                <span>یادداشت</span>
                <textarea
                  rows={2}
                  className="m01-section-textarea"
                  value={editingTask.notes ?? ""}
                  onChange={(e) => setEditingTask({ ...editingTask, notes: e.target.value })}
                />
              </label>
            </div>
            <div className="m01-section-modal-footer">
              <button
                type="button"
                className="m01-section-btn"
                onClick={() => setEditingTask(null)}
              >
                انصراف
              </button>
              <button
                type="button"
                className="m01-section-btn m01-section-btn--primary"
                disabled={!editingTask.title.trim()}
                onClick={() => {
                  setTasks((prev) =>
                    prev.map((item) =>
                      item.id === editingTask.id
                        ? { ...editingTask, done: (editingTask.progress ?? 0) === 100 }
                        : item,
                    ),
                  );
                  setEditingTask(null);
                  onToast("وظیفه به‌روزرسانی شد");
                }}
              >
                ذخیره تغییرات
              </button>
            </div>
          </div>
        </div>
      )}
    </SectionShell>
  );
};
