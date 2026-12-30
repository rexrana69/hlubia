"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Bell, Calendar as CalendarIcon, Check, Printer, Trash2, Upload, X } from "lucide-react";
import { NEPALI_13, WORLD_13, ZODIAC_OF_WORLD, festivalsFor, type Region } from "@/lib/soren-core";
import {
  CATEGORIES,
  catMeta,
  cellToDate,
  dateKey,
  emptyTracker,
  eventsOnDay,
  markDay,
  pad,
  parseICS,
  parseKey,
  startOfDay,
  streakInfo,
  streakMessage,
  toICS,
  todayKey,
  upcoming,
  type EventCategory,
  type EventItem,
  type Recurrence,
  type Tracker,
} from "@/lib/calendar";
import { encodeEmail } from "@/lib/firebase-client";
import { saveUser, type CoupleData, type User } from "@/lib/store";
import { luxConfirm, toast } from "@/components/LuxDialogs";

type CalView = "grid" | "agenda";

export default function CalendarLegacyTab({
  me,
  setMe,
  data,
  persist,
}: {
  me: User;
  setMe: (u: User) => void;
  data: CoupleData;
  persist: (d: CoupleData) => Promise<void>;
}) {
  const [sys, setSys] = useState<"World" | "Nepali">("World");
  const [mi, setMi] = useState(3);
  const [region, setRegion] = useState<Region>((me.region as Region) || "Nepal");
  const [view, setView] = useState<CalView>("grid");
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState<EventCategory | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);

  const months = sys === "World" ? WORLD_13 : NEPALI_13;
  const month = months[mi % 13];
  const events = useMemo(() => data.events ?? [], [data.events]);
  const birth = useMemo(
    () => parseKey(me.realBirthday || new Date().toISOString().slice(0, 10)),
    [me.realBirthday]
  );

  const [notifyOk, setNotifyOk] = useState(
    () => typeof Notification !== "undefined" && Notification.permission === "granted"
  );
  const askNotify = async () => {
    if (typeof Notification !== "undefined") {
      await Notification.requestPermission();
      setNotifyOk(Notification.permission === "granted");
    }
  };

  useEffect(() => {
    if (!notifyOk) return;
    const check = () => {
      const now = new Date();
      const todayK = dateKey(now);
      const in30 = new Date(now.getTime() + 30 * 60000);
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      for (const ev of events) {
        if (!ev.reminder || ev.done) continue;
        if (
          ev.date === todayK &&
          ev.time &&
          ev.time >= hhmm &&
          ev.time <= `${pad(in30.getHours())}:${pad(in30.getMinutes())}`
        ) {
          new Notification(`Hlubia — ${ev.title}`, { body: ev.notes || "Event starting soon" });
        }
      }
    };
    const iv = setInterval(check, 60000);
    check();
    return () => clearInterval(iv);
  }, [notifyOk, events]);

  const saveEvents = (next: EventItem[]) => void persist({ ...data, events: next });

  const [draft, setDraft] = useState<Partial<EventItem>>({});
  const [showForm, setShowForm] = useState(false);
  const submitEvent = () => {
    if (!draft.title?.trim() || !draft.date) return;
    const ev: EventItem = {
      id: `e${Date.now()}`,
      title: draft.title.trim(),
      notes: draft.notes || "",
      date: draft.date,
      time: draft.time,
      durationMin: draft.durationMin || 60,
      endDate: draft.endDate,
      cat: draft.cat || "other",
      recur: draft.recur || "none",
      reminder: draft.reminder || false,
      by: me.email,
    };
    saveEvents([...events, ev]);
    setDraft({});
    setShowForm(false);
    toast("Event saved");
  };

  const [pStart, setPStart] = useState(me.periodStart || "");
  const savePeriod = () => {
    const u = { ...me, periodStart: pStart, periodCycle: me.periodCycle || 28 };
    setMe(u);
    void saveUser(u);
    toast("Period marker saved");
  };
  const isPeriod = (d: Date) => {
    if (!pStart) return false;
    const s = parseKey(pStart);
    const cyc = (me.periodCycle || 28) * 86400000;
    const diff = Math.floor((startOfDay(d).getTime() - startOfDay(s).getTime()) / 86400000);
    if (diff < 0) return false;
    return diff % cyc < 5;
  };

  const isMale = me.gender === "male";
  const trackerKey = encodeEmail(me.email);
  const tracker: Tracker = isMale ? (me.trackers?.[trackerKey] ?? emptyTracker()) : emptyTracker();
  const saveTracker = (t: Tracker) => {
    const u: User = { ...me, trackers: { ...(me.trackers ?? {}), [trackerKey]: t } };
    setMe(u);
    void saveUser(u);
  };
  const st = streakInfo(tracker);

  const download = (name: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
  };

  const searchHits = useMemo(() => {
    if (!q.trim()) return null;
    const needle = q.toLowerCase();
    return events.filter((e) => (e.title + " " + (e.notes || "")).toLowerCase().includes(needle));
  }, [q, events]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-semibold text-base mr-auto flex items-center gap-2 text-[#F3D7A1]">
          <CalendarIcon className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
          13-Month × 28-Day · BS &amp; Trackers
        </h2>
        <button type="button" onClick={() => setView("grid")} className={`tabpill px-3 py-1 text-xs font-medium cursor-pointer ${view === "grid" ? "tabpill-active" : ""}`}>Grid</button>
        <button type="button" onClick={() => setView("agenda")} className={`tabpill px-3 py-1 text-xs font-medium cursor-pointer ${view === "agenda" ? "tabpill-active" : ""}`}>Agenda</button>
        <button type="button" onClick={() => { setShowForm((s) => !s); setDraft((d) => ({ ...d, date: d.date || dateKey(new Date()) })); }} className="btn-grad px-3 py-1 text-xs cursor-pointer">+ New event</button>
      </div>

      <div className="flex flex-wrap gap-2 mt-2 text-xs">
        <select value={sys} onChange={(e) => setSys(e.target.value as "World" | "Nepali")} className="px-2 py-1.5 rounded-lg">
          <option>World</option>
          <option>Nepali</option>
        </select>
        <select value={mi} onChange={(e) => setMi(Number(e.target.value))} className="px-2 py-1.5 rounded-lg">
          {months.map((m, i) => (
            <option key={m} value={i}>
              {m}
              {sys === "World" ? ` (${(ZODIAC_OF_WORLD as Record<string, string>)[m] ?? ""})` : ""}
            </option>
          ))}
        </select>
        <select value={region} onChange={(e) => setRegion(e.target.value as Region)} className="px-2 py-1.5 rounded-lg">
          {["Nepal", "India", "China", "EU", "All"].map((r) => (
            <option key={r}>{r}</option>
          ))}
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as EventCategory | "all")} className="px-2 py-1.5 rounded-lg">
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => (
            <option key={c.k} value={c.k}>{c.label}</option>
          ))}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events…" className="glass-input flex-1 min-w-[140px] px-3 py-1.5" />
        <button type="button" onClick={() => download("hlubia-calendar.ics", toICS(events, "Hlubia"), "text/calendar")} className="tabpill px-3 py-1.5 font-medium cursor-pointer">.ics</button>
        <label className="tabpill px-3 py-1.5 font-medium cursor-pointer inline-flex items-center gap-1">
          <Upload className="w-3 h-3" /> Import
          <input
            type="file"
            accept=".ics"
            className="hidden"
            onChange={(e) => {
              const fl = e.target.files?.[0];
              if (!fl) return;
              fl.text().then((t) => {
                const parsed = parseICS(t);
                saveEvents([...events, ...parsed]);
                toast(`Imported ${parsed.length} events`);
              });
            }}
          />
        </label>
        <button type="button" onClick={() => window.print()} className="tabpill px-2.5 py-1.5 cursor-pointer" title="Print calendar">
          <Printer className="w-3.5 h-3.5" />
        </button>
        {!notifyOk ? (
          <button type="button" onClick={() => void askNotify()} className="tabpill px-3 py-1.5 font-medium inline-flex items-center gap-1 cursor-pointer">
            <Bell className="w-3 h-3" /> Reminders
          </button>
        ) : (
          <span className="chip self-center">Reminders on</span>
        )}
      </div>

      <div className="text-xs text-[#F6EFE6]/85 mt-2 glass-soft rounded-xl p-2.5">
        {region} · {month}: {festivalsFor(month, region).join(" • ") || "quiet month — make your own ritual"}
        {month === "Sol" && <> · Valentine&apos;s = <b>July 6 (Sol 6 · Gemini)</b></>}
      </div>

      {showForm && (
        <div className="glass-soft rounded-xl p-3 mt-2 text-xs space-y-2">
          <input value={draft.title || ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Event title" className="glass-input w-full px-3 py-2" />
          <textarea value={draft.notes || ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Notes / details" rows={2} className="glass-input w-full px-3 py-2" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input type="date" value={draft.date || ""} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="glass-input px-2 py-2" />
            <input type="time" value={draft.time || ""} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className="glass-input px-2 py-2" />
            <input type="number" min={5} step={5} value={draft.durationMin || 60} onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })} title="minutes" className="glass-input px-2 py-2" />
            <input type="date" value={draft.endDate || ""} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} title="multi-day end (optional)" className="glass-input px-2 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={draft.cat || "other"} onChange={(e) => setDraft({ ...draft, cat: e.target.value as EventCategory })} className="px-2 py-2 rounded-lg">
              {CATEGORIES.map((c) => (
                <option key={c.k} value={c.k}>{c.label}</option>
              ))}
            </select>
            <select value={draft.recur || "none"} onChange={(e) => setDraft({ ...draft, recur: e.target.value as Recurrence })} className="px-2 py-2 rounded-lg">
              <option value="none">Does not repeat</option>
              <option value="daily">Every day</option>
              <option value="weekly">Every week</option>
              <option value="monthly">Every month</option>
              <option value="yearly">Every year</option>
            </select>
          </div>
          <label className="flex items-center gap-2">
            <input type="checkbox" checked={draft.reminder || false} onChange={(e) => setDraft({ ...draft, reminder: e.target.checked })} />
            Remind me 30 min before
          </label>
          <div className="flex gap-2">
            <button type="button" onClick={submitEvent} className="btn-grad px-4 py-2 cursor-pointer">Save event</button>
            <button type="button" onClick={() => { setShowForm(false); setDraft({}); }} className="tabpill px-4 py-2 font-medium cursor-pointer">Cancel</button>
          </div>
        </div>
      )}

      {searchHits && (
        <div className="glass-soft rounded-xl p-2 mt-2 text-xs">
          <b>{searchHits.length} match{searchHits.length === 1 ? "" : "es"}</b>
          {searchHits.slice(0, 8).map((e) => (
            <div key={e.id} className="mt-1">
              {e.title} <span className="opacity-70">· {e.date}{e.time ? ` ${e.time}` : ""}{e.recur !== "none" ? ` · repeats ${e.recur}` : ""}</span>
            </div>
          ))}
        </div>
      )}

      {view === "grid" ? (
        <div className="grid grid-cols-7 gap-1 mt-2">
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
            const real = cellToDate(mi, d, birth);
            const k = dateKey(real);
            const dayEvents = eventsOnDay(events, k).filter((e) => catFilter === "all" || e.cat === catFilter);
            const isVal = sys === "World" && month === "Sol" && d === 6;
            const per = isPeriod(real);
            const track = tracker.logs[k];
            const isToday = k === todayKey();
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelected(k)}
                className={`relative rounded-lg p-1 min-h-[58px] text-left text-[11px] border transition cursor-pointer ${
                  isVal ? "bg-[#E7A0B6]/25 border-[#E7A0B6]/60" : isToday ? "bg-[#3A2148] border-[#F3D7A1]/50" : "bg-white/[0.04] border-white/[0.08] hover:bg-white/[0.08]"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold">{d}</span>
                  <span className="opacity-55">{real.getDate()}/{real.getMonth() + 1}</span>
                </div>
                {isVal && <div className="text-[9px] text-[#E7A0B6] font-medium">Val</div>}
                {per && <div className="text-[9px] text-[#C4786A]">Cycle</div>}
                {track === "clean" && <div className="text-[9px] text-emerald-300">Clean</div>}
                {track === "slip" && <div className="text-[9px] text-[#C4786A]">Reset</div>}
                <div className="absolute bottom-1 left-1 right-1 flex flex-wrap gap-0.5">
                  {dayEvents.slice(0, 4).map((e) => (
                    <span key={e.id} title={`${e.time || ""} ${e.title}`} className="w-1.5 h-1.5 rounded-full" style={{ background: catMeta(e.cat).color }} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-2 space-y-1">
          {upcoming(events, 60).filter((e) => catFilter === "all" || e.cat === catFilter).length === 0 && (
            <p className="text-xs text-[#F6EFE6]/65">Nothing scheduled in the next 60 days.</p>
          )}
          {upcoming(events, 60)
            .filter((e) => catFilter === "all" || e.cat === catFilter)
            .map((e, i, arr) => (
              <div key={e.id + i}>
                {(i === 0 || arr[i - 1].date !== e.date) && (
                  <div className="text-[11px] font-semibold text-[#F3D7A1]/75 mt-2 uppercase tracking-wide">
                    {new Date(e.date).toDateString()}
                  </div>
                )}
                <div className="glass-soft rounded-lg px-3 py-2 flex items-center gap-2 mt-1">
                  <span className="w-1 h-8 rounded-full" style={{ background: catMeta(e.cat).color }} />
                  <div className="flex-1 min-w-0">
                    <div className="text-sm font-medium truncate">{e.time ? `${e.time} · ` : ""}{e.title}</div>
                    {e.notes && <div className="text-[11px] text-[#F6EFE6]/65 truncate">{e.notes}</div>}
                    <div className="text-[10px] text-[#F6EFE6]/50">
                      {catMeta(e.cat).label}{e.recur !== "none" ? ` · repeats ${e.recur}` : ""}{e.by ? ` · by ${e.by.split("@")[0]}` : ""}
                    </div>
                  </div>
                  <button type="button" onClick={() => saveEvents(events.map((x) => (x.id === e.id ? { ...x, done: !x.done } : x)))} className="chip cursor-pointer">
                    {e.done ? "Done" : "Mark done"}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      if (await luxConfirm(`Delete "${e.title}"?`)) {
                        saveEvents(events.filter((x) => x.id !== e.id));
                        toast("Event deleted");
                      }
                    }}
                    className="chip cursor-pointer"
                    aria-label={`Delete ${e.title}`}
                  >
                    <Trash2 className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
        </div>
      )}

      {selected && (
        <div className="glass-soft rounded-xl p-3 mt-3 text-xs">
          <div className="flex items-center gap-2">
            <b className="text-sm">{new Date(selected).toDateString()}</b>
            <button type="button" onClick={() => setSelected(null)} className="ml-auto chip cursor-pointer inline-flex items-center gap-1">
              <X className="w-3 h-3" /> Close
            </button>
          </div>
          {isPeriod(parseKey(selected)) && <div className="mt-1 text-[#C4786A]">Cycle window</div>}
          {tracker.logs[selected] && (
            <div className="mt-1">{tracker.logs[selected] === "clean" ? "Clean day" : "Reset logged"}</div>
          )}
          {eventsOnDay(events, selected).filter((e) => catFilter === "all" || e.cat === catFilter).length === 0 ? (
            <p className="text-[#F6EFE6]/55 mt-1">No events.</p>
          ) : (
            eventsOnDay(events, selected).map((e) => (
              <div key={e.id} className="mt-1 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: catMeta(e.cat).color }} />
                <span>{e.time || "all day"} · {e.title}</span>
              </div>
            ))
          )}
        </div>
      )}

      <div className="glass-soft rounded-xl p-3 mt-3 text-xs">
        <div className="font-semibold mb-1.5 text-[#F3D7A1]">Period marker (private)</div>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} className="glass-input px-2 py-1.5" />
          <input
            type="number"
            value={me.periodCycle || 28}
            onChange={(e) => {
              const u = { ...me, periodCycle: Number(e.target.value) };
              setMe(u);
              void saveUser(u);
            }}
            title="cycle days"
            className="glass-input px-2 py-1.5 w-24"
          />
          <button type="button" onClick={savePeriod} className="btn-grad px-3 py-1.5 cursor-pointer">Save</button>
        </div>
      </div>

      {isMale && (
        <div className="glass rounded-2xl p-4 mt-3">
          <div className="flex items-center gap-2">
            <div className="font-semibold text-[#F3D7A1]">Private Self-Mastery Streak</div>
            <span className="chip">private</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-center">
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-serif text-[#F3D7A1] tabular-nums">{st.current}</div><div className="text-[10px] opacity-70">current days</div></div>
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-serif text-[#F3D7A1] tabular-nums">{st.best}</div><div className="text-[10px] opacity-70">best ever</div></div>
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-serif text-[#F3D7A1] tabular-nums">{st.total}</div><div className="text-[10px] opacity-70">total clean</div></div>
          </div>
          <p className="text-xs mt-2 text-[#F6EFE6]/75">{streakMessage(st.current)}</p>
          <div className="flex flex-wrap gap-2 mt-2 items-center">
            <button type="button" onClick={() => { saveTracker(markDay(tracker, todayKey(), "clean")); toast("Logged clean day"); }} className="btn-grad px-3 py-2 text-xs inline-flex items-center gap-1 cursor-pointer">
              <Check className="w-3.5 h-3.5" /> Mark today clean
            </button>
            <button
              type="button"
              onClick={async () => {
                if (await luxConfirm("Log a relapse? Streak resets to 0. Stay honest — that's how it works.")) {
                  saveTracker(markDay(tracker, todayKey(), "slip"));
                  toast("Logged reset", "warn");
                }
              }}
              className="tabpill px-3 py-2 text-xs font-medium cursor-pointer"
            >
              Relapse
            </button>
            <input type="date" value={tracker.start} onChange={(e) => saveTracker({ ...tracker, start: e.target.value })} title="streak start" className="glass-input px-2 py-1.5 text-xs" />
            <button
              type="button"
              onClick={async () => {
                if (await luxConfirm("Reset the whole tracker?")) {
                  saveTracker({ ...emptyTracker() });
                  toast("Tracker reset");
                }
              }}
              className="tabpill px-3 py-2 text-xs font-medium cursor-pointer"
            >
              Reset
            </button>
          </div>
          <p className="text-[10px] text-[#F6EFE6]/50 mt-2">Only you see this. Partner cannot view or change it.</p>
        </div>
      )}

      <p className="text-[10px] text-[#F6EFE6]/45 mt-3">Hlubia 13-month year (Ōkaraku → Lachar). Sol 6 = Valentine&apos;s (July 6). Export .ics to Google, Outlook, or Apple Calendar.</p>
    </div>
  );
}
