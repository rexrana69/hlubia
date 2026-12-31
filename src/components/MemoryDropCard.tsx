"use client";

import React, { useEffect, useRef, useState } from "react";
import { Download, Link2, Share2, X } from "lucide-react";
import { gregorianToHlubia } from "@/lib/soren-core";

interface MemoryDropCardProps {
  isOpen: boolean;
  onClose: () => void;
  myName: string;
  partnerName?: string;
  relationshipType?: "partner" | "bestie";
  coupleCode: string;
  streakCount: number;
  loveScore: number;
  memoriesCount: number;
  placesCount: number;
  diaryCount?: number;
  myVibe?: { text: string };
  partnerVibe?: { text: string };
  onCopyInviteLink?: () => void;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export default function MemoryDropCard({
  isOpen,
  onClose,
  myName,
  partnerName,
  relationshipType = "partner",
  coupleCode,
  streakCount,
  loveScore,
  memoriesCount,
  placesCount,
  diaryCount = 0,
  myVibe,
  partnerVibe,
  onCopyInviteLink,
}: MemoryDropCardProps) {
  const [format, setFormat] = useState<"story" | "square">("story");
  const [cardMode, setCardMode] = useState<"monthly" | "weekly">("monthly");
  const [sharing, setSharing] = useState(false);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const pLabel = partnerName || (relationshipType === "bestie" ? "Best Friend" : "My Person");
  const appUrl =
    typeof window !== "undefined"
      ? window.location.origin
      : process.env.NEXT_PUBLIC_APP_URL || "https://soren-alpha.vercel.app";
  const shareUrl = `${appUrl}/?join=${encodeURIComponent(coupleCode)}&from=${encodeURIComponent(myName)}`;
  const displayHost = appUrl.replace(/^https?:\/\//, "");

  useEffect(() => {
    if (!isOpen) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const W = 1080;
    const H = format === "story" ? 1920 : 1080;
    canvas.width = W;
    canvas.height = H;

    const hDate = gregorianToHlubia(new Date());

    // Exact Hlubia Candlelight Night-Room palette
    const bg = ctx.createRadialGradient(W * 0.5, H * 0.3, 60, W * 0.5, H * 0.5, H * 0.72);
    bg.addColorStop(0, "#2A1C3F");
    bg.addColorStop(0.55, "#120C22");
    bg.addColorStop(1, "#0A0714");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle candle glow behind wordmark
    const candleGlow = ctx.createRadialGradient(W * 0.5, format === "story" ? 390 : 210, 20, W * 0.5, format === "story" ? 390 : 210, 360);
    candleGlow.addColorStop(0, "rgba(243, 215, 161, 0.22)");
    candleGlow.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = candleGlow;
    ctx.fillRect(0, 0, W, H);

    // Outer glass frame
    const padX = 76;
    const padY = format === "story" ? 180 : 66;
    const cw = W - padX * 2;
    const ch = H - padY * 2;
    roundRect(ctx, padX, padY, cw, ch, 48);
    ctx.fillStyle = "rgba(23, 18, 51, 0.62)";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
    ctx.stroke();

    ctx.textAlign = "center";

    // Header: Memory Drop + Hlubia Month
    const hy = padY + (format === "story" ? 105 : 70);
    ctx.fillStyle = "#E7A0B6";
    ctx.font = "600 24px sans-serif";
    ctx.fillText(
      cardMode === "weekly"
        ? `WEEKLY WRAPPED  ·  ${hDate.monthName.toUpperCase()}`
        : `MEMORY DROP  ·  ${hDate.monthName.toUpperCase()}`,
      W / 2,
      hy
    );

    // Wordmark
    ctx.fillStyle = "#F3D7A1";
    ctx.font = "500 88px Georgia, serif";
    ctx.fillText("Hlubia", W / 2, hy + (format === "story" ? 120 : 95));

    // Names
    ctx.fillStyle = "#F6EFE6";
    ctx.font = "400 46px Georgia, serif";
    ctx.fillText(`${myName}  &  ${pLabel}`, W / 2, hy + (format === "story" ? 215 : 165));

    ctx.fillStyle = "rgba(246, 239, 230, 0.55)";
    ctx.font = "400 26px sans-serif";
    ctx.fillText(
      relationshipType === "bestie" ? "Two best friends · One private room" : "Your world, shared with your person.",
      W / 2,
      hy + (format === "story" ? 275 : 215)
    );

    // Main Duo Streak Box
    const sy = hy + (format === "story" ? 450 : 340);
    roundRect(ctx, W / 2 - 330, sy - 95, 660, 195, 34);
    ctx.fillStyle = "rgba(58, 33, 72, 0.65)";
    ctx.fill();
    ctx.strokeStyle = "rgba(231, 160, 182, 0.35)";
    ctx.stroke();

    ctx.fillStyle = "#F3D7A1";
    ctx.font = "500 84px Georgia, serif";
    ctx.fillText(`${streakCount || 1} Days`, W / 2, sy + 5);
    ctx.fillStyle = "rgba(246, 239, 230, 0.72)";
    ctx.font = "600 22px sans-serif";
    ctx.fillText("SHARED RITUAL STREAK", W / 2, sy + 58);

    // 3 Stats Tiles
    const statsY = sy + (format === "story" ? 185 : 145);
    const tileW = 266;
    const tileH = format === "story" ? 175 : 138;
    const gap = 24;
    const sx = W / 2 - (tileW * 3 + gap * 2) / 2;
    [
      { label: "BOND SCORE", val: `${loveScore}%` },
      { label: cardMode === "weekly" ? "CHECK-INS" : "MEMORIES", val: String(cardMode === "weekly" ? diaryCount : memoriesCount) },
      { label: "MAP PINS", val: String(placesCount) },
    ].forEach((s, i) => {
      const tx = sx + i * (tileW + gap);
      roundRect(ctx, tx, statsY, tileW, tileH, 28);
      ctx.fillStyle = "rgba(10, 7, 20, 0.48)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.stroke();

      ctx.fillStyle = "#F6EFE6";
      ctx.font = "500 50px Georgia, serif";
      ctx.fillText(s.val, tx + tileW / 2, statsY + tileH * 0.5);
      ctx.fillStyle = "rgba(243, 215, 161, 0.78)";
      ctx.font = "600 18px sans-serif";
      ctx.fillText(s.label, tx + tileW / 2, statsY + tileH * 0.8);
    });

    // Story-only private vibes footer note (never exposes private chat text)
    if (format === "story") {
      const vy = statsY + 260;
      roundRect(ctx, padX + 64, vy, cw - 128, 175, 28);
      ctx.fillStyle = "rgba(10, 7, 20, 0.38)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.08)";
      ctx.stroke();

      ctx.fillStyle = "#E7A0B6";
      ctx.font = "600 20px sans-serif";
      ctx.fillText(`${hDate.zodiac.toUpperCase()}  ·  A PRIVATE ROOM FOR TWO`, W / 2, vy + 46);

      ctx.fillStyle = "#F6EFE6";
      ctx.font = "400 28px Georgia, serif";
      ctx.fillText((myVibe?.text || "Warm lamp, quiet room").slice(0, 38), W / 2, vy + 100);
      ctx.fillStyle = "rgba(246, 239, 230, 0.72)";
      ctx.fillText((partnerVibe?.text || "Seat saved for you").slice(0, 38), W / 2, vy + 142);
    }

    // Attribution line
    const fy = padY + ch - 52;
    ctx.fillStyle = "rgba(246, 239, 230, 0.48)";
    ctx.font = "400 22px sans-serif";
    ctx.fillText("Private chats & documents stay locked inside Hlubia", W / 2, fy - 42);
    ctx.fillStyle = "#F3D7A1";
    ctx.font = "600 28px sans-serif";
    ctx.fillText(displayHost, W / 2, fy);
  }, [isOpen, format, cardMode, myName, pLabel, relationshipType, streakCount, loveScore, memoriesCount, diaryCount, placesCount, myVibe, partnerVibe, displayHost]);

  if (!isOpen) return null;

  const downloadPNG = () => {
    const c = canvasRef.current;
    if (!c) return;
    const a = document.createElement("a");
    a.href = c.toDataURL("image/png");
    a.download = `hlubia-memory-drop-${myName.toLowerCase()}.png`;
    a.click();
  };

  const shareNative = async () => {
    const c = canvasRef.current;
    if (!c) return;
    setSharing(true);
    try {
      const blob = await new Promise<Blob | null>((res) => c.toBlob(res, "image/png"));
      if (blob && navigator.canShare) {
        const file = new File([blob], "hlubia-memory-drop.png", { type: "image/png" });
        if (navigator.canShare({ files: [file] })) {
          await navigator.share({
            files: [file],
            title: "Hlubia Memory Drop",
            text: `${myName} saved you a seat. This is our private room for two — join in about 30 seconds: ${shareUrl}`,
          });
          setSharing(false);
          return;
        }
      }
      if (navigator.share) {
        await navigator.share({ title: "Hlubia", text: `${myName} saved you a seat in a private room for two.`, url: shareUrl });
      } else {
        downloadPNG();
      }
    } catch {
      downloadPNG();
    } finally {
      setSharing(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0714]/88 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-md rounded-3xl bg-[#171233] border border-white/[0.08] p-5 space-y-4 shadow-2xl max-h-[92vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-2 border-b border-white/[0.08]">
          <div>
            <h3 className="font-serif text-2xl text-[#F3D7A1]">
              {cardMode === "weekly" ? "Weekly Wrapped" : "Memory Drop"}
            </h3>
            <p className="text-[11px] text-[#F6EFE6]/55">Shareable recap · zero private chats exposed</p>
          </div>
          <button onClick={onClose} className="p-1 text-[#F6EFE6]/60 hover:text-[#F6EFE6] cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="flex gap-1 bg-[#0A0714]/60 p-1 rounded-xl border border-white/[0.06] text-xs">
            <button
              type="button"
              onClick={() => setCardMode("monthly")}
              className={`flex-1 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                cardMode === "monthly" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55"
              }`}
            >
              Monthly
            </button>
            <button
              type="button"
              onClick={() => setCardMode("weekly")}
              className={`flex-1 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                cardMode === "weekly" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55"
              }`}
            >
              Weekly
            </button>
          </div>
          <div className="flex gap-1 bg-[#0A0714]/60 p-1 rounded-xl border border-white/[0.06] text-xs">
            <button
              type="button"
              onClick={() => setFormat("story")}
              className={`flex-1 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                format === "story" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55"
              }`}
            >
              9:16
            </button>
            <button
              type="button"
              onClick={() => setFormat("square")}
              className={`flex-1 py-1.5 rounded-lg font-medium transition cursor-pointer ${
                format === "square" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55"
              }`}
            >
              1:1
            </button>
          </div>
        </div>

        <div className="flex justify-center bg-[#0A0714]/50 rounded-2xl p-3 border border-white/[0.06]">
          <canvas ref={canvasRef} className="max-h-[48vh] w-auto rounded-xl border border-white/[0.08]" />
        </div>

        <div className="grid grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => void shareNative()}
            disabled={sharing}
            className="py-2.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Share2 className="w-3.5 h-3.5" />
            <span>{sharing ? "..." : "Share"}</span>
          </button>
          <button
            type="button"
            onClick={downloadPNG}
            className="py-2.5 rounded-xl bg-[#3A2148] border border-white/[0.08] text-[#F6EFE6] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Save PNG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(shareUrl);
              onCopyInviteLink?.();
            }}
            className="py-2.5 rounded-xl bg-white/[0.05] border border-white/[0.08] text-[#F3D7A1] text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Link2 className="w-3.5 h-3.5" />
            <span>Invite</span>
          </button>
        </div>
      </div>
    </div>
  );
}
