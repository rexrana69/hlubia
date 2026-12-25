"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  X,
  SlidersHorizontal,
  Sparkles,
  RotateCcw,
  Plus,
  Check,
  Volume2,
  Clock,
  ShieldAlert,
  Brain,
  ChevronDown,
  ChevronUp,
  Sun,
  Moon,
  BookOpen,
} from "lucide-react";
import type {
  Deck,
  DeckOptionsPreset,
  HluuDairySettings,
  LeechAction,
  ReviewLog,
  SchedulerMode,
} from "@/lib/hluu-dairy/types";
import { DEFAULT_FSRS5_WEIGHTS } from "@/lib/hluu-dairy/types";
import { optimizeFsrsWeights } from "@/lib/hluu-dairy/schedulers";

export interface DeckOptionsModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: Deck | null;
  preset: DeckOptionsPreset;
  allPresets: DeckOptionsPreset[];
  revlog: ReviewLog[];
  settings: HluuDairySettings;
  onSavePreset: (preset: DeckOptionsPreset) => void;
  onCreatePreset: (preset: DeckOptionsPreset) => void;
  onAssignDeckPreset: (deckId: string, presetId: string) => void;
  onSaveSettings: (settings: HluuDairySettings) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "warn") => void;
}

type SectionKey = "scheduler" | "limits" | "queue" | "speed" | "experience";

const WEEKDAYS = [
  { idx: 0, label: "Sun" },
  { idx: 1, label: "Mon" },
  { idx: 2, label: "Tue" },
  { idx: 3, label: "Wed" },
  { idx: 4, label: "Thu" },
  { idx: 5, label: "Fri" },
  { idx: 6, label: "Sat" },
];

const TTS_LANGS = [
  { value: "en-US", label: "English (US)" },
  { value: "en-GB", label: "English (UK)" },
  { value: "ja-JP", label: "Japanese" },
  { value: "ko-KR", label: "Korean" },
  { value: "zh-CN", label: "Chinese (Mandarin)" },
  { value: "es-ES", label: "Spanish" },
  { value: "fr-FR", label: "French" },
  { value: "de-DE", label: "German" },
  { value: "th-TH", label: "Thai" },
  { value: "my-MM", label: "Burmese" },
];

