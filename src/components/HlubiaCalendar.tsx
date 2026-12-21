"use client";

import React, { useMemo, useState } from "react";
import { CalendarDays, ChevronDown, ChevronUp, Globe2, Heart, Plus, Sparkles, Trash2 } from "lucide-react";
import {
  HLUBIA_MONTHS,
  HLUBIA_ZODIAC_13,
  festivalsFor,
  gregorianToHlubia,
  type Region,
} from "@/lib/soren-core";
import type { EventItem } from "@/lib/calendar";
import { dateKey, todayKey, toICS } from "@/lib/calendar";

interface HlubiaCalendarProps {
  events: EventItem[];
  userEmail: string;
  initialRegion?: string;
  onSaveEvent: (ev: EventItem) => void;
  onDeleteEvent: (id: string) => void;
  onOpenProGrid?: () => void;
}

const REGIONS: Region[] = ["Nepal", "India", "China", "EU", "All"];

function parseQuickLine(input: string): { title: string; time?: string } {
  const timeMatch = input.match(/\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)?\b/i);
  if (!timeMatch) return { title: input.trim() };
  let hr = parseInt(timeMatch[1], 10);
  const min = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
  const ap = timeMatch[3]?.toLowerCase();
  if (ap === "pm" && hr < 12) hr += 12;
  if (ap === "am" && hr === 12) hr = 0;
  const hh = String(Math.min(23, hr)).padStart(2, "0");
  const mm = String(Math.min(59, min)).padStart(2, "0");
  const cleanTitle = input.replace(timeMatch[0], "").replace(/\s{2,}/g, " ").trim();
  return { title: cleanTitle || input.trim(), time: `${hh}:${mm}` };
}

