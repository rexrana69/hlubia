"use client";
import React, { useEffect, useState } from "react";
import {
  Activity, BookOpen, Briefcase, Clock, CloudRain, Coffee,
  Gamepad2, Headphones, Heart, Moon, Pencil, Sparkles, Utensils, X
} from "lucide-react";
import type { CoupleVibeStatus } from "../lib/store";

interface VibeStatusProps {
  myEmail: string;
  partnerEmail?: string;
  partnerName?: string;
  vibeStatus?: Record<string, CoupleVibeStatus>;
  onSetVibe: (iconKey: string, text: string) => void;
  onSendLovePulse?: (iconKey: string) => void;
}

const PRESET_VIBES = [
  { key: "headphones", text: "Lo-Fi Beats & Chill" },
  { key: "sparkles", text: "Thinking About You" },
  { key: "book", text: "Study Session / Focus" },
  { key: "coffee", text: "Coffee & Daydreams" },
  { key: "moon", text: "Sleepy Evening Mood" },
  { key: "activity", text: "Training / Gym" },
  { key: "utensils", text: "Craving Late Dinner" },
  { key: "gamepad", text: "Gaming Session" },
  { key: "rain", text: "Rainy Window Thoughts" },
  { key: "briefcase", text: "Deep Work Mode" },
];

function VibeIcon({ k, className = "w-4 h-4" }: { k?: string; className?: string }) {
  switch (k) {
    case "headphones": case "🎧": return <Headphones className={className} strokeWidth={1.6} />;
    case "book": case "📚": return <BookOpen className={className} strokeWidth={1.6} />;
    case "coffee": case "☕": return <Coffee className={className} strokeWidth={1.6} />;
    case "moon": case "😴": return <Moon className={className} strokeWidth={1.6} />;
    case "activity": case "🏃": return <Activity className={className} strokeWidth={1.6} />;
    case "utensils": case "🍕": return <Utensils className={className} strokeWidth={1.6} />;
    case "gamepad": case "🎮": return <Gamepad2 className={className} strokeWidth={1.6} />;
    case "rain": case "🌧️": return <CloudRain className={className} strokeWidth={1.6} />;
    case "briefcase": case "💼": return <Briefcase className={className} strokeWidth={1.6} />;
    case "heart": case "💞": case "💓": return <Heart className={className} strokeWidth={1.6} />;
    case "clock": return <Clock className={className} strokeWidth={1.6} />;
    default: return <Sparkles className={className} strokeWidth={1.6} />;
  }
}

