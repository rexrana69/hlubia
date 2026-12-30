"use client";

import React, { useState } from "react";
import type { CoupleMemory } from "../lib/store";
import LuxurySelect from "./LuxurySelect";
import { luxConfirm, toast } from "./LuxDialogs";
import { Cake, Camera, Cherry, Flower2, Heart, Mail, Music2, Sparkles, Star, X } from "lucide-react";

interface AestheticScrapbookProps {
  memories: CoupleMemory[];
  userEmail: string;
  partnerName: string;
  onSaveMemory: (memory: CoupleMemory) => void;
  onDeleteMemory: (id: string) => void;
  onToggleLike: (id: string) => void;
}

const PRESET_INSPIRATIONS = [
  {
    title: "Golden Hour Stroll",
    url: "https://images.unsplash.com/photo-1516589178581-6cd7833ae3b2?auto=format&fit=crop&w=1000&q=80",
    filter: "goldenhour" as const,
    vibe: "unrealsunset",
  },
  {
    title: "Late Night City Glow",
    url: "https://images.unsplash.com/photo-1518173946687-a4c8a383392e?auto=format&fit=crop&w=1000&q=80",
    filter: "cyberpunk" as const,
    vibe: "3amtalks",
  },
  {
    title: "Vintage Coffee Date",
    url: "https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?auto=format&fit=crop&w=1000&q=80",
    filter: "vintage35mm" as const,
    vibe: "ourvibe",
  },
  {
    title: "Cozy Bed Head Morning",
    url: "https://images.unsplash.com/photo-1522075469751-3a6694fb2f61?auto=format&fit=crop&w=1000&q=80",
    filter: "dreamypastel" as const,
    vibe: "corememory",
  },
  {
    title: "Starry Night Camping",
    url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1000&q=80",
    filter: "polaroid" as const,
    vibe: "coreadventure",
  },
];

const STICKER_LIST = ["sparkles", "cherry", "mail", "flower", "star", "heart", "music", "cake"];

// Sticker keys are stored in Firebase; old emoji values still render correctly.
function StickerIcon({ k, className = "w-4 h-4" }: { k?: string; className?: string }) {
  switch (k) {
    case "cherry": case "": case "": return <Cherry className={className} strokeWidth={1.5} />;
    case "mail": case "": return <Mail className={className} strokeWidth={1.5} />;
    case "flower": case "": case "": return <Flower2 className={className} strokeWidth={1.5} />;
    case "star": case "": return <Star className={className} strokeWidth={1.5} />;
    case "heart": case "": case "": return <Heart className={className} strokeWidth={1.5} />;
    case "music": case "": return <Music2 className={className} strokeWidth={1.5} />;
    case "cake": case "": return <Cake className={className} strokeWidth={1.5} />;
    default: return <Sparkles className={className} strokeWidth={1.5} />;
  }
}

