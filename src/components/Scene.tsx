"use client";
import { useEffect, useRef } from "react";

interface HlubiaSceneProps {
  mood?: string;
  themeId?: string;
  variant?: "room" | "balcony";
}

export default function SorenScene({ mood, variant = "room" }: HlubiaSceneProps) {
  const ref = useRef<HTMLDivElement>(null);
  const photoSrc = variant === "balcony" ? "/hlubia-balcony.png" : "/hlubia-room.png";

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let raf = 0;
    let tx = 0;
    let ty = 0;
    let cx = 0;
    let cy = 0;
    const onMove = (e: MouseEvent) => {
      tx = (e.clientX / window.innerWidth - 0.5) * 2;
      ty = (e.clientY / window.innerHeight - 0.5) * 2;
    };
    const tick = () => {
      cx += (tx - cx) * 0.04;
      cy += (ty - cy) * 0.04;
      el.style.setProperty("--px", cx.toFixed(4));
      el.style.setProperty("--py", cy.toFixed(4));
      raf = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove, { passive: true });
    raf = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(raf);
    };
  }, []);

  return (
    <div ref={ref} className="soren-scene soren-live" aria-hidden="true">
      {/* Ink base */}
      <div className="absolute inset-0 bg-[#0A0714]" />

      {/* Single room or dusk hotel balcony (same lamp, same two cups, no people) */}
      <img
        key={photoSrc}
        src={photoSrc}
        alt=""
        className="soren-photo transition-opacity duration-1000 ease-in-out"
        style={{
          filter: "blur(2.5px) saturate(0.92)",
          transform: "translate(calc(var(--px, 0) * -6px), calc(var(--py, 0) * -4px)) scale(1.04)",
          opacity: 0.92,
        }}
      />

      {/* Exact radial scrim over photo (~65% opacity) */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{
          background:
            "radial-gradient(120% 90% at 50% 30%, rgba(42, 28, 63, 0.52) 0%, rgba(18, 12, 34, 0.68) 55%, rgba(10, 7, 20, 0.84) 100%)",
        }}
      />

      {/* Whisper-quiet mood tint */}
      {mood ? <div className="soren-tint opacity-[0.07]" style={{ background: mood }} /> : null}
    </div>
  );
}
