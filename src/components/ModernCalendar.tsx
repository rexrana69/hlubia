"use client";
import React, { useState, useEffect, useMemo, useRef, useCallback } from "react";
import {
  EventItem, EventCategory, CATEGORIES, catMeta,
  dateKey, parseKey, addDays, startOfDay, todayKey, pad,
} from "@/lib/calendar";
import { CalendarTask, User } from "@/lib/store";
import { parseNaturalLanguageEvent } from "@/lib/nlp-calendar";
import { toast } from "@/components/LuxDialogs";
import { ChevronLeft, ChevronRight } from "lucide-react";

export type ViewMode = "day" | "threeDay" | "week" | "month" | "agenda";

type UndoAction =
  | { type: "add_event"; event: EventItem }
  | { type: "delete_event"; event: EventItem }
  | { type: "add_task"; task: CalendarTask }
  | { type: "delete_task"; task: CalendarTask };

const TIMEZONES = [
  { id: "local", label: "Local Time" },
  { id: "UTC", label: "UTC (GMT+0)", offsetHours: 0 },
  { id: "NPT", label: "Nepal (NPT +5:45)", offsetHours: 5.75 },
  { id: "IST", label: "India (IST +5:30)", offsetHours: 5.5 },
  { id: "EST", label: "US East (EST -5:00)", offsetHours: -5 },
  { id: "PST", label: "US West (PST -8:00)", offsetHours: -8 },
  { id: "CET", label: "Europe (CET +1:00)", offsetHours: 1 },
];

