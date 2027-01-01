"use client";

import React, { useEffect, useState } from "react";
import { Check, Compass, Moon, Palette, RotateCcw, Sparkles, X } from "lucide-react";

export interface BackgroundTheme {
  id: string;
  name: string;
  category: "pdf_mood" | "haven";
  previewUrl: string;
  color: string;
  palette: string;
  scrimOpacity: number;
}

export const BACKGROUND_THEMES: BackgroundTheme[] = [
  // --- Hlubia Local Candlelight Scenes (zero external load) ---
  {
    id: "rain-window",
    name: "Rain Window",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_rain_window.png",
    color: "#3A2148",
    palette: "Rain on glass, two mugs, brass lamp",
    scrimOpacity: 0.65,
  },
  {
    id: "two-chairs",
    name: "Two Chairs",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_two_chairs.png",
    color: "#221A45",
    palette: "Two armchairs, candlelit arched window",
    scrimOpacity: 0.68,
  },
  {
    id: "balcony-lights",
    name: "Balcony Lights",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_balcony_lights.png",
    color: "#3A2148",
    palette: "Gold fairy lights, twilight skyline",
    scrimOpacity: 0.68,
  },
  {
    id: "aurora-sky",
    name: "Aurora Sky",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_aurora_sky.png",
    color: "#171233",
    palette: "Minimal indigo sky, twin stars",
    scrimOpacity: 0.62,
  },
  {
    id: "tea-for-two",
    name: "Tea for Two",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_tea_for_two.png",
    color: "#2E1C36",
    palette: "Warm evening table, two cups",
    scrimOpacity: 0.66,
  },
  {
    id: "grain-arc",
    name: "Grain & Arc",
    category: "haven",
    previewUrl: "/wallpapers/hlubia_wall_grain_arc.png",
    color: "#171233",
    palette: "Quiet indigo, single gold arc",
    scrimOpacity: 0.56,
  },
  {
    id: "hlubia-room",
    name: "Candlelit Room",
    category: "haven",
    previewUrl: "/hlubia-room.png",
    color: "#3A2148",
    palette: "Warm lamp, midnight ink, two cups",
    scrimOpacity: 0.65,
  },
  {
    id: "hlubia-balcony",
    name: "Dusk Balcony",
    category: "haven",
    previewUrl: "/hlubia-balcony.png",
    color: "#171233",
    palette: "Twilight horizon, quiet rain, candle",
    scrimOpacity: 0.65,
  },

  // --- 8 Mood Themes ---
  {
    id: "calm",
    name: "Calm & Peaceful",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=75",
    color: "#0f766e",
    palette: "Misty slate, soft teal",
    scrimOpacity: 0.62,
  },
  {
    id: "loving",
    name: "Loving & Affectionate",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=900&q=75",
    color: "#831843",
    palette: "Muted blush, dusk rose",
    scrimOpacity: 0.62,
  },
  {
    id: "happy",
    name: "Warm Morning",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=75",
    color: "#b45309",
    palette: "Soft gold, coastal light",
    scrimOpacity: 0.62,
  },
  {
    id: "playful",
    name: "Open Road",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=900&q=75",
    color: "#047857",
    palette: "Warm peach, sunlit horizon",
    scrimOpacity: 0.62,
  },
  {
    id: "flirty",
    name: "Evening Bloom",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?auto=format&fit=crop&w=900&q=75",
    color: "#9d174d",
    palette: "Deep coral, twilight plum",
    scrimOpacity: 0.64,
  },
  {
    id: "passionate",
    name: "Parisian Dusk",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=900&q=75",
    color: "#881337",
    palette: "Crimson haze, amber sunset",
    scrimOpacity: 0.66,
  },
  {
    id: "sad",
    name: "Quiet Solitude",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=900&q=75",
    color: "#334155",
    palette: "Dusty blue, muted silver",
    scrimOpacity: 0.66,
  },
  {
    id: "tense",
    name: "Grounding Forest",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=900&q=75",
    color: "#3f3f46",
    palette: "Deep moss, calm charcoal",
    scrimOpacity: 0.68,
  },

  // --- Original Havens ---
  {
    id: "starlight",
    name: "Alpine Starlight",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=900&q=75",
    color: "#312e81",
    palette: "Indigo sky, starlight peaks",
    scrimOpacity: 0.65,
  },
  {
    id: "golden",
    name: "Golden Hour Coast",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=900&q=75",
    color: "#78350f",
    palette: "Amber light, ocean calm",
    scrimOpacity: 0.62,
  },
  {
    id: "kyoto",
    name: "Kyoto Blossoms",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=900&q=75",
    color: "#831843",
    palette: "Sakura dusk, warm bronze",
    scrimOpacity: 0.62,
  },
  {
    id: "candlelight",
    name: "Warm Cabin & Rain",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=900&q=75",
    color: "#451a03",
    palette: "Cedar warmth, soft rain",
    scrimOpacity: 0.66,
  },
  {
    id: "aurora",
    name: "Dancing Aurora",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=900&q=75",
    color: "#064e3b",
    palette: "Muted emerald, midnight blue",
    scrimOpacity: 0.66,
  },
  {
    id: "vintage",
    name: "Vintage Wildflowers",
    category: "haven",
    previewUrl: "/bg.jpg",
    color: "#1b1436",
    palette: "Acoustic vinyl, soft lavender",
    scrimOpacity: 0.6,
  },
];

