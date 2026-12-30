"use client";

import React, { useEffect, useState } from "react";
import { Pause, Play, RotateCcw, Shield, X } from "lucide-react";
import { toast } from "@/components/LuxDialogs";

const COOLDOWN_SECONDS = 600;

export default function RepairModeModal({
  isOpen,
  onClose,
  onSaveResolution,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSaveResolution: (resolutionText: string) => Promise<void>;
}) {
  const [secondsLeft, setSecondsLeft] = useState(COOLDOWN_SECONDS);
  const [running, setRunning] = useState(false);
  const [whatIFelt, setWhatIFelt] = useState("");
  const [whatINeed, setWhatINeed] = useState("");
  const [nextAgreement, setNextAgreement] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen || !running) return;
    const id = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          setRunning(false);
          toast("Cool-down timer finished — ready to talk calmly.");
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => window.clearInterval(id);
  }, [isOpen, running]);

  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const mins = Math.floor(secondsLeft / 60);
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!whatIFelt.trim() && !nextAgreement.trim()) {
      toast("Write at least one calm note before saving.", "warn");
      return;
    }
    setSaving(true);
    try {
      const body = [
        whatIFelt.trim() ? `What I felt: ${whatIFelt.trim()}` : "",
        whatINeed.trim() ? `What I need: ${whatINeed.trim()}` : "",
        nextAgreement.trim() ? `Shared step forward: ${nextAgreement.trim()}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      await onSaveResolution(body);
      setWhatIFelt("");
      setWhatINeed("");
      setNextAgreement("");
      setRunning(false);
      setSecondsLeft(COOLDOWN_SECONDS);
      toast("Repair note saved to your shared diary.");
      onClose();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0714]/82 backdrop-blur-md flex items-center justify-center p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Repair mode"
    >
      <div
        className="w-full max-w-md rounded-2xl bg-[#171233] border border-white/[0.1] p-5 space-y-4 max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-2 pb-2 border-b border-white/[0.08]">
          <div>
            <h3 className="font-serif text-2xl text-[#F3D7A1] flex items-center gap-2">
              <Shield className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
              Repair Mode
            </h3>
            <p className="text-[11px] text-[#F6EFE6]/60 mt-0.5">
              Pause 10 minutes first, then write what helps both of you reset.
            </p>
          </div>
          <button type="button" onClick={onClose} className="p-1 text-[#F6EFE6]/60 hover:text-[#F6EFE6] cursor-pointer" aria-label="Close repair mode">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="rounded-xl bg-[#0A0714]/55 border border-white/[0.08] p-4 flex items-center justify-between">
          <div>
            <div className="text-[11px] text-[#F6EFE6]/55">Cool-down timer</div>
            <div className="font-serif text-3xl text-[#F3D7A1] tabular-nums">
              {mins}:{secs}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="px-3.5 py-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {running ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {running ? "Pause" : "Start"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setSecondsLeft(COOLDOWN_SECONDS);
              }}
              className="p-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-[#F6EFE6]/70 hover:text-[#F6EFE6] cursor-pointer"
              aria-label="Reset timer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <form onSubmit={(e) => void handleSave(e)} className="space-y-2.5 text-xs">
          <label className="block space-y-1">
            <span className="text-[#F6EFE6]/75">1. What felt hard for me? (without blame)</span>
            <textarea
              rows={2}
              value={whatIFelt}
              onChange={(e) => setWhatIFelt(e.target.value)}
              placeholder="When ..., I felt ..."
              className="glass-input w-full p-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#F6EFE6]/75">2. What do I actually need right now?</span>
            <textarea
              rows={2}
              value={whatINeed}
              onChange={(e) => setWhatINeed(e.target.value)}
              placeholder="A quiet talk, reassurance, clarity..."
              className="glass-input w-full p-2.5"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-[#F6EFE6]/75">3. One small agreement going forward</span>
            <input
              value={nextAgreement}
              onChange={(e) => setNextAgreement(e.target.value)}
              placeholder="Pause instead of raising voices..."
              className="glass-input w-full px-3 py-2"
            />
          </label>
          <button
            type="submit"
            disabled={saving}
            className="w-full py-2.5 rounded-xl bg-[#3A2148] hover:bg-[#E7A0B6] hover:text-[#0A0714] border border-[#E7A0B6]/40 text-[#F3D7A1] font-semibold transition cursor-pointer"
          >
            {saving ? "Saving..." : "Save shared repair note to Diary"}
          </button>
        </form>
      </div>
    </div>
  );
}
