"use client";

import React, { useState } from "react";
import { PiggyBank, Plus, Trash2 } from "lucide-react";
import type { CoupleSavingsGoal } from "@/lib/store";

interface WealthGoalTrackerProps {
  goals: CoupleSavingsGoal[];
  onSaveGoal: (goal: CoupleSavingsGoal) => void;
  onDeleteGoal: (id: string) => void;
}

export default function WealthGoalTracker({ goals = [], onSaveGoal, onDeleteGoal }: WealthGoalTrackerProps) {
  const [title, setTitle] = useState("");
  const [target, setTarget] = useState("");
  const [openAdd, setOpenAdd] = useState(false);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const num = parseFloat(target);
    if (!title.trim() || isNaN(num) || num <= 0) return;
    onSaveGoal({
      id: `goal_${Date.now()}`,
      title: title.trim(),
      target: num,
      saved: 0,
      currency: "NPR",
      ts: Date.now(),
    });
    setTitle("");
    setTarget("");
    setOpenAdd(false);
  };

  return (
    <div className="rounded-2xl bg-[#171233]/75 border border-white/[0.08] p-4 space-y-3 mb-4">
      <div className="flex items-center justify-between gap-3">
        <div>
          <div className="text-[10px] uppercase tracking-[0.16em] text-[#F3D7A1] font-semibold flex items-center gap-1.5">
            <PiggyBank className="w-3.5 h-3.5" strokeWidth={1.6} />
            <span>Shared Savings &amp; Wealth Goals</span>
          </div>
          <p className="text-[11px] text-[#F6EFE6]/55 mt-0.5">
            Automate small wins together — trips, emergency cushion, or first investment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpenAdd((s) => !s)}
          className="px-3 py-1.5 rounded-xl bg-[#3A2148] hover:bg-[#492959] border border-white/[0.08] text-[#F3D7A1] text-xs font-medium flex items-center gap-1 transition cursor-pointer shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>New Goal</span>
        </button>
      </div>

      {openAdd && (
        <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-2 border-t border-white/[0.08]">
          <input
            type="text"
            placeholder="Goal name (e.g. Pokhara Escape)"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0A0714]/60 border border-white/[0.08] text-xs text-[#F6EFE6]"
          />
          <input
            type="number"
            placeholder="Target NPR (e.g. 30000)"
            value={target}
            onChange={(e) => setTarget(e.target.value)}
            className="px-3 py-2 rounded-xl bg-[#0A0714]/60 border border-white/[0.08] text-xs text-[#F6EFE6]"
          />
          <button
            type="submit"
            className="py-2 px-4 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold cursor-pointer"
          >
            Save Goal
          </button>
        </form>
      )}

      {goals.length === 0 ? (
        <div className="text-xs text-[#F6EFE6]/45 pt-1">
          No active savings goals yet. Start with an emergency fund or a trip fund.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          {goals.map((g) => {
            const pct = Math.min(100, Math.round((g.saved / Math.max(g.target, 1)) * 100));
            return (
              <div
                key={g.id}
                className="rounded-xl bg-[#0A0714]/45 border border-white/[0.06] p-3 space-y-2"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#F6EFE6]">{g.title}</div>
                    <div className="text-[11px] tabular-nums text-[#F3D7A1]/85 mt-0.5">
                      {g.currency} {g.saved.toLocaleString()} / {g.target.toLocaleString()} ({pct}%)
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteGoal(g.id)}
                    className="text-[#F6EFE6]/35 hover:text-[#C4786A] transition cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
                <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden">
                  <div className="h-full bg-[#E7A0B6] transition-all duration-300" style={{ width: `${pct}%` }} />
                </div>
                <div className="flex gap-1.5">
                  {[500, 1000, 5000].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => onSaveGoal({ ...g, saved: g.saved + amt })}
                      className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-[#3A2148] border border-white/[0.08] text-[10px] text-[#F6EFE6]/80 tabular-nums transition cursor-pointer"
                    >
                      +{amt.toLocaleString()}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
