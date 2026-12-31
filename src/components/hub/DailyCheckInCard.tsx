"use client";

import React, { useEffect, useState } from "react";
import { Flame, Heart, Send } from "lucide-react";
import { MOOD_THEMES, type MoodKey } from "@/lib/soren-core";
import { encodeEmail } from "@/lib/firebase-client";
import { canUseApp, saveUser, type CoupleData, type User } from "@/lib/store";
import { toast } from "@/components/LuxDialogs";

const QUICK_MOODS: MoodKey[] = ["calm", "loving", "happy", "playful", "sad", "tense"];

function localDay(value: number): string | null {
  if (!Number.isFinite(value)) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export default function DailyCheckInCard({
  me,
  setMe,
  data,
  persist,
  onSendPulse,
}: {
  me: User;
  setMe: (u: User) => void;
  data: CoupleData;
  persist: (d: CoupleData) => Promise<void>;
  onSendPulse: () => void;
}) {
  const [selectedMood, setSelectedMood] = useState<MoodKey>((me.manualMood as MoodKey) || "loving");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);

  const [todayStr, setTodayStr] = useState("");
  useEffect(() => {
    const updateToday = () => setTodayStr(localDay(Date.now()) || "");
    updateToday();
    const timer = window.setInterval(updateToday, 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const checkInDays = new Set<string>(
    (data.diary || [])
      .filter((d) => d.by === me.email && d.title.startsWith("Daily Check-In"))
      .map((d) => localDay(d.ts))
      .filter((day): day is string => day !== null)
  );
  const alreadyCheckedInToday = checkInDays.has(todayStr);
  const trialOpen = canUseApp(me) || checkInDays.size < 3;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (checkInDays.has(localDay(Date.now()) || "")) {
      toast("You already checked in today.", "warn");
      return;
    }
    if (!trialOpen) {
      toast("3 free check-ins used. Pair Bundle unlocks the rest for life.", "warn");
      return;
    }
    if (!note.trim()) {
      toast("Write one short sentence about today.", "warn");
      return;
    }
    setSaving(true);
    try {
      const updatedUser: User = { ...me, manualMood: selectedMood };
      setMe(updatedUser);
      await saveUser(updatedUser);
      const entry = {
        id: `ci_${Date.now()}`,
        title: `Daily Check-In · ${MOOD_THEMES[selectedMood].label}`,
        text: note.trim(),
        by: me.email,
        ts: Date.now(),
      };
      await persist({
        ...data,
        moods: { ...(data.moods || {}), [encodeEmail(me.email)]: selectedMood },
        diary: [entry, ...(data.diary || [])],
      });
      setNote("");
      toast("Daily check-in saved");
    } finally {
      setSaving(false);
    }
  };

  const triggerPulse = () => {
    try {
      if (typeof navigator !== "undefined" && "vibrate" in navigator) {
        navigator.vibrate(35);
      }
    } catch {}
    onSendPulse();
  };

  return (
    <div className="mb-4 rounded-2xl bg-[#0A0714]/45 border border-white/[0.08] p-3.5 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span className="text-xs font-semibold text-[#F3D7A1]">How was today?</span>
          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#3A2148] text-[#F3D7A1] text-[10px] tabular-nums">
            <Flame className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.6} />
            {data.streak?.count || 1}d streak
          </span>
          {alreadyCheckedInToday && (
            <span className="text-[10px] text-emerald-300">Checked in</span>
          )}
          {!canUseApp(me) && (
            <span className="text-[10px] text-[#F6EFE6]/55 tabular-nums">
              {Math.max(0, 3 - checkInDays.size)} free left
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={triggerPulse}
          className="px-3 py-1 rounded-full bg-[#3A2148] hover:bg-[#E7A0B6] hover:text-[#0A0714] border border-[#E7A0B6]/35 text-[#E7A0B6] text-[11px] font-medium inline-flex items-center gap-1.5 transition cursor-pointer"
        >
          <Heart className="w-3 h-3" strokeWidth={1.8} />
          Thinking of you
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        {QUICK_MOODS.map((k) => {
          const active = selectedMood === k;
          return (
            <button
              key={k}
              type="button"
              onClick={() => setSelectedMood(k)}
              className={`px-2.5 py-1 rounded-full text-[11px] border transition cursor-pointer ${
                active
                  ? "bg-[#3A2148] border-[#E7A0B6]/60 text-[#F3D7A1] font-medium"
                  : "bg-white/[0.03] border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
              }`}
            >
              {MOOD_THEMES[k].label.split(" / ")[0]}
            </button>
          );
        })}
      </div>

      <form onSubmit={(e) => void handleSave(e)} className="flex gap-2">
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          maxLength={140}
          placeholder="One sentence from today..."
          className="glass-input flex-1 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={saving || alreadyCheckedInToday || !trialOpen}
          className="px-3.5 py-2 rounded-xl bg-[#E7A0B6] hover:brightness-105 disabled:opacity-50 text-[#0A0714] text-xs font-semibold inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
        >
          <Send className="w-3 h-3" strokeWidth={1.8} />
          {alreadyCheckedInToday ? "Logged" : "Log"}
        </button>
      </form>
    </div>
  );
}