export default function AestheticScrapbook({
  memories = [],
  userEmail,
  partnerName,
  onSaveMemory,
  onDeleteMemory,
  onToggleLike,
}: AestheticScrapbookProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [caption, setCaption] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [aestheticFilter, setAestheticFilter] = useState<CoupleMemory["aestheticFilter"]>("vintage35mm");
  const [vibeTag, setVibeTag] = useState("ourvibe");
  const [selectedStickers, setSelectedStickers] = useState<string[]>(["sparkles"]);

  const handleAddSticker = (s: string) => {
    if (selectedStickers.includes(s)) {
      setSelectedStickers(selectedStickers.filter((x) => x !== s));
    } else {
      if (selectedStickers.length < 3) {
        setSelectedStickers([...selectedStickers, s]);
      }
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!caption.trim() || !imageUrl.trim()) return;

    const newMem: CoupleMemory = {
      id: "mem_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      caption: caption.trim(),
      imageUrl: imageUrl.trim(),
      aestheticFilter,
      vibeTag: vibeTag.trim() || "ourvibe",
      date: new Date().toISOString().split("T")[0],
      addedBy: userEmail,
      stickers: selectedStickers,
      likes: [],
      ts: Date.now(),
    };

    onSaveMemory(newMem);
    setCaption("");
    setImageUrl("");
    setIsAddOpen(false);
  };

  const filterClass = (f: CoupleMemory["aestheticFilter"]) => {
    switch (f) {
      case "vintage35mm":
        return "sepia-[0.25] contrast-110 saturate-125 hue-rotate-[-5deg]";
      case "goldenhour":
        return "sepia-[0.35] saturate-150 brightness-105 contrast-105";
      case "cyberpunk":
        return "contrast-125 saturate-175 hue-rotate-[15deg]";
      case "dreamypastel":
        return "brightness-110 contrast-90 saturate-90";
      case "noir":
        return "grayscale contrast-125 brightness-95";
      case "polaroid":
      default:
        return "contrast-105 saturate-110";
    }
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Header */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
            <span></span> Aesthetic Vibe Scrapbook &amp; Polaroids
          </h2>
          <p className="text-xs text-white/70 mt-0.5">
            Preserve your cute memories, 35mm film vibes, aesthetic polaroid cards, and retro love stickers.
          </p>
        </div>

        <button
          onClick={() => setIsAddOpen(true)}
          className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 via-rose-500 to-purple-600 hover:from-pink-600 hover:to-purple-700 text-white font-semibold text-xs shadow-lg shadow-pink-500/25 transition flex items-center gap-1.5"
        >
          <span></span> Post Polaroid Memory
        </button>
      </div>

      {/* Grid of Polaroid Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
        {memories.length === 0 ? (
          <div className="col-span-full rounded-3xl bg-white/5 border border-white/15 p-12 text-center text-white/60">
            <span className="text-4xl"></span>
            <h3 className="text-base font-bold text-white mt-3">Our Digital Polaroid Wall is Blank</h3>
            <p className="text-xs text-white/50 mt-1 max-w-md mx-auto">
              Post your first cute snapshot, golden hour selfie, or cozy memory with {partnerName || "your partner"}!
            </p>
            <button
              onClick={() => {
                const sample = PRESET_INSPIRATIONS[0];
                const sampleMem: CoupleMemory = {
                  id: "mem_" + Date.now(),
                  caption: "Our first sunset walk holding hands ",
                  imageUrl: sample.url,
                  aestheticFilter: sample.filter,
                  vibeTag: sample.vibe,
                  date: new Date().toISOString().split("T")[0],
                  addedBy: userEmail,
                  stickers: ["", ""],
                  likes: [userEmail],
                  ts: Date.now(),
                };
                onSaveMemory(sampleMem);
              }}
              className="mt-4 px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition"
            >
              Post Sample Polaroid
            </button>
          </div>
        ) : (
          memories.map((mem, index) => {
            const isLiked = mem.likes?.includes(userEmail);
            // Alternate slight rotation for realistic photo album feel (-2deg, 1.5deg, -1deg, etc.)
            const rotateDeg = index % 3 === 0 ? "-rotate-1" : index % 3 === 1 ? "rotate-1" : "rotate-0";

            return (
              <div
                key={mem.id}
                className={`bg-white/95 text-gray-900 rounded-2xl p-4 shadow-2xl transition-all duration-300 transform hover:scale-[1.02] hover:rotate-0 hover:shadow-pink-500/20 group relative ${rotateDeg}`}
              >
                {/* Vintage Tape on top */}
                <div className="absolute -top-3 left-1/2 transform -translate-x-1/2 w-16 h-5 bg-white/40 backdrop-blur-sm border border-black/5 rotate-[-2deg] rounded-sm pointer-events-none shadow-sm" />

                {/* Photo Frame */}
                <div className="relative aspect-square w-full rounded-xl overflow-hidden bg-gray-100 shadow-inner">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={mem.imageUrl}
                    alt={mem.caption}
                    className={`w-full h-full object-cover transition duration-500 group-hover:scale-105 ${filterClass(mem.aestheticFilter)}`}
                  />

                  {/* Vibe Tag Badge */}
                  <div className="absolute top-2.5 left-2.5 px-2.5 py-0.5 rounded-full bg-black/60 backdrop-blur-md text-[10px] font-bold text-white tracking-wide uppercase border border-white/20">
                    #{mem.vibeTag}
                  </div>

                  {/* Sticker Overlays */}
                  {mem.stickers && mem.stickers.length > 0 && (
                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1 bg-black/40 backdrop-blur-sm px-2 py-0.5 rounded-full">
                      {mem.stickers.map((stk, i) => (
                        <span key={i} className="text-sm drop-shadow">{stk}</span>
                      ))}
                    </div>
                  )}
                </div>

                {/* Polaroid Caption & Details */}
                <div className="mt-3.5 flex flex-col justify-between">
                  <p className="text-sm font-semibold text-gray-800 leading-snug tracking-tight font-sans">
                    {mem.caption}
                  </p>

                  <div className="mt-3 pt-2.5 border-t border-gray-200/80 flex items-center justify-between text-xs text-gray-500">
                    <span className="text-[10px] font-mono tracking-wider text-gray-400 uppercase">
                      {mem.date}
                    </span>

                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => onToggleLike(mem.id)}
                        className={`flex items-center gap-1 text-xs font-bold transition transform active:scale-125 ${
                          isLiked ? "text-rose-500" : "text-gray-400 hover:text-rose-400"
                        }`}
                      >
                        <Heart className="w-4 h-4" fill={isLiked ? "currentColor" : "none"} strokeWidth={1.6} />
                        <span>{mem.likes?.length || 0}</span>
                      </button>

                      <button
                        onClick={async () => {
                          if (await luxConfirm("Remove this memory card?")) {
                            onDeleteMemory(mem.id);
                            toast("Memory removed");
                          }
                        }}
                        className="text-gray-300 hover:text-rose-600 transition"
                        title="Delete photo"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Memory Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className="rounded-3xl bg-slate-900 border border-white/20 p-6 w-full max-w-lg shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span></span> Post Aesthetic Polaroid
              </h3>
              <button onClick={() => setIsAddOpen(false)} className="text-white/60 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleCreate} className="flex flex-col gap-4 mt-4">
              <div>
                <label className="text-xs text-white/80 block mb-1">Image URL or Pick Inspiration</label>
                <input
                  type="url"
                  required
                  placeholder="https://images.unsplash.com/..."
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
                {/* Presets shortcut */}
                <div className="flex items-center gap-1.5 mt-2 overflow-x-auto pb-1">
                  <span className="text-[10px] text-white/50 whitespace-nowrap">Aesthetic presets:</span>
                  {PRESET_INSPIRATIONS.map((preset) => (
                    <button
                      type="button"
                      key={preset.title}
                      onClick={() => {
                        setImageUrl(preset.url);
                        setAestheticFilter(preset.filter);
                        setVibeTag(preset.vibe);
                      }}
                      className="text-[10px] px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white/80 whitespace-nowrap transition"
                    >
                      {preset.title}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="text-xs text-white/80 block mb-1">Handwritten Polaroid Caption</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3AM drive with the music turned all the way up "
                  value={caption}
                  onChange={(e) => setCaption(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 block mb-1">Aesthetic Filter</label>
                  <LuxurySelect
                    value={aestheticFilter}
                    onChange={(v) => setAestheticFilter(v as typeof aestheticFilter)}
                    options={[
                      { value: "vintage35mm", label: "Vintage 35mm Film" },
                      { value: "goldenhour", label: "Golden Hour Sunset" },
                      { value: "cyberpunk", label: "Cyberpunk Glow" },
                      { value: "dreamypastel", label: "Dreamy Pastel" },
                      { value: "noir", label: "Classic Noir" },
                      { value: "polaroid", label: "Clean Polaroid" },
                    ].map((o) => ({ ...o, value: o.value as typeof aestheticFilter }))}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="text-xs text-white/80 block mb-1">Vibe Tag</label>
                  <input
                    type="text"
                    placeholder="e.g. ourvibe, corememory"
                    value={vibeTag}
                    onChange={(e) => setVibeTag(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs text-white/80 block mb-1">Stickers (tap up to 3)</label>
                <div className="flex flex-wrap items-center gap-2">
                  {STICKER_LIST.map((stk) => {
                    const isSelected = selectedStickers.includes(stk);
                    return (
                      <button
                        type="button"
                        key={stk}
                        onClick={() => handleAddSticker(stk)}
                        className={`p-2 rounded-xl border transition ${
                          isSelected
                            ? "bg-[#DFC49D]/15 border-[#DFC49D]/50 text-[#F7E8D0] scale-110"
                            : "bg-white/5 border-white/10 text-zinc-400 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <StickerIcon k={stk} />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-bold text-xs shadow-lg shadow-pink-500/25"
                >
                  Post to Polaroid Wall
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}