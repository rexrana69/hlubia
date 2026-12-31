"use client";

import React, { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { ArrowRight, Heart, Sparkles, Users, Volume2, VolumeX } from "lucide-react";

interface Entrance3DProps {
  onEnter: (relationshipMode?: "partner" | "bestie") => void;
  onTryDemo?: () => void;
  partnerName?: string;
  invitedFrom?: string | null;
}

const LS_MUTE_KEY = "hlubia_audio_muted_v1";
const AUDIO_SYNC_EVENT = "hlubia-entrance-audio-sync";

function subscribeSoundPref(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(AUDIO_SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(AUDIO_SYNC_EVENT, callback);
  };
}

function getSoundPrefSnapshot(): boolean {
  try {
    return localStorage.getItem(LS_MUTE_KEY) === "0";
  } catch {
    return false;
  }
}

function getSoundPrefServer(): boolean {
  return false;
}

export default function Entrance3D({ onEnter, onTryDemo, invitedFrom }: Entrance3DProps) {
  const [exiting, setExiting] = useState(false);
  const soundArmed = useSyncExternalStore(subscribeSoundPref, getSoundPrefSnapshot, getSoundPrefServer);
  const [mode, setMode] = useState<"partner" | "bestie">("partner");
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  const enterRoom = (withAudio: boolean) => {
    if (exiting) return;
    if (withAudio) {
      try {
        localStorage.setItem(LS_MUTE_KEY, "0");
      } catch {}
      window.dispatchEvent(new Event(AUDIO_SYNC_EVENT));
      window.dispatchEvent(new Event("hlubia-start-audio"));
    }
    setExiting(true);
    timerRef.current = setTimeout(() => onEnter(mode), 300);
  };

  const handlePreview = () => {
    if (exiting || !onTryDemo) return;
    setExiting(true);
    timerRef.current = setTimeout(() => onTryDemo(), 260);
  };

  const toggleHeartSound = () => {
    const next = !soundArmed;
    try {
      localStorage.setItem(LS_MUTE_KEY, next ? "0" : "1");
    } catch {}
    window.dispatchEvent(new Event(AUDIO_SYNC_EVENT));
    if (next) {
      window.dispatchEvent(new Event("hlubia-start-audio"));
    } else {
      window.dispatchEvent(new Event("hlubia-toggle-audio"));
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center px-6 py-10 bg-[#0A0714] transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none ${
        exiting ? "opacity-0 scale-[0.985] pointer-events-none" : "opacity-100 scale-100"
      }`}
    >
      {/* Night-room single lamp backdrop — pure opacity + radial scrim (no live blur thrash) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/hlubia-room.png"
        alt=""
        decoding="async"
        className="absolute inset-0 w-full h-full object-cover object-center opacity-70 pointer-events-none"
      />
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(115% 88% at 50% 32%, rgba(42, 28, 63, 0.44) 0%, rgba(18, 12, 34, 0.72) 56%, rgba(10, 7, 20, 0.92) 100%)",
        }}
      />

      {/* Quiet Sanctuary Centerpiece */}
      <div className="relative z-10 flex flex-col items-center text-center max-w-sm w-full">
        {/* Heart sound button with label pill cleanly stacked BELOW (zero overlap) */}
        <button
          type="button"
          onClick={toggleHeartSound}
          aria-pressed={soundArmed}
          aria-label="Toggle warm room piano and rain sound"
          className="group flex flex-col items-center gap-3 mb-7 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E7A0B6]/70 focus-visible:ring-offset-4 focus-visible:ring-offset-[#0A0714] rounded-2xl"
        >
          <span
            className={`relative w-[72px] h-[72px] rounded-full flex items-center justify-center bg-[#171233]/85 border transition-[border-color,transform] duration-200 motion-reduce:transition-none shadow-[0_18px_46px_rgba(0,0,0,0.6)] group-hover:scale-[1.03] group-active:scale-[0.97] ${
              soundArmed ? "border-[#E7A0B6]/55" : "border-white/[0.1] group-hover:border-[#E7A0B6]/40"
            }`}
          >
            <span
              className={`absolute inset-0 rounded-full transition-opacity duration-500 motion-reduce:transition-none ${
                soundArmed ? "opacity-100" : "opacity-0"
              }`}
              style={{
                background: "radial-gradient(circle, rgba(231,160,182,0.22) 0%, transparent 72%)",
              }}
            />
            <Heart
              className={`relative w-8 h-8 transition-transform duration-200 motion-reduce:transition-none ${
                soundArmed ? "text-[#E7A0B6] fill-[#E7A0B6]" : "text-[#E7A0B6]"
              }`}
              strokeWidth={1.5}
              aria-hidden="true"
            />
          </span>

          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#171233]/85 border border-white/[0.08] text-[10px] font-medium uppercase tracking-[0.14em] text-[#F6EFE6]/75 group-hover:text-[#F6EFE6] group-hover:border-white/[0.16] transition-colors whitespace-nowrap">
            {soundArmed ? (
              <Volume2 className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.75} aria-hidden="true" />
            ) : (
              <VolumeX className="w-3 h-3 text-[#F6EFE6]/55" strokeWidth={1.75} aria-hidden="true" />
            )}
            <span>{soundArmed ? "Sound on" : "Tap sound"}</span>
          </span>
        </button>

        {/* Wordmark */}
        <h1 className="font-serif text-[52px] sm:text-[62px] leading-[1] font-medium tracking-[-0.02em] text-[#F3D7A1]">
          Hlubia
        </h1>

        <p className="mt-3 text-[15px] text-[#F6EFE6]/85 font-normal leading-snug">
          {invitedFrom
            ? `${invitedFrom} saved you a seat in a private room for two.`
            : "A private room for two. No feed. No followers."}
        </p>
        <p className="mt-2 text-[12px] text-[#F6EFE6]/55 leading-snug max-w-[280px]">
          {invitedFrom ? "Join takes about 30 seconds. Chat is free." : "Chat, a shared calendar, and three check-ins are free."}
        </p>

        {/* Partner vs Best Friends segmented toggle */}
        {!invitedFrom && (
          <div
            role="group"
            aria-label="Space mode"
            className="mt-8 inline-flex p-1 rounded-full bg-[#171233]/85 border border-white/[0.08]"
          >
            <button
              type="button"
              onClick={() => setMode("partner")}
              aria-pressed={mode === "partner"}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                mode === "partner" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              <Heart className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Partner</span>
            </button>
            <button
              type="button"
              onClick={() => setMode("bestie")}
              aria-pressed={mode === "bestie"}
              className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer ${
                mode === "bestie" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              <Users className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>Best Friends</span>
            </button>
          </div>
        )}

        {/* Primary Action: single flat rose fill on ink */}
        <div className="mt-5 w-full max-w-[300px] space-y-2.5">
          <button
            type="button"
            onClick={() => enterRoom(soundArmed)}
            className="w-full py-3.5 px-6 rounded-xl bg-[#E7A0B6] text-[#0A0714] font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-105 active:scale-[0.985] transition-[transform,filter] motion-reduce:transition-none shadow-[0_12px_32px_rgba(10,7,20,0.55)] cursor-pointer"
          >
            <span>{invitedFrom ? `Join ${invitedFrom}'s room` : "Enter your space"}</span>
            <ArrowRight className="w-4 h-4" strokeWidth={2} aria-hidden="true" />
          </button>

          {onTryDemo && !invitedFrom && (
            <button
              type="button"
              onClick={handlePreview}
              className="w-full py-2.5 px-4 rounded-xl bg-[#171233]/80 hover:bg-[#3A2148]/65 border border-white/[0.08] text-[#F6EFE6]/80 text-xs font-medium flex items-center justify-center gap-2 active:scale-[0.985] transition-[background-color,transform] motion-reduce:transition-none cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#F3D7A1]" strokeWidth={1.6} aria-hidden="true" />
              <span>Preview live room</span>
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
