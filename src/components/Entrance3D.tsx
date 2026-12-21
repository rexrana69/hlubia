"use client";

import React, { useEffect, useState } from "react";
import { ArrowRight, Heart, Sparkles, Users, Volume2, VolumeX } from "lucide-react";

interface Entrance3DProps {
  onEnter: (relationshipMode?: "partner" | "bestie") => void;
  onTryDemo?: () => void;
  partnerName?: string;
  invitedFrom?: string | null;
}

const LS_MUTE_KEY = "hlubia_audio_muted_v1";

export default function Entrance3D({ onEnter, onTryDemo, partnerName, invitedFrom }: Entrance3DProps) {
  const [exiting, setExiting] = useState(false);
  const [soundArmed, setSoundArmed] = useState(false);
  const [mode, setMode] = useState<"partner" | "bestie">("partner");

  useEffect(() => {
    try {
      const savedMute = localStorage.getItem(LS_MUTE_KEY);
      if (savedMute === "0") setSoundArmed(true);
    } catch {}
  }, []);

  const enterRoom = (withAudio: boolean) => {
    if (withAudio) {
      try { localStorage.setItem(LS_MUTE_KEY, "0"); } catch {}
      window.dispatchEvent(new Event("hlubia-start-audio"));
    }
    setExiting(true);
    setTimeout(() => onEnter(mode), 420);
  };

  const toggleHeartSound = () => {
    const next = !soundArmed;
    setSoundArmed(next);
    try { localStorage.setItem(LS_MUTE_KEY, next ? "0" : "1"); } catch {}
    if (next) {
      window.dispatchEvent(new Event("hlubia-start-audio"));
    } else {
      window.dispatchEvent(new Event("hlubia-toggle-audio"));
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 transition-opacity duration-500 ${
        exiting ? "opacity-0 pointer-events-none" : "opacity-100"
      }`}
      style={{ backgroundColor: "#0A0714" }}
    >
      {/* Night-room single lamp backdrop, blurred */}
      <img
        src="/hlubia-room.png"
        alt=""
        className="absolute inset-0 w-full h-full object-cover opacity-80"
        style={{ filter: "blur(3px) saturate(0.9)" }}
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 30%, rgba(42, 28, 63, 0.50) 0%, rgba(18, 12, 34, 0.68) 55%, rgba(10, 7, 20, 0.88) 100%)",
        }}
      />

      {/* Quiet Sanctuary Centerpiece — first 2 seconds feel like entering a room */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Tap-to-start Rose Heart switch */}
        <button
          type="button"
          onClick={toggleHeartSound}
          aria-label="Toggle warm room piano & rain"
          className="group relative w-20 h-20 rounded-full flex items-center justify-center bg-[#171233]/75 border border-white/[0.08] shadow-[0_20px_50px_rgba(0,0,0,0.65)] hover:border-[#E7A0B6]/50 transition mb-6 cursor-pointer"
        >
          <span
            className={`absolute inset-0 rounded-full transition-opacity duration-700 ${
              soundArmed ? "opacity-100" : "opacity-0"
            }`}
            style={{
              background: "radial-gradient(circle, rgba(231,160,182,0.22) 0%, transparent 70%)",
            }}
          />
          <Heart
            className={`w-9 h-9 transition-transform duration-300 group-hover:scale-105 ${
              soundArmed ? "text-[#E7A0B6] fill-[#E7A0B6]" : "text-[#E7A0B6]"
            }`}
            strokeWidth={1.5}
          />
          <span className="absolute -bottom-2 px-2 py-0.5 rounded-full bg-[#0A0714] border border-white/[0.1] text-[9px] uppercase tracking-[0.14em] text-[#F6EFE6]/70 flex items-center gap-1">
            {soundArmed ? <Volume2 className="w-2.5 h-2.5 text-[#E7A0B6]" /> : <VolumeX className="w-2.5 h-2.5" />}
            {soundArmed ? "Piano on" : "Tap sound"}
          </span>
        </button>

        {/* Wordmark */}
        <h1
          className="font-serif text-5xl sm:text-6xl font-medium tracking-tight text-[#F3D7A1]"
          style={{ fontFamily: "var(--font-serif), Georgia, serif" }}
        >
          Hlubia
        </h1>

        <p className="mt-2.5 text-sm sm:text-base text-[#F6EFE6]/85 font-normal">
          {invitedFrom
            ? `${invitedFrom} saved a seat for you.`
            : partnerName
            ? `Your world, shared with ${partnerName}.`
            : "Your world, shared with your person."}
        </p>

        <p className="mt-1.5 text-[11px] uppercase tracking-[0.2em] text-[#F6EFE6]/45">
          Preparing your sanctuary · Connect · Remember · Organize
        </p>

        {/* Partner vs Best Friends two-person space mode */}
        {!invitedFrom && (
          <div className="mt-7 inline-flex p-1 rounded-full bg-[#171233]/80 border border-white/[0.08]">
            <button
              type="button"
              onClick={() => setMode("partner")}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${
                mode === "partner" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              <Heart className="w-3.5 h-3.5" strokeWidth={1.5} />
              Partner
            </button>
            <button
              type="button"
              onClick={() => setMode("bestie")}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition flex items-center gap-1.5 ${
                mode === "bestie" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              <Users className="w-3.5 h-3.5" strokeWidth={1.5} />
              Best Friends
            </button>
          </div>
        )}

        {/* Primary Action: single rose fill on ink */}
        <div className="mt-5 w-full max-w-xs space-y-2.5">
          <button
            type="button"
            onClick={() => enterRoom(soundArmed)}
            className="w-full py-3.5 px-6 rounded-xl bg-[#E7A0B6] text-[#0A0714] font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-105 transition shadow-[0_12px_32px_rgba(10,7,20,0.6)] cursor-pointer"
          >
            <span>{invitedFrom ? `Join ${invitedFrom}` : "Enter your space"}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} />
          </button>

          {onTryDemo && !invitedFrom && (
            <button
              type="button"
              onClick={() => {
                setExiting(true);
                setTimeout(() => onTryDemo(), 320);
              }}
              className="w-full py-2.5 px-4 rounded-xl bg-[#171233]/75 hover:bg-[#3A2148]/60 border border-white/[0.08] text-[#F6EFE6]/80 text-xs font-medium flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F3D7A1]" strokeWidth={1.5} />
              <span>Preview live room (no signup)</span>
            </button>
          )}
        </div>
      </div>

      {/* Bottom quiet trust line */}
      <p className="absolute bottom-6 inset-x-0 text-center text-[11px] text-[#F6EFE6]/40 tracking-wide px-4">
        Private by default · Zero silent location tracking · No autoplay audio
      </p>
    </div>
  );
}