export default function HlubiaCalendar({
  events = [],
  userEmail,
  initialRegion,
  onSaveEvent,
  onDeleteEvent,
  onOpenProGrid,
}: HlubiaCalendarProps) {
  const todayInfo = useMemo(() => gregorianToHlubia(new Date()), []);
  const [selectedMonthIdx, setSelectedMonthIdx] = useState(todayInfo.monthIdx);
  const [region, setRegion] = useState<Region>(() => {
    if (initialRegion === "India" || initialRegion === "China" || initialRegion === "EU" || initialRegion === "Nepal") {
      return initialRegion;
    }
    if (initialRegion === "Europe") return "EU";
    return "Nepal";
  });
  const [selectedDay, setSelectedDay] = useState<number>(todayInfo.day);
  const [quickText, setQuickText] = useState("");
  const [showZodiac, setShowZodiac] = useState(false);

  const monthMeta = HLUBIA_MONTHS[selectedMonthIdx] || HLUBIA_MONTHS[0];
  const monthFestivals = useMemo(() => festivalsFor(monthMeta.name, region), [monthMeta.name, region]);
  const todayFestivals = useMemo(() => festivalsFor(todayInfo.monthName, region), [todayInfo.monthName, region]);

  // Tag synthetic key per Hlubia date so notes persist cleanly in existing EventItem[]
  const hlubiaDateTag = `H-${monthMeta.name}-${selectedDay}`;

  const matchingEvents = useMemo(() => {
    return events.filter((e) => {
      if (e.notes?.includes(hlubiaDateTag)) return true;
      if (selectedMonthIdx === todayInfo.monthIdx && selectedDay === todayInfo.day && e.date === todayKey()) {
        return true;
      }
      return false;
    });
  }, [events, hlubiaDateTag, selectedMonthIdx, selectedDay, todayInfo]);

  const handleQuickAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim()) return;
    const { title, time } = parseQuickLine(quickText);
    const ev: EventItem = {
      id: `hlb_${Date.now()}`,
      title,
      date: todayKey(),
      time,
      durationMin: 60,
      cat: monthMeta.name === "Sol" && selectedDay === 6 ? "date" : "plan",
      recur: "none",
      notes: `${hlubiaDateTag} · ${monthMeta.name} ${selectedDay}`,
      by: userEmail,
    };
    onSaveEvent(ev);
    setQuickText("");
  };

  const downloadICS = () => {
    const blob = new Blob([toICS(events, "Hlubia")], { type: "text/calendar" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "hlubia-calendar.ics";
    a.click();
  };

  return (
    <div className="space-y-4">
      {/* Compact Hero: Today in 2 seconds (built for low patience) */}
      <div className="rounded-2xl bg-[#171233]/80 border border-white/[0.08] p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.18em] text-[#E7A0B6] font-semibold">
            <CalendarDays className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Today · Hlubia 13-Month</span>
          </div>
          <h2 className="font-serif text-2xl sm:text-3xl text-[#F3D7A1] mt-1">
            {todayInfo.monthName} {todayInfo.day}
          </h2>
          <p className="text-xs text-[#F6EFE6]/65 mt-0.5">
            {dateKey(new Date())} · Zodiac: <span className="text-[#F3D7A1] font-medium">{todayInfo.zodiac}</span>
            {todayFestivals.length > 0 ? ` · ${todayFestivals[0]}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setSelectedMonthIdx(3); // Sol
              setSelectedDay(6);      // July 6 — Valentine's
            }}
            className="px-3 py-1.5 rounded-xl bg-[#3A2148] hover:bg-[#492959] border border-[#E7A0B6]/35 text-[#E7A0B6] text-xs font-medium flex items-center gap-1.5 transition cursor-pointer"
          >
            <Heart className="w-3.5 h-3.5 fill-[#E7A0B6]/30" strokeWidth={1.6} />
            <span>Sol 6 · Valentine&apos;s</span>
          </button>
          <button
            type="button"
            onClick={() => setShowZodiac((s) => !s)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-[#3A2148]/60 border border-white/[0.08] text-[#F6EFE6]/80 text-xs font-medium flex items-center gap-1 transition cursor-pointer"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#F3D7A1]" strokeWidth={1.6} />
            <span>13 Zodiac</span>
            {showZodiac ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          {onOpenProGrid && (
            <button
              type="button"
              onClick={onOpenProGrid}
              className="px-3 py-1.5 rounded-xl bg-white/[0.04] hover:bg-[#3A2148]/60 border border-white/[0.08] text-[#F6EFE6]/75 text-xs font-medium transition cursor-pointer"
            >
              Time-Grid
            </button>
          )}
        </div>
      </div>

      {/* Expandable 13 Zodiac Table (exact dates incl. Ophiuchus) */}
      {showZodiac && (
        <div className="rounded-2xl bg-[#171233]/85 border border-white/[0.08] p-4 animate-fadeIn">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-serif text-lg text-[#F3D7A1]">13-Sign Zodiac (with Ophiuchus)</h3>
            <span className="text-[10px] uppercase tracking-[0.14em] text-[#F6EFE6]/45">Tap month to jump</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            {HLUBIA_ZODIAC_13.map((z) => {
              const isActive = z.sign === todayInfo.zodiac;
              return (
                <button
                  key={z.sign}
                  type="button"
                  onClick={() => {
                    const idx = HLUBIA_MONTHS.findIndex((m) => m.name === z.months[0]);
                    if (idx >= 0) setSelectedMonthIdx(idx);
                    setShowZodiac(false);
                  }}
                  className={`text-left px-3 py-2 rounded-xl border transition cursor-pointer ${
                    isActive
                      ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                      : "bg-white/[0.025] border-white/[0.06] hover:border-[#F3D7A1]/25 text-[#F6EFE6]/85"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-semibold">
                    <span>{z.sign}</span>
                    {isActive && <span className="text-[9px] uppercase tracking-wider text-[#E7A0B6]">Now</span>}
                  </div>
                  <div className="text-[11px] text-[#F6EFE6]/60 mt-0.5">{z.range}</div>
                  <div className="text-[10px] text-[#F3D7A1]/70 mt-0.5">{z.trait}</div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Region Pills + 13 Month Horizontal Pills */}
      <div className="flex flex-col gap-2.5">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <Globe2 className="w-3.5 h-3.5 text-[#F3D7A1]/70 mr-1" strokeWidth={1.6} />
            {REGIONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setRegion(r)}
                className={`px-2.5 py-1 rounded-full text-[11px] font-medium border transition cursor-pointer ${
                  region === r
                    ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                    : "bg-white/[0.03] border-white/[0.07] text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                }`}
              >
                {r}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={downloadICS}
            className="text-[11px] text-[#F6EFE6]/55 hover:text-[#F3D7A1] transition underline underline-offset-2 cursor-pointer"
          >
            Export .ics
          </button>
        </div>

        <div className="flex gap-1.5 overflow-x-auto no-scrollbar pb-1">
          {HLUBIA_MONTHS.map((m, idx) => {
            const active = idx === selectedMonthIdx;
            const isTodayMonth = idx === todayInfo.monthIdx;
            return (
              <button
                key={m.name}
                type="button"
                onClick={() => {
                  setSelectedMonthIdx(idx);
                  setSelectedDay(idx === todayInfo.monthIdx ? todayInfo.day : idx === 3 ? 6 : 1);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs whitespace-nowrap border transition flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1] font-semibold"
                    : "bg-[#171233]/55 border-white/[0.07] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
                }`}
              >
                <span className="text-[10px] opacity-55">{m.index}</span>
                <span>{m.name}</span>
                {m.name === "Sol" && <Heart className="w-2.5 h-2.5 text-[#E7A0B6] fill-[#E7A0B6]" />}
                {isTodayMonth && m.name !== "Sol" && (
                  <span className="w-1.5 h-1.5 rounded-full bg-[#E7A0B6]" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Clean Selected Month Header + Festivals */}
      <div className="rounded-2xl bg-[#171233]/72 border border-white/[0.08] p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h3 className="font-serif text-2xl text-[#F3D7A1]">
              {monthMeta.index}. {monthMeta.name}
            </h3>
            <p className="text-xs text-[#F6EFE6]/60">
              {monthMeta.gregorianHint} · {monthMeta.days} days · {monthMeta.seasonNote}
            </p>
          </div>
          {monthMeta.specialDay && (
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3A2148] border border-[#E7A0B6]/40 text-[#E7A0B6] text-xs font-medium self-start">
              <Heart className="w-3.5 h-3.5 fill-[#E7A0B6]" />
              <span>{monthMeta.specialDay.label}</span>
            </div>
          )}
        </div>

        {/* Regional Festival Chips */}
        <div className="flex flex-wrap gap-1.5">
          {monthFestivals.length === 0 ? (
            <span className="text-xs text-[#F6EFE6]/50">Quiet month in {region} — invent your own ritual.</span>
          ) : (
            monthFestivals.map((f) => (
              <span
                key={f}
                className="px-2.5 py-1 rounded-lg bg-[#3A2148]/55 border border-white/[0.08] text-[11px] text-[#F6EFE6]/90"
              >
                {f}
              </span>
            ))
          )}
        </div>

        {/* Clean Minimal Day Grid */}
        <div className="grid grid-cols-7 gap-1.5 pt-1">
          {Array.from({ length: monthMeta.days }, (_, i) => i + 1).map((d) => {
            const isSelected = d === selectedDay;
            const isTodayCell = selectedMonthIdx === todayInfo.monthIdx && d === todayInfo.day;
            const isValentines = monthMeta.name === "Sol" && d === 6;
            const tag = `H-${monthMeta.name}-${d}`;
            const hasEvent = events.some(
              (ev) =>
                ev.notes?.includes(tag) ||
                (selectedMonthIdx === todayInfo.monthIdx && d === todayInfo.day && ev.date === todayKey())
            );
            return (
              <button
                key={d}
                type="button"
                onClick={() => setSelectedDay(d)}
                className={`relative h-11 sm:h-12 rounded-xl border text-xs font-medium flex flex-col items-center justify-center transition cursor-pointer ${
                  isSelected
                    ? "bg-[#E7A0B6] border-[#E7A0B6] text-[#0A0714] font-semibold"
                    : isTodayCell
                    ? "bg-[#3A2148] border-[#E7A0B6]/55 text-[#F3D7A1]"
                    : isValentines
                    ? "bg-[#3A2148]/80 border-[#E7A0B6]/45 text-[#E7A0B6]"
                    : "bg-white/[0.025] border-white/[0.06] text-[#F6EFE6]/80 hover:border-[#F3D7A1]/30"
                }`}
              >
                <span className="tabular-nums">{d}</span>
                <div className="flex items-center gap-0.5 mt-0.5 h-1.5">
                  {isValentines && (
                    <Heart
                      className={`w-2.5 h-2.5 ${isSelected ? "text-[#0A0714] fill-[#0A0714]" : "text-[#E7A0B6] fill-[#E7A0B6]"}`}
                    />
                  )}
                  {hasEvent && !isValentines && (
                    <span className={`w-1.5 h-1.5 rounded-full ${isSelected ? "bg-[#0A0714]" : "bg-[#F3D7A1]"}`} />
                  )}
                </div>
              </button>
            );
          })}
        </div>

        {/* 1-Line Quick Add + Day Items (Zero Modal Friction) */}
        <div className="pt-3 border-t border-white/[0.08] space-y-2.5">
          <form onSubmit={handleQuickAdd} className="flex gap-2">
            <input
              type="text"
              value={quickText}
              onChange={(e) => setQuickText(e.target.value)}
              placeholder={`Quick plan for ${monthMeta.name} ${selectedDay} (e.g. "Tea & walk 7pm")`}
              className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#0A0714]/60 border border-white/[0.08] text-xs text-[#F6EFE6] placeholder-[#F6EFE6]/40 focus:outline-none focus:border-[#E7A0B6]/60"
            />
            <button
              type="submit"
              className="px-4 py-2.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold flex items-center gap-1 hover:brightness-105 transition cursor-pointer shrink-0"
            >
              <Plus className="w-3.5 h-3.5" strokeWidth={2.2} />
              <span>Add</span>
            </button>
          </form>

          {matchingEvents.length > 0 && (
            <div className="space-y-1.5">
              {matchingEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-xl bg-[#0A0714]/45 border border-white/[0.06] text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-medium text-[#F6EFE6]">{ev.title}</span>
                    {ev.time && <span className="ml-2 text-[#F3D7A1]/80 tabular-nums">{ev.time}</span>}
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteEvent(ev.id)}
                    className="text-[#F6EFE6]/40 hover:text-[#C4786A] transition cursor-pointer"
                    aria-label="Remove plan"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