export default function ModernCalendar({
  me,
  events = [],
  calendarTasks = [],
  onSaveEvent,
  onDeleteEvent,
  onSaveTask,
  onDeleteTask,
  onBatchUpdateTasks,
}: {
  me: User;
  events: EventItem[];
  calendarTasks: CalendarTask[];
  onSaveEvent: (ev: EventItem) => void;
  onDeleteEvent: (id: string) => void;
  onSaveTask: (task: CalendarTask) => void;
  onDeleteTask: (id: string) => void;
  onBatchUpdateTasks: (tasks: CalendarTask[]) => void;
}) {
  const [currentDate, setCurrentDate] = useState<Date>(new Date());
  const [view, setView] = useState<ViewMode>("week");
  const [activeCategories, setActiveCategories] = useState<Record<EventCategory, boolean>>({
    date: true,
    plan: true,
    task: true,
    birthday: true,
    festival: true,
    other: true,
  });

  // Secondary timezone toggle
  const [secondaryTz, setSecondaryTz] = useState<string>("none");
  const [bufferMin, setBufferMin] = useState<number>(0); // 0, 5, 10 min buffer

  // NLP Quick Add Bar
  const [nlpInput, setNlpInput] = useState("");
  const [quickAddFeedback, setQuickAddFeedback] = useState("");

  // Event modal / slide-up sheet state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [modalEvent, setModalEvent] = useState<Partial<EventItem>>({
    title: "",
    date: todayKey(),
    time: "10:00",
    durationMin: 30,
    cat: "plan",
    recur: "none",
    notes: "",
  });

  // Task creation state in backlog
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskDuration, setNewTaskDuration] = useState<number>(30);
  const [newTaskPriority, setNewTaskPriority] = useState<CalendarTask["priority"]>("medium");

  // Command Palette (Cmd+K)
  const [isCmdPaletteOpen, setIsCmdPaletteOpen] = useState(false);
  const [cmdSearch, setCmdSearch] = useState("");

  // Undo stack
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

  // Current time tracking for live red indicator line
  const [currentTimeMinutes, setCurrentTimeMinutes] = useState(() => {
    const d = new Date();
    return d.getHours() * 60 + d.getMinutes();
  });

  useEffect(() => {
    const timer = setInterval(() => {
      const d = new Date();
      setCurrentTimeMinutes(d.getHours() * 60 + d.getMinutes());
    }, 60000);
    return () => clearInterval(timer);
  }, []);

  // Hotkeys: T (today), D, W, M, A (views), J/K (prev/next), Cmd+K (palette), Cmd+Z (undo)
  const navigatePeriod = useCallback(
    (direction: number) => {
      setCurrentDate((prev) => {
        const d = new Date(prev);
        if (view === "day") d.setDate(d.getDate() + direction);
        else if (view === "threeDay") d.setDate(d.getDate() + direction * 3);
        else if (view === "week") d.setDate(d.getDate() + direction * 7);
        else if (view === "month") d.setMonth(d.getMonth() + direction);
        else d.setDate(d.getDate() + direction * 7);
        return d;
      });
    },
    [view]
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));

    if (last.type === "add_event") {
      onDeleteEvent(last.event.id);
    } else if (last.type === "delete_event") {
      onSaveEvent(last.event);
    } else if (last.type === "add_task") {
      onDeleteTask(last.task.id);
    } else if (last.type === "delete_task") {
      onSaveTask(last.task);
    }
  }, [undoStack, onDeleteEvent, onSaveEvent, onDeleteTask, onSaveTask]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.tagName === "SELECT") {
        if ((e.metaKey || e.ctrlKey) && e.key === "k") {
          e.preventDefault();
          setIsCmdPaletteOpen((prev) => !prev);
        }
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setIsCmdPaletteOpen((prev) => !prev);
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        handleUndo();
        return;
      }

      switch (e.key.toLowerCase()) {
        case "t":
          e.preventDefault();
          setCurrentDate(new Date());
          break;
        case "d":
          e.preventDefault();
          setView("day");
          break;
        case "w":
          e.preventDefault();
          setView("week");
          break;
        case "m":
          e.preventDefault();
          setView("month");
          break;
        case "a":
          e.preventDefault();
          setView("agenda");
          break;
        case "j":
        case "arrowleft":
          e.preventDefault();
          navigatePeriod(-1);
          break;
        case "k":
        case "arrowright":
          e.preventDefault();
          navigatePeriod(1);
          break;
        case "escape":
          setIsModalOpen(false);
          setIsCmdPaletteOpen(false);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [navigatePeriod, handleUndo]);

  // NLP Quick Add Form Submission
  const handleNlpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nlpInput.trim()) return;

    const parsed = parseNaturalLanguageEvent(nlpInput, currentDate);
    const newEv: EventItem = {
      id: "ev-" + Date.now(),
      title: parsed.title,
      date: parsed.date,
      time: parsed.time,
      durationMin: parsed.durationMin,
      cat: parsed.cat,
      recur: "none",
      reminder: true,
      notes: parsed.hasVideo ? " Video Call: https://meet.google.com/new" : undefined,
      by: me.email,
    };

    onSaveEvent(newEv);
    setUndoStack((prev) => [...prev, { type: "add_event", event: newEv }]);
    setQuickAddFeedback(`Created: "${newEv.title}" on ${newEv.date} at ${newEv.time} (${newEv.durationMin}m)`);
    setNlpInput("");
    setTimeout(() => setQuickAddFeedback(""), 4500);
  };

  // Add Task to Backlog
  const handleAddTask = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTaskTitle.trim()) return;
    const task: CalendarTask = {
      id: "ctask-" + Date.now(),
      title: newTaskTitle.trim(),
      estimatedMin: newTaskDuration,
      priority: newTaskPriority,
      category: "task",
      done: false,
      createdAt: Date.now(),
    };
    onSaveTask(task);
    setUndoStack((prev) => [...prev, { type: "add_task", task }]);
    setNewTaskTitle("");
  };

  // Convert Task to Scheduled Calendar Event (Time-Blocking)
  const scheduleTask = useCallback((task: CalendarTask, dateStr: string, timeStr = "11:00") => {
    const uid =
      typeof crypto !== "undefined" && "randomUUID" in crypto
        ? crypto.randomUUID().slice(0, 8)
        : task.id;
    const newEv: EventItem = {
      id: `ev-tb-${uid}`,
      title: `[Task] ${task.title}`,
      date: dateStr,
      time: timeStr,
      durationMin: task.estimatedMin,
      cat: "task",
      recur: "none",
      done: task.done,
      notes: `Time-blocked task (${task.priority} priority)`,
      by: me.email,
    };
    onSaveEvent(newEv);
    onDeleteTask(task.id);
  }, [me.email, onDeleteTask, onSaveEvent]);

  // Auto-Rollover Overdue Uncompleted Tasks
  const handleAutoRollover = () => {
    const today = todayKey();
    const overdueEvents = events.filter((e) => e.cat === "task" && !e.done && e.date < today);
    if (overdueEvents.length === 0) {
      toast("No overdue uncompleted tasks found.", "warn");
      return;
    }
    overdueEvents.forEach((e) => {
      onSaveEvent({ ...e, date: today, time: "10:00" });
    });
    toast(`Rolled over ${overdueEvents.length} overdue task(s) to today!`);
  };

  // Filtered Events
  const filteredEvents = useMemo(() => {
    return events.filter((e) => activeCategories[e.cat] ?? true);
  }, [events, activeCategories]);

  // "Next Up" Upcoming Meeting / Event Bar
  const nextUp = useMemo(() => {
    const now = new Date();
    const todayStr = dateKey(now);
    const nowMin = now.getHours() * 60 + now.getMinutes();

    const upcomingList = events
      .filter((e) => {
        if (e.date < todayStr) return false;
        if (e.date === todayStr) {
          if (!e.time) return true;
          const [h, m] = e.time.split(":").map(Number);
          return h * 60 + m >= nowMin - 15; // show if happening now or within 15 mins
        }
        return true;
      })
      .sort((a, b) => (a.date + (a.time || "00:00")).localeCompare(b.date + (b.time || "00:00")));

    return upcomingList[0] || null;
  }, [events]);

  // Date range calculation for views
  const visibleDates = useMemo(() => {
    const base = startOfDay(currentDate);
    if (view === "day") {
      return [base];
    } else if (view === "threeDay") {
      return [base, addDays(base, 1), addDays(base, 2)];
    } else if (view === "week") {
      const dayOfWeek = base.getDay();
      const sunday = addDays(base, -dayOfWeek);
      return Array.from({ length: 7 }, (_, i) => addDays(sunday, i));
    }
    return [base];
  }, [currentDate, view]);

  const hours = Array.from({ length: 24 }, (_, i) => i);

  return (
    <div className="space-y-4">
      {/* 1. Next Up Meeting Bar */}
      {nextUp && (
        <div className="p-3.5 px-4 rounded-2xl glass border border-pink-400/30 shadow-lg flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 bg-gradient-to-r from-pink-500/15 via-purple-500/10 to-indigo-500/15">
          <div className="flex items-center gap-3">
            <span className="p-2 rounded-xl bg-pink-500/20 text-pink-300 text-lg"></span>
            <div>
              <div className="text-[10px] uppercase font-bold tracking-wider text-pink-300">
                Next Up • {nextUp.date === todayKey() ? "Today" : nextUp.date} {nextUp.time && `@ ${nextUp.time}`}
              </div>
              <div className="text-sm font-bold text-white flex items-center gap-2">
                {nextUp.title}
                <span className="text-[10px] font-normal px-2 py-0.5 rounded-full bg-white/10 text-white/80">
                  {nextUp.durationMin || 30} mins
                </span>
                {bufferMin > 0 && (
                  <span className="text-[10px] text-amber-300 bg-amber-400/10 px-1.5 py-0.5 rounded">
                    +{bufferMin}m buffer
                  </span>
                )}
              </div>
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto justify-end">
            {nextUp.notes?.includes("http") ? (
              <a
                href={nextUp.notes.match(/https?:\/\/[^\s]+/)?.[0]}
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-bold transition shadow"
              >
                 Join Call
              </a>
            ) : (
              <a
                href="https://meet.google.com/new"
                target="_blank"
                rel="noreferrer"
                className="px-4 py-1.5 rounded-xl bg-pink-500/30 hover:bg-pink-500/40 text-pink-200 border border-pink-400/30 text-xs font-semibold transition"
              >
                 Start Video
              </a>
            )}
            <button
              onClick={() => {
                setModalEvent(nextUp);
                setIsModalOpen(true);
              }}
              className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-medium transition"
            >
              Details
            </button>
          </div>
        </div>
      )}

      {/* 2. Controls & Quick-Add NLP Bar */}
      <div className="glass rounded-2xl p-4 border border-white/20 space-y-3">
        {/* NLP Natural Language Input */}
        <form onSubmit={handleNlpSubmit} className="relative flex items-center gap-2">
          <div className="relative flex-1">
            <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-pink-300"></span>
            <input
              type="text"
              placeholder='Quick-Add: "Doctor visit tomorrow 10am for 45m with video" or "Dinner Friday 7pm"...'
              value={nlpInput}
              onChange={(e) => setNlpInput(e.target.value)}
              className="w-full pl-9 pr-24 py-2.5 text-xs sm:text-sm rounded-xl glass-input placeholder:text-white/40"
            />
            <button
              type="submit"
              className="absolute right-1.5 top-1/2 -translate-y-1/2 px-3 py-1.5 rounded-lg bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold transition shadow"
            >
              Add Event
            </button>
          </div>
        </form>

        {quickAddFeedback && (
          <div className="text-xs text-emerald-300 font-medium px-2 py-1 rounded bg-emerald-500/10 border border-emerald-500/20 animate-fadeIn">
            ✓ {quickAddFeedback}
          </div>
        )}

        {/* View Switcher, Period Navigator & Settings */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1 border-t border-white/10">
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentDate(new Date())}
              className="px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition"
              title="Shortcut: T"
            >
              Today
            </button>
            <div className="flex items-center rounded-xl bg-white/10 p-0.5">
              <button
                type="button"
                onClick={() => navigatePeriod(-1)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#F6EFE6] hover:bg-white/10 transition"
                title="Shortcut: J / Left Arrow"
                aria-label="Previous"
              >
                <ChevronLeft className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => navigatePeriod(1)}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[#F6EFE6] hover:bg-white/10 transition"
                title="Shortcut: K / Right Arrow"
                aria-label="Next"
              >
                <ChevronRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
              </button>
            </div>
            <span className="text-sm font-bold text-white pl-2">
              {currentDate.toLocaleDateString("en-US", { month: "short", year: "numeric" })}
            </span>
          </div>

          {/* View Mode Buttons */}
          <div className="flex items-center gap-1 p-1 rounded-xl bg-white/10 backdrop-blur-md">
            {(["day", "threeDay", "week", "month", "agenda"] as ViewMode[]).map((m) => (
              <button
                key={m}
                onClick={() => setView(m)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold capitalize transition ${
                  view === m ? "bg-white text-gray-900 shadow-md font-bold" : "text-white/70 hover:text-white"
                }`}
              >
                {m === "threeDay" ? "3-Day" : m}
              </button>
            ))}
          </div>

          {/* Auxiliary Options: Secondary Timezone & Buffer */}
          <div className="flex items-center gap-2">
            <select
              value={secondaryTz}
              onChange={(e) => setSecondaryTz(e.target.value)}
              className="px-2.5 py-1 text-xs rounded-xl glass-input"
              title="Secondary timezone column"
            >
              <option value="none">TZ: Single</option>
              {TIMEZONES.filter((t) => t.id !== "local").map((t) => (
                <option key={t.id} value={t.id}>{t.label}</option>
              ))}
            </select>

            <select
              value={bufferMin}
              onChange={(e) => setBufferMin(Number(e.target.value))}
              className="px-2.5 py-1 text-xs rounded-xl glass-input"
              title="Buffer after events"
            >
              <option value="0">0m Buffer</option>
              <option value="5">5m Buffer</option>
              <option value="10">10m Buffer</option>
            </select>

            <button
              onClick={() => setIsCmdPaletteOpen(true)}
              className="px-2.5 py-1 text-xs rounded-xl bg-white/10 hover:bg-white/20 text-white/90 font-medium transition"
              title="Shortcut: Cmd/Ctrl + K"
            >
              ⌘K
            </button>
          </div>
        </div>
      </div>

      {/* 3. Main Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Sidebar: Categories & Filter Toggles (Desktop only, 2 cols) */}
        <div className="hidden lg:block lg:col-span-2 space-y-4">
          <div className="glass rounded-2xl p-4 border border-white/15 space-y-3">
            <h4 className="text-xs font-bold text-white/80 uppercase tracking-wider">Categories</h4>
            <div className="space-y-1.5">
              {CATEGORIES.map((c) => (
                <label
                  key={c.k}
                  className="flex items-center gap-2 text-xs text-white/85 cursor-pointer hover:text-white select-none py-1"
                >
                  <input
                    type="checkbox"
                    checked={activeCategories[c.k]}
                    onChange={() =>
                      setActiveCategories((prev) => ({ ...prev, [c.k]: !prev[c.k] }))
                    }
                    className="rounded"
                  />
                  <span className="w-2.5 h-2.5 rounded-full" style={{ background: c.color }} />
                  <span>{c.emoji} {c.label}</span>
                </label>
              ))}
            </div>
          </div>

          {/* Quick Shortcuts Helper Card */}
          <div className="glass rounded-2xl p-3.5 border border-white/10 text-[11px] text-white/60 space-y-1.5">
            <div className="font-bold text-white/80 uppercase tracking-wider text-[10px]">Shortcuts</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">T</kbd> Jump to Today</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">D/W/M/A</kbd> Switch Views</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">J / K</kbd> Prev / Next</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">⌘K</kbd> Command Palette</div>
            <div><kbd className="px-1.5 py-0.5 rounded bg-white/10 text-white font-mono">⌘Z</kbd> Undo</div>
          </div>
        </div>

        {/* Center: Main Calendar Grid (7 cols on lg) */}
        <div className="lg:col-span-7 space-y-4">
          {/* Day / 3-Day / Week Time Grid */}
          {(view === "day" || view === "threeDay" || view === "week") && (
            <div className="glass rounded-2xl border border-white/20 overflow-hidden shadow-xl">
              {/* Header Days Row */}
              <div className="grid grid-cols-[50px_repeat(auto-fit,minmax(0,1fr))] border-b border-white/15 bg-white/5 text-xs font-bold text-white">
                <div className="p-2 text-center text-white/50 text-[10px]">Time</div>
                {visibleDates.map((d) => {
                  const isToday = dateKey(d) === todayKey();
                  return (
                    <div
                      key={dateKey(d)}
                      className={`p-2.5 text-center border-l border-white/10 ${
                        isToday ? "bg-pink-500/20 text-pink-200" : ""
                      }`}
                    >
                      <div className="text-[10px] uppercase font-semibold text-white/60">
                        {d.toLocaleDateString("en-US", { weekday: "short" })}
                      </div>
                      <div className={`text-sm ${isToday ? "font-black underline" : ""}`}>
                        {d.getDate()}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Time Slots Grid (00:00 - 23:00) */}
              <div className="relative max-h-[580px] overflow-y-auto divide-y divide-white/5 text-xs">
                {/* Red Live Time Indicator Line */}
                {visibleDates.some((d) => dateKey(d) === todayKey()) && (
                  <div
                    className="absolute left-0 right-0 z-20 pointer-events-none flex items-center"
                    style={{ top: `${(currentTimeMinutes / 1440) * 1440}px` }}
                  >
                    <span className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1 animate-ping" />
                    <div className="h-[2px] bg-red-500 flex-1 opacity-80" />
                  </div>
                )}

                {hours.map((h) => {
                  const hourStr = `${pad(h)}:00`;
                  return (
                    <div key={h} className="grid grid-cols-[50px_repeat(auto-fit,minmax(0,1fr))] min-h-[52px]">
                      {/* Hour Label */}
                      <div className="p-1.5 text-center text-[10px] text-white/50 border-r border-white/10 select-none">
                        {hourStr}
                        {secondaryTz !== "none" && (
                          <div className="text-[9px] text-pink-300/70">
                            {pad((h + Math.floor(TIMEZONES.find((t) => t.id === secondaryTz)?.offsetHours || 0) + 24) % 24)}:00
                          </div>
                        )}
                      </div>

                      {/* Day Columns */}
                      {visibleDates.map((d) => {
                        const dStr = dateKey(d);
                        // Find events in this hour
                        const dayEvs = filteredEvents.filter((e) => {
                          if (e.date !== dStr) return false;
                          const evHour = parseInt((e.time || "09:00").split(":")[0], 10);
                          return evHour === h;
                        });

                        return (
                          <div
                            key={dStr}
                            onClick={() => {
                              setModalEvent({
                                title: "",
                                date: dStr,
                                time: hourStr,
                                durationMin: 30,
                                cat: "plan",
                                recur: "none",
                              });
                              setIsModalOpen(true);
                            }}
                            className="p-1 border-l border-white/5 hover:bg-white/5 transition relative cursor-pointer min-h-[52px]"
                          >
                            {dayEvs.map((ev) => (
                              <div
                                key={ev.id}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setModalEvent(ev);
                                  setIsModalOpen(true);
                                }}
                                className="rounded-lg p-1.5 mb-1 text-[11px] font-semibold text-white shadow-md border border-white/20 transition hover:scale-[1.01] flex items-center justify-between"
                                style={{ background: catMeta(ev.cat).color + "cc" }}
                              >
                                <div className="truncate flex items-center gap-1">
                                  {ev.cat === "task" && (
                                    <input
                                      type="checkbox"
                                      checked={ev.done || false}
                                      onChange={(e) => {
                                        e.stopPropagation();
                                        onSaveEvent({ ...ev, done: !ev.done });
                                      }}
                                      className="rounded"
                                    />
                                  )}
                                  <span className={ev.done ? "line-through opacity-70" : ""}>
                                    {ev.title}
                                  </span>
                                </div>
                                <span className="text-[9px] opacity-80 shrink-0 ml-1">
                                  {ev.time}
                                </span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Month View */}
          {view === "month" && (
            <div className="glass rounded-2xl p-4 border border-white/20 space-y-3">
              <div className="grid grid-cols-7 gap-1 text-center text-xs font-bold text-white/70">
                {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((day) => (
                  <div key={day} className="py-1">{day}</div>
                ))}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {Array.from({ length: 35 }, (_, idx) => {
                  const firstOfMonth = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1);
                  const startOffset = firstOfMonth.getDay();
                  const cellDate = new Date(currentDate.getFullYear(), currentDate.getMonth(), 1 - startOffset + idx);
                  const k = dateKey(cellDate);
                  const isCurMonth = cellDate.getMonth() === currentDate.getMonth();
                  const isToday = k === todayKey();
                  const cellEvs = filteredEvents.filter((e) => e.date === k);

                  return (
                    <div
                      key={k}
                      onClick={() => {
                        setCurrentDate(cellDate);
                        setView("day");
                      }}
                      className={`min-h-[70px] p-1.5 rounded-xl border transition cursor-pointer flex flex-col justify-between ${
                        isToday
                          ? "bg-pink-500/20 border-pink-400/50 shadow"
                          : isCurMonth
                          ? "bg-white/5 border-white/10 hover:bg-white/15"
                          : "bg-black/20 border-white/5 opacity-40"
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`text-xs font-bold ${isToday ? "text-pink-300" : "text-white"}`}>
                          {cellDate.getDate()}
                        </span>
                        {cellEvs.length > 0 && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-white/20 text-white font-mono">
                            {cellEvs.length}
                          </span>
                        )}
                      </div>
                      <div className="space-y-0.5 mt-1 overflow-hidden">
                        {cellEvs.slice(0, 2).map((ev) => (
                          <div
                            key={ev.id}
                            className="text-[9px] truncate px-1 py-0.5 rounded text-white font-medium"
                            style={{ background: catMeta(ev.cat).color + "aa" }}
                          >
                            {ev.title}
                          </div>
                        ))}
                        {cellEvs.length > 2 && (
                          <div className="text-[8px] text-white/60 text-right">
                            +{cellEvs.length - 2} more
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Agenda / List View */}
          {view === "agenda" && (
            <div className="glass rounded-2xl p-5 border border-white/20 space-y-4">
              <h3 className="text-sm font-bold text-white flex items-center justify-between">
                <span> Agenda &amp; Upcoming Schedule</span>
                <span className="text-xs text-white/60">{filteredEvents.length} events scheduled</span>
              </h3>
              {filteredEvents.length === 0 ? (
                <div className="p-8 text-center text-xs text-white/60">
                  No upcoming events scheduled. Add one using the Quick-Add bar above.
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[550px] overflow-y-auto">
                  {filteredEvents
                    .sort((a, b) => (a.date + (a.time || "00:00")).localeCompare(b.date + (b.time || "00:00")))
                    .map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded-xl p-3 glass-soft border border-white/10 flex items-center justify-between gap-3 hover:border-white/20 transition"
                      >
                        <div className="flex items-center gap-3">
                          <span className="text-lg">{catMeta(ev.cat).emoji}</span>
                          <div>
                            <div className="font-bold text-xs sm:text-sm text-white flex items-center gap-2">
                              {ev.cat === "task" && (
                                <input
                                  type="checkbox"
                                  checked={ev.done || false}
                                  onChange={() => onSaveEvent({ ...ev, done: !ev.done })}
                                  className="rounded"
                                />
                              )}
                              <span className={ev.done ? "line-through opacity-60" : ""}>
                                {ev.title}
                              </span>
                            </div>
                            <div className="text-[11px] text-white/70">
                               {ev.date} {ev.time && `•  ${ev.time}`} ({ev.durationMin || 30} mins)
                            </div>
                            {ev.notes && (
                              <div className="text-[10px] text-white/50 truncate max-w-sm mt-0.5">
                                {ev.notes}
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            onClick={() => {
                              setModalEvent(ev);
                              setIsModalOpen(true);
                            }}
                            className="px-2.5 py-1 text-xs rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => {
                              onDeleteEvent(ev.id);
                              setUndoStack((prev) => [...prev, { type: "delete_event", event: ev }]);
                            }}
                            className="text-xs text-red-300 hover:text-red-200 p-1"
                          >
                            ✕
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Right Sidebar: Task Backlog & Time-Blocking (3 cols on lg) */}
        <div className="lg:col-span-3 space-y-4">
          <div className="glass rounded-2xl p-4 border border-white/20 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-bold text-white flex items-center gap-1.5 uppercase tracking-wider">
                <span></span> Task Backlog ({calendarTasks.length})
              </h4>
              <button
                onClick={handleAutoRollover}
                className="text-[10px] px-2 py-1 rounded-lg bg-amber-500/20 text-amber-200 hover:bg-amber-500/30 font-medium transition"
                title="Roll overdue tasks to today"
              >
                 Auto-Rollover
              </button>
            </div>

            {/* Quick Add Task Form */}
            <form onSubmit={handleAddTask} className="space-y-2">
              <input
                type="text"
                placeholder="New backlog task..."
                value={newTaskTitle}
                onChange={(e) => setNewTaskTitle(e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded-xl glass-input"
              />
              <div className="flex items-center gap-2">
                <select
                  value={newTaskDuration}
                  onChange={(e) => setNewTaskDuration(Number(e.target.value))}
                  className="px-2 py-1 text-xs rounded-lg glass-input flex-1"
                >
                  <option value={15}>15m</option>
                  <option value={30}>30m</option>
                  <option value={45}>45m</option>
                  <option value={60}>60m</option>
                  <option value={90}>90m</option>
                </select>
                <select
                  value={newTaskPriority}
                  onChange={(e) => setNewTaskPriority(e.target.value as CalendarTask["priority"])}
                  className="px-2 py-1 text-xs rounded-lg glass-input flex-1"
                >
                  <option value="urgent">Urgent </option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
                <button
                  type="submit"
                  className="px-3 py-1 text-xs rounded-lg bg-pink-500 hover:bg-pink-400 text-white font-bold transition"
                >
                  +
                </button>
              </div>
            </form>

            {/* Backlog Items List */}
            <div className="space-y-2 max-h-[380px] overflow-y-auto">
              {calendarTasks.length === 0 ? (
                <div className="text-center p-4 text-xs text-white/50">
                  No unscheduled tasks. Create one above to time-block onto your calendar.
                </div>
              ) : (
                calendarTasks.map((t) => (
                  <div
                    key={t.id}
                    className="p-2.5 rounded-xl glass-soft border border-white/10 hover:border-white/25 transition space-y-2"
                  >
                    <div className="flex items-start justify-between gap-1">
                      <div className="font-semibold text-xs text-white">{t.title}</div>
                      <button
                        onClick={() => onDeleteTask(t.id)}
                        className="text-[10px] text-red-300 hover:text-red-200"
                        title="Delete task"
                      >
                        ✕
                      </button>
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-white/70">
                      <span className="px-1.5 py-0.5 rounded bg-white/10">
                         {t.estimatedMin}m • {t.priority}
                      </span>
                      {/* One-click Time-Block onto Active Day */}
                      <button
                        onClick={() => scheduleTask(t, dateKey(currentDate))}
                        className="px-2 py-1 rounded bg-pink-500/30 hover:bg-pink-500/50 text-pink-200 font-bold transition"
                        title="Time-block onto today's calendar"
                      >
                         Block Today
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 4. Event Details & Creation Modal / Slide-up Sheet */}
      {isModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={() => setIsModalOpen(false)}
        >
          <div
            className="glass rounded-t-3xl sm:rounded-3xl max-w-lg w-full p-6 border border-white/20 shadow-2xl space-y-4 animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span></span> {modalEvent.id ? "Edit Event" : "Create New Event"}
              </h3>
              <button
                onClick={() => setIsModalOpen(false)}
                className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center text-sm"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Event Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Dinner Date, Team Sync"
                  value={modalEvent.title || ""}
                  onChange={(e) => setModalEvent({ ...modalEvent, title: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Date</label>
                  <input
                    type="date"
                    value={modalEvent.date || todayKey()}
                    onChange={(e) => setModalEvent({ ...modalEvent, date: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Time</label>
                  <input
                    type="time"
                    value={modalEvent.time || "10:00"}
                    onChange={(e) => setModalEvent({ ...modalEvent, time: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Duration (minutes)</label>
                  <input
                    type="number"
                    min={15}
                    step={15}
                    value={modalEvent.durationMin || 30}
                    onChange={(e) => setModalEvent({ ...modalEvent, durationMin: Number(e.target.value) })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  />
                </div>
                <div>
                  <label className="text-[11px] text-white/70 block mb-1 font-medium">Category</label>
                  <select
                    value={modalEvent.cat || "plan"}
                    onChange={(e) => setModalEvent({ ...modalEvent, cat: e.target.value as EventCategory })}
                    className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.k} value={c.k}>{c.emoji} {c.label}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[11px] text-white/70 block mb-1 font-medium">Notes &amp; Video Link</label>
                <textarea
                  rows={2}
                  placeholder="Meeting links, location, agenda..."
                  value={modalEvent.notes || ""}
                  onChange={(e) => setModalEvent({ ...modalEvent, notes: e.target.value })}
                  className="w-full px-3 py-2 text-xs rounded-xl glass-input"
                />
              </div>

              {/* 1-Click Video Link Toggle Helper */}
              <button
                type="button"
                onClick={() => {
                  const currentNotes = modalEvent.notes || "";
                  if (!currentNotes.includes("meet.google.com")) {
                    setModalEvent({
                      ...modalEvent,
                      notes: currentNotes ? `${currentNotes}\n https://meet.google.com/new` : " https://meet.google.com/new",
                    });
                  }
                }}
                className="text-[11px] text-pink-300 hover:text-pink-200 underline font-medium"
              >
                + Add Google Meet / Video Link Placeholder
              </button>
            </div>

            <div className="flex items-center justify-between pt-3 border-t border-white/10">
              {modalEvent.id ? (
                <button
                  type="button"
                  onClick={() => {
                    if (modalEvent.id) onDeleteEvent(modalEvent.id);
                    setIsModalOpen(false);
                  }}
                  className="text-xs text-red-300 hover:text-red-200 font-semibold"
                >
                  Delete Event
                </button>
              ) : <div />}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!modalEvent.title) return;
                    const saved: EventItem = {
                      id: modalEvent.id || "ev-" + Date.now(),
                      title: modalEvent.title,
                      date: modalEvent.date || todayKey(),
                      time: modalEvent.time || "10:00",
                      durationMin: modalEvent.durationMin || 30,
                      cat: modalEvent.cat || "plan",
                      recur: modalEvent.recur || "none",
                      notes: modalEvent.notes,
                      by: me.email,
                    };
                    onSaveEvent(saved);
                    setUndoStack((prev) => [...prev, { type: "add_event", event: saved }]);
                    setIsModalOpen(false);
                  }}
                  className="px-5 py-2 rounded-xl bg-pink-500 hover:bg-pink-400 text-white text-xs font-bold shadow-md"
                >
                  Save Event
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Command Palette (Cmd+K) Modal */}
      {isCmdPaletteOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
          onClick={() => setIsCmdPaletteOpen(false)}
        >
          <div
            className="glass rounded-2xl max-w-lg w-full overflow-hidden border border-white/20 shadow-2xl space-y-3 p-4 animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/50"></span>
              <input
                type="text"
                autoFocus
                placeholder="Search events, commands, switch views..."
                value={cmdSearch}
                onChange={(e) => setCmdSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-2.5 text-sm rounded-xl glass-input"
              />
            </div>

            <div className="max-h-60 overflow-y-auto space-y-1 text-xs">
              <div className="text-[10px] uppercase font-bold text-white/50 px-2 py-1">Quick Actions</div>
              <button
                onClick={() => {
                  setCurrentDate(new Date());
                  setIsCmdPaletteOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white flex items-center justify-between"
              >
                <span> Jump to Today</span>
                <kbd className="text-[10px] text-white/50 font-mono">T</kbd>
              </button>
              <button
                onClick={() => {
                  setView("day");
                  setIsCmdPaletteOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white flex items-center justify-between"
              >
                <span> Switch to 1-Day View</span>
                <kbd className="text-[10px] text-white/50 font-mono">D</kbd>
              </button>
              <button
                onClick={() => {
                  setView("week");
                  setIsCmdPaletteOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white flex items-center justify-between"
              >
                <span> Switch to Week View</span>
                <kbd className="text-[10px] text-white/50 font-mono">W</kbd>
              </button>
              <button
                onClick={() => {
                  handleAutoRollover();
                  setIsCmdPaletteOpen(false);
                }}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-amber-300"
              >
                 Roll Over Overdue Tasks to Today
              </button>

              {/* Event Matches */}
              {cmdSearch.trim() && (
                <>
                  <div className="text-[10px] uppercase font-bold text-white/50 px-2 pt-2">Matching Events</div>
                  {events
                    .filter((e) => e.title.toLowerCase().includes(cmdSearch.toLowerCase()))
                    .slice(0, 5)
                    .map((e) => (
                      <button
                        key={e.id}
                        onClick={() => {
                          setModalEvent(e);
                          setIsCmdPaletteOpen(false);
                          setIsModalOpen(true);
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/10 text-white flex items-center justify-between"
                      >
                        <span className="font-semibold">{e.title}</span>
                        <span className="text-white/60">{e.date}</span>
                      </button>
                    ))}
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 6. Mobile Floating Action Button (FAB) (under 640px) */}
      <div className="sm:hidden fixed bottom-20 right-5 z-30">
        <button
          onClick={() => {
            setModalEvent({
              title: "",
              date: todayKey(),
              time: "10:00",
              durationMin: 30,
              cat: "plan",
              recur: "none",
            });
            setIsModalOpen(true);
          }}
          aria-label="Create Event"
          className="w-14 h-14 rounded-full bg-pink-500 hover:bg-pink-400 text-white shadow-2xl flex items-center justify-center text-2xl font-bold active:scale-95 transition"
        >
          +
        </button>
      </div>
    </div>
  );
}
