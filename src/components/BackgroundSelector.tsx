"use client";

import React, { useState } from "react";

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
  // --- 8 Mood Themes Coded Directly From PDF ---
  {
    id: "calm",
    name: "Calm & Peaceful",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80",
    color: "#0f766e",
    palette: "Pale cyan, misty blue, soft teal",
    scrimOpacity: 0.6,
  },
  {
    id: "loving",
    name: "Loving & Affectionate",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1522383225653-ed111181a951?auto=format&fit=crop&w=1200&q=80",
    color: "#831843",
    palette: "Blush pink, pastel rose, lavender",
    scrimOpacity: 0.6,
  },
  {
    id: "happy",
    name: "Happy & Cheerful",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=1200&q=80",
    color: "#b45309",
    palette: "Butter yellow, warm gold, bright orange",
    scrimOpacity: 0.6,
  },
  {
    id: "playful",
    name: "Playful Summer",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1469854523086-cc02fe5d8800?auto=format&fit=crop&w=1200&q=80",
    color: "#047857",
    palette: "Peach, bright yellow, fresh green",
    scrimOpacity: 0.6,
  },
  {
    id: "flirty",
    name: "Flirty Twilight",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?auto=format&fit=crop&w=1200&q=80",
    color: "#9d174d",
    palette: "Hot pink, coral, magenta",
    scrimOpacity: 0.6,
  },
  {
    id: "passionate",
    name: "High Romance & Sunset",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1502602898657-3e91760cbb34?auto=format&fit=crop&w=1200&q=80",
    color: "#881337",
    palette: "Deep rose, crimson, orange-pink sunset",
    scrimOpacity: 0.65,
  },
  {
    id: "sad",
    name: "Emotional Solitude",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1518495973542-4542c06a5843?auto=format&fit=crop&w=1200&q=80",
    color: "#334155",
    palette: "Dusty blue, grey, muted purple",
    scrimOpacity: 0.65,
  },
  {
    id: "tense",
    name: "Angry / Tense (Calming)",
    category: "pdf_mood",
    previewUrl: "https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80",
    color: "#3f3f46",
    palette: "Muted sage, warm grey, olive green",
    scrimOpacity: 0.65,
  },

  // --- Original Havens ---
  {
    id: "starlight",
    name: "Alpine Starlight",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1519681393784-d120267933ba?auto=format&fit=crop&w=1200&q=80",
    color: "#312e81",
    palette: "Indigo, stardust, deep violet",
    scrimOpacity: 0.65,
  },
  {
    id: "golden",
    name: "Golden Hour Coast",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1518199266791-5375a83190b7?auto=format&fit=crop&w=1200&q=80",
    color: "#78350f",
    palette: "Amber, golden waves, seafoam",
    scrimOpacity: 0.6,
  },
  {
    id: "kyoto",
    name: "Kyoto Blossoms",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1493976040374-85c8e12f0c0e?auto=format&fit=crop&w=1200&q=80",
    color: "#831843",
    palette: "Sakura pink, temple bronze, twilight",
    scrimOpacity: 0.6,
  },
  {
    id: "candlelight",
    name: "Warm Cabin & Rain",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1517256064527-09c73fc73e38?auto=format&fit=crop&w=1200&q=80",
    color: "#451a03",
    palette: "Cedar, warm hearth, raindrops",
    scrimOpacity: 0.65,
  },
  {
    id: "aurora",
    name: "Dancing Aurora",
    category: "haven",
    previewUrl: "https://images.unsplash.com/photo-1531366936337-7c912a4589a7?auto=format&fit=crop&w=1200&q=80",
    color: "#064e3b",
    palette: "Emerald, arctic cyan, violet curtain",
    scrimOpacity: 0.65,
  },
  {
    id: "vintage",
    name: "Vintage Wildflowers",
    category: "haven",
    previewUrl: "/bg.jpg",
    color: "#1b1436",
    palette: "Acoustic vinyl, lavender field",
    scrimOpacity: 0.55,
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

  if (!isOpen) return null;

  const filteredThemes = filter === "all" ? BACKGROUND_THEMES : BACKGROUND_THEMES.filter((t) => t.category === filter);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fadeIn select-none">
      <div className="rounded-3xl bg-slate-950/95 border border-white/20 p-6 w-full max-w-3xl shadow-2xl animate-slideUp max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-white/15">
          <div className="flex items-center gap-2.5">
            <span className="text-2xl"></span>
            <div>
              <h3 className="text-base md:text-lg font-bold text-white flex items-center gap-2">
                Atmosphere &amp; Mood Wallpapers
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-pink-500/20 border border-pink-400/40 text-pink-200 font-normal">
                  {BACKGROUND_THEMES.length} Curated Scenes
                </span>
              </h3>
              <p className="text-xs text-white/60">
                Pictures from the PDF mood palettes &amp; cinematic sanctuaries
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-white/60 hover:text-white p-1 text-lg rounded-full hover:bg-white/10 transition"
          >
            ✕
          </button>
        </div>

        {/* Filter Pills */}
        <div className="flex items-center gap-2 my-4">
          <button
            onClick={() => setFilter("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
              filter === "all" ? "bg-white text-gray-900 shadow" : "bg-white/10 text-white/70 hover:text-white"
            }`}
          >
            All Wallpapers ({BACKGROUND_THEMES.length})
          </button>
          <button
            onClick={() => setFilter("pdf_mood")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              filter === "pdf_mood" ? "bg-pink-500 text-white shadow" : "bg-white/10 text-white/70 hover:text-white"
            }`}
          >
            <span></span> PDF Mood Palettes (8)
          </button>
          <button
            onClick={() => setFilter("haven")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition flex items-center gap-1.5 ${
              filter === "haven" ? "bg-indigo-500 text-white shadow" : "bg-white/10 text-white/70 hover:text-white"
            }`}
          >
            <span></span> Cinematic Havens (6)
          </button>
        </div>

        {/* Themes Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 overflow-y-auto pr-1 pb-2">
          {filteredThemes.map((theme) => {
            const isSelected = currentTheme === theme.id;
            return (
              <button
                key={theme.id}
                onClick={() => {
                  onSelectTheme(theme.id);
                  onClose();
                }}
                className={`group relative rounded-2xl overflow-hidden aspect-[4/3] border-2 transition-all duration-300 text-left flex flex-col justify-end p-2.5 ${
                  isSelected
                    ? "border-pink-400 scale-[1.02] shadow-xl shadow-pink-500/25 ring-2 ring-pink-400/40"
                    : "border-white/15 hover:border-white/50 hover:scale-[1.01]"
                }`}
              >
                {/* Background Image */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={theme.previewUrl}
                  alt={theme.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                />

                {/* Dark gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/40 to-transparent" />

                {/* Content */}
                <div className="relative z-10">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white drop-shadow truncate">
                      {theme.name}
                    </span>
                    {isSelected && (
                      <span className="w-4 h-4 rounded-full bg-pink-500 text-white text-[10px] flex items-center justify-center font-bold">
                        ✓
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-pink-200/80 truncate drop-shadow mt-0.5">
                    {theme.palette}
                  </p>
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer info */}
        <div className="pt-3 border-t border-white/10 text-center text-xs text-white/50 flex items-center justify-between">
          <span>AI smoothly adapts ambient lighting to chat sentiment</span>
          <button
            onClick={() => {
              onSelectTheme("starlight");
              onClose();
            }}
            className="text-pink-300 hover:text-pink-200 underline"
          >
            Reset to Default Starlight
          </button>
        </div>
      </div>
    </div>
  );
}