function parseSteps(raw: string, fallback: number[]): number[] {
  const nums = raw
    .split(/[,\s]+/)
    .map((s) => Number(s.trim()))
    .filter((n) => Number.isFinite(n) && n > 0 && n <= 10080);
  return nums.length > 0 ? nums : fallback;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

export default function DeckOptionsModal(props: DeckOptionsModalProps) {
  useEffect(() => {
    if (!props.isOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") props.onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [props]);

  if (!props.isOpen) return null;

  return (
    <DeckOptionsModalBody
      key={`${props.preset.id}:${props.deck?.id ?? "global"}`}
      {...props}
    />
  );
}

function DeckOptionsModalBody({
  onClose,
  deck,
  preset,
  allPresets,
  revlog,
  settings,
  onSavePreset,
  onCreatePreset,
  onAssignDeckPreset,
  onSaveSettings,
  onNotify,
}: DeckOptionsModalProps) {
  const [draft, setDraft] = useState<DeckOptionsPreset>(() => ({
    ...preset,
    learningStepsMin: [...preset.learningStepsMin],
    relearningStepsMin: [...preset.relearningStepsMin],
    fsrsWeights: [...preset.fsrsWeights],
    easyDays: [...preset.easyDays],
  }));
  const [settingsDraft, setSettingsDraft] = useState<HluuDairySettings>(() => ({
    ...settings,
  }));
  const [learnStepsText, setLearnStepsText] = useState(() =>
    preset.learningStepsMin.join(", ")
  );
  const [relearnStepsText, setRelearnStepsText] = useState(() =>
    preset.relearningStepsMin.join(", ")
  );
  const [activeTab, setActiveTab] = useState<SectionKey>("scheduler");
  const [showWeights, setShowWeights] = useState(false);
  const [newPresetName, setNewPresetName] = useState("");
  const [creatingPreset, setCreatingPreset] = useState(false);
  const [optResult, setOptResult] = useState<{
    sampleSize: number;
    lossBefore: number;
    lossAfter: number;
    usedFallback: boolean;
  } | null>(null);

  const validReviewCount = useMemo(
    () => revlog.filter((l) => !l.isCram && l.intervalBefore > 0).length,
    [revlog]
  );

  const updateDraft = <K extends keyof DeckOptionsPreset>(
    key: K,
    value: DeckOptionsPreset[K]
  ) => {
    setDraft((prev) => ({ ...prev, [key]: value }));
  };

  const updateSettings = <K extends keyof HluuDairySettings>(
    key: K,
    value: HluuDairySettings[K]
  ) => {
    setSettingsDraft((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunOptimizer = () => {
    const result = optimizeFsrsWeights(revlog, draft.fsrsWeights);
    setOptResult({
      sampleSize: result.sampleSize,
      lossBefore: result.lossBefore,
      lossAfter: result.lossAfter,
      usedFallback: result.usedFallback,
    });
    if (!result.usedFallback) {
      updateDraft("fsrsWeights", result.weights);
      onNotify?.(
        `FSRS-5 weights tuned from ${result.sampleSize} reviews.`,
        "success"
      );
    } else {
      onNotify?.(
        `Need 50+ non-cram reviews to tune (currently ${result.sampleSize}). Using defaults.`,
        "warn"
      );
    }
  };

  const handleResetWeights = () => {
    updateDraft("fsrsWeights", [...DEFAULT_FSRS5_WEIGHTS]);
    setOptResult(null);
  };

  const toggleEasyDay = (dayIdx: number) => {
    setDraft((prev) => {
      const exists = prev.easyDays.includes(dayIdx);
      return {
        ...prev,
        easyDays: exists
          ? prev.easyDays.filter((d) => d !== dayIdx)
          : [...prev.easyDays, dayIdx].sort((a, b) => a - b),
      };
    });
  };

  const handleSwitchPreset = (presetId: string) => {
    const found = allPresets.find((p) => p.id === presetId);
    if (!found) return;
    setDraft({
      ...found,
      learningStepsMin: [...found.learningStepsMin],
      relearningStepsMin: [...found.relearningStepsMin],
      fsrsWeights: [...found.fsrsWeights],
      easyDays: [...found.easyDays],
    });
    setLearnStepsText(found.learningStepsMin.join(", "));
    setRelearnStepsText(found.relearningStepsMin.join(", "));
    setOptResult(null);
    if (deck) onAssignDeckPreset(deck.id, found.id);
  };

  const handleCreatePreset = () => {
    const name = newPresetName.trim();
    if (!name) return;
    const now = Date.now();
    const created: DeckOptionsPreset = {
      ...draft,
      id: `preset_${now}`,
      name,
      learningStepsMin: parseSteps(learnStepsText, [1, 10]),
      relearningStepsMin: parseSteps(relearnStepsText, [10]),
      fsrsWeights: [...draft.fsrsWeights],
      easyDays: [...draft.easyDays],
      mod: now,
    };
    onCreatePreset(created);
    if (deck) onAssignDeckPreset(deck.id, created.id);
    setDraft(created);
    setCreatingPreset(false);
    setNewPresetName("");
    onNotify?.(`Preset "${name}" created.`, "success");
  };

  const handleSave = () => {
    const now = Date.now();
    const finalized: DeckOptionsPreset = {
      ...draft,
      newPerDay: clamp(Math.round(draft.newPerDay), 0, 9999),
      reviewsPerDay: clamp(Math.round(draft.reviewsPerDay), 0, 9999),
      learningStepsMin: parseSteps(learnStepsText, [1, 10]),
      relearningStepsMin: parseSteps(relearnStepsText, [10]),
      graduatingIntervalDays: clamp(Math.round(draft.graduatingIntervalDays), 1, 365),
      easyIntervalDays: clamp(Math.round(draft.easyIntervalDays), 1, 365),
      startingEase: clamp(draft.startingEase, 1.3, 5),
      easyBonus: clamp(draft.easyBonus, 1, 3),
      hardMultiplier: clamp(draft.hardMultiplier, 0.5, 2),
      intervalModifier: clamp(draft.intervalModifier, 0.5, 2),
      lapseNewInterval: clamp(draft.lapseNewInterval, 0, 1),
      minIntervalDays: clamp(Math.round(draft.minIntervalDays), 1, 365),
      maxIntervalDays: clamp(Math.round(draft.maxIntervalDays), 1, 36500),
      leechThreshold: clamp(Math.round(draft.leechThreshold), 2, 50),
      learnAheadMin: clamp(Math.round(draft.learnAheadMin), 0, 120),
      rolloverHour: clamp(Math.round(draft.rolloverHour), 0, 23),
      desiredRetention: clamp(draft.desiredRetention, 0.7, 0.99),
      speedFocusAlertSec: clamp(Math.round(draft.speedFocusAlertSec), 0, 300),
      speedFocusFlipSec: clamp(Math.round(draft.speedFocusFlipSec), 0, 300),
      mod: now,
    };
    onSavePreset(finalized);
    onSaveSettings({
      ...settingsDraft,
      rolloverHour: finalized.rolloverHour,
      dailyGoalReviews: clamp(Math.round(settingsDraft.dailyGoalReviews), 1, 2000),
      ttsRate: clamp(settingsDraft.ttsRate, 0.5, 2),
    });
    onNotify?.("Options saved.", "success");
    onClose();
  };

  const tabs: { key: SectionKey; label: string; icon: React.ReactNode }[] = [
    { key: "scheduler", label: "Scheduler", icon: <Brain className="w-3.5 h-3.5" /> },
    { key: "limits", label: "Limits & Ease", icon: <SlidersHorizontal className="w-3.5 h-3.5" /> },
    { key: "queue", label: "Smart Queue", icon: <ShieldAlert className="w-3.5 h-3.5" /> },
    { key: "speed", label: "Speed Focus", icon: <Clock className="w-3.5 h-3.5" /> },
    { key: "experience", label: "Voice & Goal", icon: <Volume2 className="w-3.5 h-3.5" /> },
  ];

  const inputCls =
    "w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-sm text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none focus:border-[#E7A0B6]/60 transition-[border-color,opacity] tabular-nums";
  const labelCls = "block text-xs font-medium text-[#F6EFE6]/70 mb-1.5";
  const toggleRow = (
    title: string,
    desc: string,
    checked: boolean,
    onChange: (v: boolean) => void
  ) => (
    <button
      type="button"
      onClick={() => onChange(!checked)}
      className="w-full flex items-center justify-between gap-4 rounded-xl bg-[#0A0714]/60 border border-white/[0.08] px-3.5 py-2.5 text-left hover:border-white/[0.16] transition-[border-color,opacity] motion-reduce:transition-none"
    >
      <div className="min-w-0">
        <div className="text-sm text-[#F6EFE6] font-medium">{title}</div>
        <div className="text-xs text-[#F6EFE6]/50 mt-0.5">{desc}</div>
      </div>
      <span
        className={`relative shrink-0 w-10 h-6 rounded-full border transition-[background-color,border-color] duration-200 motion-reduce:transition-none ${
          checked
            ? "bg-[#E7A0B6] border-[#E7A0B6]"
            : "bg-white/[0.06] border-white/[0.12]"
        }`}
        aria-hidden="true"
      >
        <span
          className={`absolute top-0.5 left-0.5 w-4.5 h-4.5 rounded-full transition-transform duration-200 motion-reduce:transition-none ${
            checked
              ? "translate-x-4 bg-[#0A0714]"
              : "translate-x-0 bg-[#F6EFE6]/80"
          }`}
        />
      </span>
    </button>
  );

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0A0714]/80 backdrop-blur-md animate-fadeIn motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-label="Deck Options"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-2xl max-h-[90vh] flex flex-col rounded-2xl bg-[#171233] border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#F6EFE6] tracking-tight truncate">
              Deck Options
            </h2>
            <p className="text-xs text-[#F6EFE6]/55 truncate mt-0.5">
              {deck ? deck.name : "Global collection preset"} · {draft.name}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close options"
            className="p-2 rounded-xl text-[#F6EFE6]/65 hover:text-[#F6EFE6] hover:bg-white/[0.06] transition-[opacity,transform] motion-reduce:transition-none"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Preset bar */}
        <div className="px-5 py-3 border-b border-white/[0.08] bg-[#0A0714]/40 flex flex-wrap items-center gap-2">
          <select
            value={draft.id}
            onChange={(e) => handleSwitchPreset(e.target.value)}
            aria-label="Select preset"
            className="rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-1.5 text-xs text-[#F6EFE6] focus:outline-none focus:border-[#E7A0B6]/60"
          >
            {allPresets.map((p) => (
              <option key={p.id} value={p.id} className="bg-[#171233] text-[#F6EFE6]">
                {p.name} ({p.scheduler === "fsrs5" ? "FSRS-5" : "SM-2"})
              </option>
            ))}
          </select>
          {!creatingPreset ? (
            <button
              type="button"
              onClick={() => setCreatingPreset(true)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-[#3A2148] px-2.5 py-1.5 text-xs text-[#F6EFE6]/85 transition-[opacity,background-color]"
            >
              <Plus className="w-3.5 h-3.5" />
              New Preset
            </button>
          ) : (
            <div className="flex items-center gap-1.5 flex-1 min-w-[200px]">
              <input
                type="text"
                value={newPresetName}
                onChange={(e) => setNewPresetName(e.target.value)}
                placeholder="Preset name..."
                className="flex-1 rounded-xl bg-[#0A0714] border border-white/[0.08] px-2.5 py-1.5 text-xs text-[#F6EFE6] focus:outline-none focus:border-[#E7A0B6]/60"
              />
              <button
                type="button"
                onClick={handleCreatePreset}
                className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-2.5 py-1.5 text-xs font-semibold hover:opacity-90"
              >
                Create
              </button>
              <button
                type="button"
                onClick={() => setCreatingPreset(false)}
                className="rounded-xl border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>

        {/* Section Tabs */}
        <div className="flex items-center gap-1 px-4 py-2 border-b border-white/[0.08] overflow-x-auto no-scrollbar">
          {tabs.map((t) => {
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3 py-1.5 text-xs font-medium transition-[background-color,color,opacity] motion-reduce:transition-none ${
                  active
                    ? "bg-[#3A2148] text-[#F3D7A1] border border-white/[0.12]"
                    : "text-[#F6EFE6]/60 hover:text-[#F6EFE6] hover:bg-white/[0.04] border border-transparent"
                }`}
              >
                {t.icon}
                {t.label}
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {activeTab === "scheduler" && (
            <>
              <div>
                <span className={labelCls}>Scheduling Algorithm</span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        mode: "fsrs5" as SchedulerMode,
                        title: "FSRS-5",
                        sub: "19-weight DSR memory model. Adapts to your recall history.",
                      },
                      {
                        mode: "sm2" as SchedulerMode,
                        title: "SM-2 V3",
                        sub: "Classic ease-factor scheduling used by Anki.",
                      },
                    ] as const
                  ).map((opt) => {
                    const selected = draft.scheduler === opt.mode;
                    return (
                      <button
                        key={opt.mode}
                        type="button"
                        onClick={() => updateDraft("scheduler", opt.mode)}
                        className={`rounded-xl border p-3.5 text-left transition-[border-color,background-color] motion-reduce:transition-none ${
                          selected
                            ? "bg-[#3A2148] border-[#E7A0B6]/60"
                            : "bg-[#0A0714]/60 border-white/[0.08] hover:border-white/[0.16]"
                        }`}
                      >
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#F6EFE6]">
                            {opt.title}
                          </span>
                          {selected && (
                            <Check className="w-4 h-4 text-[#E7A0B6]" />
                          )}
                        </div>
                        <p className="text-xs text-[#F6EFE6]/55 mt-1 leading-relaxed">
                          {opt.sub}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {draft.scheduler === "fsrs5" && (
                <div className="rounded-xl bg-[#0A0714]/60 border border-white/[0.08] p-4 space-y-4">
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <label htmlFor="hd-retention" className="text-xs font-medium text-[#F6EFE6]/80">
                        Desired Retention
                      </label>
                      <span className="text-sm font-semibold text-[#F3D7A1] tabular-nums">
                        {Math.round(draft.desiredRetention * 100)}%
                      </span>
                    </div>
                    <input
                      id="hd-retention"
                      type="range"
                      min={0.7}
                      max={0.99}
                      step={0.01}
                      value={draft.desiredRetention}
                      onChange={(e) =>
                        updateDraft("desiredRetention", Number(e.target.value))
                      }
                      className="w-full accent-[#E7A0B6] bg-transparent border-0"
                    />
                    <div className="flex justify-between text-[11px] text-[#F6EFE6]/45 mt-1 tabular-nums">
                      <span>70% (fewer reviews)</span>
                      <span>90% (balanced)</span>
                      <span>99% (exam cram)</span>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-white/[0.08]">
                    <div>
                      <div className="text-xs font-medium text-[#F6EFE6]">
                        Local FSRS-5 Weight Optimizer
                      </div>
                      <div className="text-[11px] text-[#F6EFE6]/50 mt-0.5 tabular-nums">
                        {validReviewCount} eligible reviews locally (50+ recommended)
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleResetWeights}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] hover:bg-white/[0.08] px-3 py-1.5 text-xs text-[#F6EFE6]/75"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Reset
                      </button>
                      <button
                        type="button"
                        onClick={handleRunOptimizer}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Run Local FSRS Optimizer
                      </button>
                    </div>
                  </div>

                  {optResult && (
                    <div
                      className={`rounded-xl border px-3 py-2 text-xs ${
                        optResult.usedFallback
                          ? "border-[#C4786A]/40 bg-[#C4786A]/10 text-[#F6EFE6]"
                          : "border-[#F3D7A1]/30 bg-[#F3D7A1]/10 text-[#F3D7A1]"
                      }`}
                    >
                      {optResult.usedFallback ? (
                        <>
                          Fallback kept: {optResult.sampleSize}/50 non-cram reviews available. Review more cards to enable personalized fitting.
                        </>
                      ) : (
                        <span className="tabular-nums">
                          Optimized on {optResult.sampleSize} reviews. Log-loss:{" "}
                          {optResult.lossBefore.toFixed(4)} →{" "}
                          {optResult.lossAfter.toFixed(4)}. Click Save to persist.
                        </span>
                      )}
                    </div>
                  )}

                  <div>
                    <button
                      type="button"
                      onClick={() => setShowWeights((s) => !s)}
                      className="inline-flex items-center gap-1 text-xs text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                    >
                      {showWeights ? (
                        <ChevronUp className="w-3.5 h-3.5" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5" />
                      )}
                      {showWeights ? "Hide" : "Inspect"} 19 FSRS-5 Weights
                    </button>
                    {showWeights && (
                      <div className="mt-2 grid grid-cols-4 sm:grid-cols-5 gap-1.5 text-[11px] tabular-nums">
                        {draft.fsrsWeights.map((w, idx) => (
                          <div
                            key={idx}
                            className="rounded-lg bg-[#171233] border border-white/[0.06] px-2 py-1 text-[#F6EFE6]/75"
                          >
                            <span className="text-[#F6EFE6]/40 mr-1">w{idx}</span>
                            {w.toFixed(3)}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {activeTab === "limits" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>New cards / day</label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={draft.newPerDay}
                    onChange={(e) => updateDraft("newPerDay", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Max reviews / day</label>
                  <input
                    type="number"
                    min={0}
                    max={9999}
                    value={draft.reviewsPerDay}
                    onChange={(e) => updateDraft("reviewsPerDay", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Learning steps (minutes)</label>
                  <input
                    type="text"
                    value={learnStepsText}
                    onChange={(e) => setLearnStepsText(e.target.value)}
                    placeholder="1, 10"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Relearning steps (minutes)</label>
                  <input
                    type="text"
                    value={relearnStepsText}
                    onChange={(e) => setRelearnStepsText(e.target.value)}
                    placeholder="10"
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Graduating interval (days)</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={draft.graduatingIntervalDays}
                    onChange={(e) =>
                      updateDraft("graduatingIntervalDays", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Easy interval (days)</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={draft.easyIntervalDays}
                    onChange={(e) => updateDraft("easyIntervalDays", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] grid grid-cols-2 sm:grid-cols-3 gap-3">
                <div>
                  <label className={labelCls}>Starting ease</label>
                  <input
                    type="number"
                    step={0.05}
                    min={1.3}
                    max={5}
                    value={draft.startingEase}
                    onChange={(e) => updateDraft("startingEase", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Easy bonus</label>
                  <input
                    type="number"
                    step={0.05}
                    min={1}
                    max={3}
                    value={draft.easyBonus}
                    onChange={(e) => updateDraft("easyBonus", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Hard multiplier</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={2}
                    value={draft.hardMultiplier}
                    onChange={(e) => updateDraft("hardMultiplier", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Interval modifier</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0.5}
                    max={2}
                    value={draft.intervalModifier}
                    onChange={(e) => updateDraft("intervalModifier", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Lapse new interval (0–1)</label>
                  <input
                    type="number"
                    step={0.05}
                    min={0}
                    max={1}
                    value={draft.lapseNewInterval}
                    onChange={(e) => updateDraft("lapseNewInterval", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Min / Max interval (d)</label>
                  <div className="flex gap-1.5">
                    <input
                      type="number"
                      min={1}
                      max={365}
                      value={draft.minIntervalDays}
                      onChange={(e) => updateDraft("minIntervalDays", Number(e.target.value))}
                      className={inputCls}
                      aria-label="Minimum interval days"
                    />
                    <input
                      type="number"
                      min={1}
                      max={36500}
                      value={draft.maxIntervalDays}
                      onChange={(e) => updateDraft("maxIntervalDays", Number(e.target.value))}
                      className={inputCls}
                      aria-label="Maximum interval days"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.08] grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Leech threshold (lapses)</label>
                  <input
                    type="number"
                    min={2}
                    max={50}
                    value={draft.leechThreshold}
                    onChange={(e) => updateDraft("leechThreshold", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Leech action</label>
                  <select
                    value={draft.leechAction}
                    onChange={(e) =>
                      updateDraft("leechAction", e.target.value as LeechAction)
                    }
                    className={inputCls}
                  >
                    <option value="tag" className="bg-[#171233]">Tag only</option>
                    <option value="suspend" className="bg-[#171233]">Suspend card</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {activeTab === "queue" && (
            <div className="space-y-3">
              {toggleRow(
                "Bury new siblings",
                "Hide other new cards from the same note until tomorrow.",
                draft.buryNewSiblings,
                (v) => updateDraft("buryNewSiblings", v)
              )}
              {toggleRow(
                "Bury review siblings",
                "Prevent related review cards from spoiling each other today.",
                draft.buryReviewSiblings,
                (v) => updateDraft("buryReviewSiblings", v)
              )}
              {toggleRow(
                "Interval fuzz",
                "Add small deterministic jitter to spread out clustered due dates.",
                draft.fuzzEnabled,
                (v) => updateDraft("fuzzEnabled", v)
              )}
              {toggleRow(
                "Load balance",
                "Shift intervals slightly toward quieter upcoming review days.",
                draft.loadBalance,
                (v) => updateDraft("loadBalance", v)
              )}

              <div className="rounded-xl bg-[#0A0714]/60 border border-white/[0.08] p-3.5">
                <div className="text-sm font-medium text-[#F6EFE6]">Easy days</div>
                <p className="text-xs text-[#F6EFE6]/50 mt-0.5 mb-2.5">
                  Avoid scheduling new review dates on selected weekdays when possible.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {WEEKDAYS.map((d) => {
                    const active = draft.easyDays.includes(d.idx);
                    return (
                      <button
                        key={d.idx}
                        type="button"
                        onClick={() => toggleEasyDay(d.idx)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-[background-color,border-color,color] motion-reduce:transition-none ${
                          active
                            ? "bg-[#E7A0B6] text-[#0A0714] border-[#E7A0B6]"
                            : "bg-white/[0.04] text-[#F6EFE6]/70 border-white/[0.08] hover:border-white/[0.16]"
                        }`}
                      >
                        {d.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div>
                  <label className={labelCls}>Learn-ahead limit (minutes)</label>
                  <input
                    type="number"
                    min={0}
                    max={120}
                    value={draft.learnAheadMin}
                    onChange={(e) => updateDraft("learnAheadMin", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Next day starts at (hour 0–23)</label>
                  <input
                    type="number"
                    min={0}
                    max={23}
                    value={draft.rolloverHour}
                    onChange={(e) => updateDraft("rolloverHour", Number(e.target.value))}
                    className={inputCls}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === "speed" && (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Speed Focus alert (seconds, 0 = off)</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={draft.speedFocusAlertSec}
                    onChange={(e) =>
                      updateDraft("speedFocusAlertSec", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>Auto-reveal answer (seconds, 0 = off)</label>
                  <input
                    type="number"
                    min={0}
                    max={300}
                    value={draft.speedFocusFlipSec}
                    onChange={(e) =>
                      updateDraft("speedFocusFlipSec", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
              </div>
              {toggleRow(
                "Auto-advance & auto-rate Again",
                "If unanswered after the reveal timer expires, automatically advance with Again.",
                draft.speedFocusAutoRate,
                (v) => updateDraft("speedFocusAutoRate", v)
              )}
              {toggleRow(
                "Auto-play audio on card flip",
                "Automatically read or play audio when a card opens.",
                draft.autoPlayAudio,
                (v) => updateDraft("autoPlayAudio", v)
              )}
            </div>
          )}

          {activeTab === "experience" && (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Daily review goal</label>
                  <input
                    type="number"
                    min={1}
                    max={2000}
                    value={settingsDraft.dailyGoalReviews}
                    onChange={(e) =>
                      updateSettings("dailyGoalReviews", Number(e.target.value))
                    }
                    className={inputCls}
                  />
                </div>
                <div>
                  <label className={labelCls}>TTS language</label>
                  <select
                    value={settingsDraft.ttsLang}
                    onChange={(e) => updateSettings("ttsLang", e.target.value)}
                    className={inputCls}
                  >
                    {TTS_LANGS.map((l) => (
                      <option key={l.value} value={l.value} className="bg-[#171233]">
                        {l.label} ({l.value})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="rounded-xl bg-[#0A0714]/60 border border-white/[0.08] p-3.5">
                <div className="flex items-center justify-between mb-1.5">
                  <label htmlFor="hd-tts-rate" className="text-xs font-medium text-[#F6EFE6]/80">
                    Speech synthesis rate
                  </label>
                  <span className="text-xs font-semibold text-[#F3D7A1] tabular-nums">
                    {settingsDraft.ttsRate.toFixed(1)}x
                  </span>
                </div>
                <input
                  id="hd-tts-rate"
                  type="range"
                  min={0.5}
                  max={2}
                  step={0.1}
                  value={settingsDraft.ttsRate}
                  onChange={(e) => updateSettings("ttsRate", Number(e.target.value))}
                  className="w-full accent-[#E7A0B6] bg-transparent border-0"
                />
              </div>

              <div>
                <span className={labelCls}>Study Theme</span>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: "candlelight", label: "Candlelight", icon: <Sun className="w-3.5 h-3.5" /> },
                      { id: "midnight", label: "Midnight", icon: <Moon className="w-3.5 h-3.5" /> },
                      { id: "paper", label: "Warm Paper", icon: <BookOpen className="w-3.5 h-3.5" /> },
                    ] as const
                  ).map((th) => (
                    <button
                      key={th.id}
                      type="button"
                      onClick={() => updateSettings("theme", th.id)}
                      className={`inline-flex items-center justify-center gap-1.5 rounded-xl border py-2.5 px-3 text-xs font-medium transition-[border-color,background-color,color] motion-reduce:transition-none ${
                        settingsDraft.theme === th.id
                          ? "bg-[#3A2148] border-[#E7A0B6]/60 text-[#F3D7A1]"
                          : "bg-[#0A0714]/60 border-white/[0.08] text-[#F6EFE6]/70 hover:border-white/[0.16]"
                      }`}
                    >
                      {th.icon}
                      {th.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {toggleRow(
                  "Show card timer",
                  "Display elapsed seconds during review.",
                  settingsDraft.showTimer,
                  (v) => updateSettings("showTimer", v)
                )}
                {toggleRow(
                  "Show remaining counts",
                  "Show blue/red/green due counters.",
                  settingsDraft.showRemaining,
                  (v) => updateSettings("showRemaining", v)
                )}
                {toggleRow(
                  "Show next intervals",
                  "Preview interval labels on rating buttons.",
                  settingsDraft.showNextIntervals,
                  (v) => updateSettings("showNextIntervals", v)
                )}
                {toggleRow(
                  "Keyboard shortcuts",
                  "Space, 1-4, e, s, @, b, i, r, Ctrl+Z.",
                  settingsDraft.enableShortcuts,
                  (v) => updateSettings("enableShortcuts", v)
                )}
              </div>
              {toggleRow(
                "Swipe gestures",
                "Swipe left/right/up/down on mobile cards to rate.",
                settingsDraft.swipeMode,
                (v) => updateSettings("swipeMode", v)
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-5 py-3.5 border-t border-white/[0.08] bg-[#0A0714]/50">
          <span className="text-xs text-[#F6EFE6]/45">
            Changes apply immediately to this preset.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-[#F6EFE6]/75 hover:bg-white/[0.06] transition-[opacity,background-color]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-2 text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition-[opacity,transform] motion-reduce:transition-none"
            >
              Save Options
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