interface BackgroundSelectorProps {
  currentTheme: string;
  onSelectTheme: (themeId: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export default function BackgroundSelector({
  currentTheme,
  onSelectTheme,
  isOpen,
  onClose,
}: BackgroundSelectorProps) {
  const [filter, setFilter] = useState<"all" | "pdf_mood" | "haven">("all");

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const moodCount = BACKGROUND_THEMES.filter((t) => t.category === "pdf_mood").length;
  const havenCount = BACKGROUND_THEMES.filter((t) => t.category === "haven").length;
  const filteredThemes = filter === "all" ? BACKGROUND_THEMES : BACKGROUND_THEMES.filter((t) => t.category === filter);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hlubia-theme-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/82 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      onClick={onClose}
    >
      <div
        className="rounded-[24px] bg-[#171233]/96 border border-white/[0.08] p-5 sm:p-6 w-full max-w-3xl shadow-[0_32px_80px_rgba(4,2,12,0.8)] animate-slideUp motion-reduce:animate-none max-h-[88vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#3A2148]/70 border border-white/[0.08] flex items-center justify-center text-[#F3D7A1] shrink-0">
              <Moon className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
            </div>
            <div>
              <h3
                id="hlubia-theme-title"
                className="font-serif text-lg sm:text-xl font-medium text-[#F3D7A1] flex items-center gap-2 flex-wrap"
              >
                <span>Atmosphere &amp; Mood</span>
                <span className="font-sans text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-full bg-[#3A2148]/60 border border-white/[0.08] text-[#F6EFE6]/70 hd-tnum">
                  {BACKGROUND_THEMES.length} scenes
                </span>
              </h3>
              <p className="text-xs text-[#F6EFE6]/55 mt-0.5">
                Tune the subtle ambient wash behind your Candlelight room.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close scene selector"
            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] text-[#F6EFE6]/70 hover:text-[#F6EFE6] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 my-4 overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer hd-tnum ${
              filter === "all"
                ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                : "bg-white/[0.04] border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
            }`}
          >
            <Sparkles className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>All ({BACKGROUND_THEMES.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("pdf_mood")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer hd-tnum ${
              filter === "pdf_mood"
                ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                : "bg-white/[0.04] border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
            }`}
          >
            <Palette className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Mood Palettes ({moodCount})</span>
          </button>
          <button
            type="button"
            onClick={() => setFilter("haven")}
            className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors whitespace-nowrap flex items-center gap-1.5 cursor-pointer hd-tnum ${
              filter === "haven"
                ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                : "bg-white/[0.04] border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
            }`}
          >
            <Compass className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Havens ({havenCount})</span>
          </button>
        </div>

        {/* Themes Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto pr-1 pb-2">
          {filteredThemes.map((theme) => {
            const isSelected = currentTheme === theme.id;
            return (
              <button
                key={theme.id}
                type="button"
                onClick={() => {
                  onSelectTheme(theme.id);
                  onClose();
                }}
                aria-pressed={isSelected}
                className={`group relative rounded-2xl overflow-hidden aspect-[4/3] border text-left flex flex-col justify-end p-2.5 bg-[#0A0714] transition-[border-color,transform] duration-200 motion-reduce:transition-none active:scale-[0.98] cursor-pointer ${
                  isSelected
                    ? "border-[#E7A0B6] ring-1 ring-[#E7A0B6]/40"
                    : "border-white/[0.08] hover:border-[#F3D7A1]/40"
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={theme.previewUrl}
                  alt={theme.name}
                  loading="lazy"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover opacity-85 transition-transform duration-300 ease-out motion-reduce:transition-none group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0A0714]/95 via-[#0A0714]/45 to-transparent" />

                <div className="relative z-10 w-full">
                  <div className="flex items-center justify-between gap-1.5">
                    <span className="text-xs font-medium text-[#F6EFE6] truncate">
                      {theme.name}
                    </span>
                    {isSelected && (
                      <span className="w-4 h-4 rounded-full bg-[#E7A0B6] text-[#0A0714] flex items-center justify-center shrink-0">
                        <Check className="w-2.5 h-2.5" strokeWidth={2.75} aria-hidden="true" />
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-[#F6EFE6]/55 truncate mt-0.5">
                    {theme.palette}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer */}
        <div className="pt-3.5 mt-2 border-t border-white/[0.08] text-xs text-[#F6EFE6]/50 flex flex-wrap items-center justify-between gap-2">
          <span>Ambient wash adapts softly to room sentiment.</span>
          <button
            type="button"
            onClick={() => {
              onSelectTheme("hlubia-room");
              onClose();
            }}
            className="inline-flex items-center gap-1.5 text-[#F3D7A1] hover:text-[#E7A0B6] transition-colors cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
            <span>Reset to Candlelit Room</span>
          </button>
        </div>
      </div>
    </div>
  );
}
