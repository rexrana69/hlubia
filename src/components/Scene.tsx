"use client";

import { useEffect, useRef } from "react";

interface HlubiaSceneProps {
  mood?: string;
  themeId?: string;
  variant?: "room" | "balcony";
}

const LOCAL_WALLPAPERS: Record<string, string> = {
  "rain-window": "/wallpapers/hlubia_wall_rain_window.png",
  "two-chairs": "/wallpapers/hlubia_wall_two_chairs.png",
  "balcony-lights": "/wallpapers/hlubia_wall_balcony_lights.png",
  "aurora-sky": "/wallpapers/hlubia_wall_aurora_sky.png",
  "tea-for-two": "/wallpapers/hlubia_wall_tea_for_two.png",
  "grain-arc": "/wallpapers/hlubia_wall_grain_arc.png",
  "hlubia-room": "/hlubia-room.png",
  "hlubia-balcony": "/hlubia-balcony.png",
  vintage: "/bg.jpg",
};

export default function SorenScene({ mood, themeId, variant = "room" }: HlubiaSceneProps) {
  const roomRef = useRef<HTMLImageElement>(null);
  const balconyRef = useRef<HTMLImageElement>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const hasFinePointer = window.matchMedia("(pointer: fine)").matches;
    if (prefersReduced || !hasFinePointer) return;

    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;

    const applyTransform = (x: number, y: number) => {
      const value = `translate3d(${(-x * 6).toFixed(2)}px, ${(-y * 4).toFixed(2)}px, 0) scale(1.04)`;
      if (roomRef.current) roomRef.current.style.transform = value;
      if (balconyRef.current) balconyRef.current.style.transform = value;
    };

    const tick = () => {
      cx += (tx - cx) * 0.08;
      cy += (ty - cy) * 0.08;
      applyTransform(cx, cy);
      if (Math.abs(tx - cx) > 0.002 || Math.abs(ty - cy) > 0.002) {
        raf = requestAnimationFrame(tick);
      } else {
        raf = 0;
      }
    };

    const onMove = (e: PointerEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
      if (!raf) raf = requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      if (raf) cancelAnimationFrame(raf);
    };
  }, []);

  const isBalcony = variant === "balcony";
  const selectedLocal = themeId ? LOCAL_WALLPAPERS[themeId] : undefined;
  const roomSrc = selectedLocal || "/hlubia-room.png";
  const balconySrc = selectedLocal || "/hlubia-balcony.png";

  return (
    <div className="soren-scene" aria-hidden="true">
      {/* Ink base */}
      <div className="absolute inset-0 bg-[#0A0714]" />

      {/* Dual stacked scenes for compositor-only opacity cross-fade (zero blur repaints) */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={roomRef}
        src={roomSrc}
        alt=""
        decoding="async"
        className={`soren-photo ${isBalcony ? "opacity-0" : "opacity-[0.82]"}`}
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        ref={balconyRef}
        src={balconySrc}
        alt=""
        decoding="async"
        className={`soren-photo ${isBalcony ? "opacity-[0.78]" : "opacity-0"}`}
      />

      {/* Calm radial Candlelight scrim keeps typography crisp without live blur thrash */}
      <div className="soren-scrim" />

      {/* Whisper-quiet mood wash */}
      {mood ? (
        <div
          className="soren-tint"
          style={{ backgroundColor: mood }}
        />
      ) : null}
    </div>
  );
}