export default function VibeStatus({
  myEmail,
  partnerEmail,
  partnerName = "Partner",
  vibeStatus = {},
  onSetVibe,
  onSendLovePulse,
}: VibeStatusProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [customIcon] = useState("sparkles");
  const [customText, setCustomText] = useState("");
  const [nowTs, setNowTs] = useState<number>(0);

  useEffect(() => {
    const update = () => setNowTs(Date.now());
    const t0 = window.setTimeout(update, 0);
    const id = window.setInterval(update, 60000);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(id);
    };
  }, []);

  const myVibe = vibeStatus[myEmail.toLowerCase()];
  const partnerVibe = partnerEmail ? vibeStatus[partnerEmail.toLowerCase()] : undefined;

  const formatTime = (ts: number) => {
    if (!nowTs) return "Recent";
    const min = Math.round((nowTs - ts) / 60000);
    if (min < 1) return "Just now";
    if (min < 60) return `${min}m ago`;
    const hrs = Math.round(min / 60);
    return hrs < 24 ? `${hrs}h ago` : "Earlier";
  };

  return (
    <div className="mb-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        {/* Partner Presence */}
        <div className="rounded-2xl bg-[#171233]/72 backdrop-blur-xl border border-white/[0.08] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#3A2148] border border-[#E7A0B6]/25 text-[#E7A0B6] flex items-center justify-center shrink-0">
              <VibeIcon k={partnerVibe?.emoji || "heart"} className="w-[18px] h-[18px]" />
            </div>
            <div className="truncate">
              <div className="text-[10px] font-semibold text-[#E7A0B6] uppercase tracking-[0.14em] flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-[#E7A0B6]" />
                {partnerName}&apos;s Presence
              </div>
              <div className="text-[13px] font-medium text-[#F6EFE6] truncate mt-0.5">
                {partnerVibe ? partnerVibe.text : "Waiting for their update..."}
              </div>
              {partnerVibe && <div className="text-[10px] text-[#F6EFE6]/45">{formatTime(partnerVibe.ts)}</div>}
            </div>
          </div>
          {onSendLovePulse && (
            <button
              onClick={() => onSendLovePulse("heart")}
              className="px-3 py-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold transition hover:brightness-105 flex items-center gap-1.5 shrink-0"
            >
              <Activity className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Pulse</span>
            </button>
          )}
        </div>

        {/* My State */}
        <div className="rounded-2xl bg-[#171233]/72 backdrop-blur-xl border border-white/[0.08] p-3.5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#3A2148]/70 border border-[#F3D7A1]/22 text-[#F3D7A1] flex items-center justify-center shrink-0">
              <VibeIcon k={myVibe?.emoji || "clock"} className="w-[18px] h-[18px]" />
            </div>
            <div className="truncate">
              <div className="text-[10px] font-semibold text-[#F3D7A1] uppercase tracking-[0.14em]">
                My State
              </div>
              <div className="text-[13px] font-medium text-[#F6EFE6] truncate mt-0.5">
                {myVibe ? myVibe.text : "Tap to share your vibe"}
              </div>
              {myVibe && <div className="text-[10px] text-[#F6EFE6]/45">{formatTime(myVibe.ts)}</div>}
            </div>
          </div>
          <button
            onClick={() => setIsOpen(!isOpen)}
            className="px-3 py-1.5 rounded-xl bg-white/[0.05] hover:bg-[#3A2148] border border-white/[0.08] text-[#F6EFE6]/85 text-xs font-medium transition flex items-center gap-1.5 shrink-0"
          >
            {isOpen ? <X className="w-3.5 h-3.5" /> : <Pencil className="w-3.5 h-3.5" />}
            <span className="hidden xs:inline">{isOpen ? "Close" : "Edit"}</span>
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="mt-3 rounded-2xl bg-[#121218]/95 backdrop-blur-2xl border border-white/10 p-4 text-white animate-slideUp">
          <div className="flex items-center justify-between pb-2.5 border-b border-white/[0.08] mb-3">
            <div>
              <h4 className="text-xs font-semibold text-[#E5C9A8] tracking-wide uppercase">Update Current State</h4>
              <p className="text-[11px] text-zinc-400">Synced directly to your partner&apos;s header</p>
            </div>
            <button onClick={() => setIsOpen(false)} className="text-zinc-400 hover:text-white p-1">
              <X className="w-4 h-4" />
            </button>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 mb-3">
            {PRESET_VIBES.map((v) => (
              <button
                key={v.text}
                onClick={() => { onSetVibe(v.key, v.text); setIsOpen(false); }}
                className="px-2.5 py-2 rounded-xl bg-white/[0.03] hover:bg-[#DFC49D]/12 border border-white/[0.08] hover:border-[#DFC49D]/35 text-left transition flex items-center gap-2 group"
              >
                <span className="text-[#DFC49D] shrink-0"><VibeIcon k={v.key} className="w-3.5 h-3.5" /></span>
                <span className="text-[11px] text-zinc-300 group-hover:text-white truncate">{v.text}</span>
              </button>
            ))}
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!customText.trim()) return;
              onSetVibe(customIcon, customText.trim());
              setCustomText("");
              setIsOpen(false);
            }}
            className="flex gap-2 pt-2 border-t border-white/[0.08]"
          >
            <input
              type="text"
              placeholder="Write a custom state..."
              value={customText}
              onChange={(e) => setCustomText(e.target.value)}
              maxLength={45}
              className="flex-1 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/10 text-xs text-white placeholder-zinc-500 focus:outline-none focus:border-[#DFC49D]/50"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-xl bg-gradient-to-br from-[#E7CFA9] to-[#C49D69] text-[#09090D] text-xs font-bold"
            >
              Save
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
