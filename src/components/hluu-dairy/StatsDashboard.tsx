"use client";

import React, { useMemo, useState } from "react";
import {
  Flame,
  Clock,
  CheckCircle2,
  Activity,
  PauseCircle,
  RotateCcw,
  AlertTriangle,
} from "lucide-react";
import type {
  Card,
  Deck,
  DeckOptionsPreset,
  Note,
} from "@/lib/hluu-dairy/types";
import type { HluuStatsSummary } from "@/lib/hluu-dairy/stats";
import { simulateFsrsRetention } from "@/lib/hluu-dairy/schedulers";
import { stripHtml } from "@/lib/hluu-dairy/parsers";

export interface StatsDashboardProps {
  stats: HluuStatsSummary;
  cards: Card[];
  notes: Note[];
  decks: Deck[];
  preset: DeckOptionsPreset;
  selectedDeckId: string | "all";
  onSelectDeckScope: (deckId: string | "all") => void;
  onSuspendCard: (card: Card) => void;
  onResetCard: (card: Card) => void;
}

const HEATMAP_COLORS = [
  "bg-white/[0.04] border-white/[0.05]",
  "bg-[#3A2148] border-[#3A2148]",
  "bg-[#7A4465] border-[#7A4465]",
  "bg-[#B8728F] border-[#B8728F]",
  "bg-[#E7A0B6] border-[#E7A0B6]",
] as const;

export default function StatsDashboard({
  stats,
  cards,
  notes,
  decks,
  preset,
  selectedDeckId,
  onSelectDeckScope,
  onSuspendCard,
  onResetCard,
}: StatsDashboardProps) {
  const [forecastWindow, setForecastWindow] = useState<30 | 90>(30);
  const [simRetention, setSimRetention] = useState<number>(preset.desiredRetention);
  const [hoveredHeatDay, setHoveredHeatDay] = useState<{
    dayKey: string;
    count: number;
  } | null>(null);

  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n] as const)), [notes]);
  const deckMap = useMemo(() => new Map(decks.map((d) => [d.id, d] as const)), [decks]);

  const heatmapWeeks = useMemo(() => {
    const weeks: typeof stats.heatmap[] = [];
    for (let i = 0; i < stats.heatmap.length; i += 7) {
      weeks.push(stats.heatmap.slice(i, i + 7));
    }
    return weeks;
  }, [stats]);

  const forecastData = forecastWindow === 30 ? stats.forecast30 : stats.forecast90;
  const maxForecastTotal = useMemo(
    () => Math.max(1, ...forecastData.map((d) => d.total)),
    [forecastData]
  );

  const simSeries = useMemo(
    () => simulateFsrsRetention(cards, simRetention, preset.fsrsWeights, 30),
    [cards, simRetention, preset.fsrsWeights]
  );

  const simSvgPath = useMemo(() => {
    if (simSeries.length === 0) return "";
    const w = 360;
    const h = 110;
    const padX = 10;
    const padY = 10;
    const innerW = w - padX * 2;
    const innerH = h - padY * 2;
    return simSeries
      .map((pt, idx) => {
        const x = padX + (idx / Math.max(1, simSeries.length - 1)) * innerW;
        const y = padY + (1 - Math.max(0, Math.min(1, pt.avgRetrievability))) * innerH;
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [simSeries]);

  const simDueSum = useMemo(
    () => simSeries.reduce((acc, s) => acc + s.dueCount, 0),
    [simSeries]
  );

  const maxIntervalBucket = useMemo(
    () => Math.max(1, ...stats.intervalDist.map((b) => b.count)),
    [stats.intervalDist]
  );
  const maxEaseBucket = useMemo(
    () => Math.max(1, ...stats.easeDist.map((b) => b.count)),
    [stats.easeDist]
  );

  const stateTotal = Math.max(
    1,
    stats.newCount +
      stats.learningCount +
      stats.youngCount +
      stats.matureCount +
      stats.suspendedCount +
      stats.buriedCount
  );

  const stateSegments = [
    { label: "New", count: stats.newCount, color: "#7BB3E8" },
    { label: "Learning", count: stats.learningCount, color: "#C4786A" },
    { label: "Young", count: stats.youngCount, color: "#8CC8A2" },
    { label: "Mature", count: stats.matureCount, color: "#F3D7A1" },
    { label: "Suspended", count: stats.suspendedCount, color: "#8B7E96" },
    { label: "Buried", count: stats.buriedCount, color: "#504661" },
  ];

  return (
    <div className="space-y-4">
      {/* Scope Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#171233] border border-white/[0.08] px-4 py-3">
        <div>
          <h2 className="text-sm font-semibold text-[#F6EFE6]">Collection Analytics</h2>
          <p className="text-xs text-[#F6EFE6]/50">
            Local FSRS-5 & SM-2 telemetry across {stats.totalCards} cards
          </p>
        </div>
        <select
          value={selectedDeckId}
          onChange={(e) => onSelectDeckScope(e.target.value)}
          aria-label="Filter analytics by deck"
          className="rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-1.5 text-xs text-[#F6EFE6] focus:outline-none focus:border-[#E7A0B6]/60"
        >
          <option value="all" className="bg-[#171233]">All Decks</option>
          {decks.map((d) => (
            <option key={d.id} value={d.id} className="bg-[#171233]">
              {d.name}
            </option>
          ))}
        </select>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#F6EFE6]/55">
            <span>Reviewed Today</span>
            <CheckCircle2 className="w-4 h-4 text-[#E7A0B6]" />
          </div>
          <div className="text-2xl font-semibold text-[#F6EFE6] mt-1.5 tabular-nums">
            {stats.reviewsToday}
          </div>
          <div className="text-[11px] text-[#F6EFE6]/45 mt-1 tabular-nums">
            Avg {stats.dailyAverage}/day · {stats.totalReviews} total
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#F6EFE6]/55">
            <span>Study Time Today</span>
            <Clock className="w-4 h-4 text-[#F3D7A1]" />
          </div>
          <div className="text-2xl font-semibold text-[#F6EFE6] mt-1.5 tabular-nums">
            {stats.studyMinutesToday}m
          </div>
          <div className="text-[11px] text-[#F6EFE6]/45 mt-1 tabular-nums">
            Peak day: {stats.maxDailyReviews} reviews
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#F6EFE6]/55">
            <span>Current Streak</span>
            <Flame className="w-4 h-4 text-[#F3D7A1]" />
          </div>
          <div className="text-2xl font-semibold text-[#F3D7A1] mt-1.5 tabular-nums">
            {stats.currentStreak}d
          </div>
          <div className="text-[11px] text-[#F6EFE6]/45 mt-1 tabular-nums">
            Longest: {stats.longestStreak}d
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4">
          <div className="flex items-center justify-between text-xs text-[#F6EFE6]/55">
            <span>Avg Retrievability</span>
            <Activity className="w-4 h-4 text-[#8CC8A2]" />
          </div>
          <div className="text-2xl font-semibold text-[#F6EFE6] mt-1.5 tabular-nums">
            {stats.avgRetrievability > 0
              ? `${Math.round(stats.avgRetrievability * 100)}%`
              : "—"}
          </div>
          <div className="text-[11px] text-[#F6EFE6]/45 mt-1 tabular-nums">
            Stability: {stats.avgStability > 0 ? `${stats.avgStability}d` : "—"} · Ease{" "}
            {stats.avgEase > 0 ? `${Math.round(stats.avgEase * 100)}%` : "—"}
          </div>
        </div>
      </div>

      {/* 365-Day Heatmap */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-xs font-semibold text-[#F6EFE6]">365-Day Review Heatmap</h3>
            <p className="text-[11px] text-[#F6EFE6]/45 tabular-nums">
              {hoveredHeatDay
                ? `${hoveredHeatDay.dayKey}: ${hoveredHeatDay.count} review${hoveredHeatDay.count === 1 ? "" : "s"}`
                : "Hover a cell to inspect daily count"}
            </p>
          </div>
          <div className="flex items-center gap-1 text-[10px] text-[#F6EFE6]/45">
            <span>Less</span>
            {HEATMAP_COLORS.map((c, idx) => (
              <span key={idx} className={`w-2.5 h-2.5 rounded-[3px] border ${c}`} />
            ))}
            <span>More</span>
          </div>
        </div>
        <div className="overflow-x-auto pb-1">
          <div className="inline-flex gap-1">
            {heatmapWeeks.map((week, wIdx) => (
              <div key={wIdx} className="flex flex-col gap-1">
                {week.map((day) => (
                  <div
                    key={day.dayKey}
                    onMouseEnter={() =>
                      setHoveredHeatDay({ dayKey: day.dayKey, count: day.count })
                    }
                    title={`${day.dayKey}: ${day.count} reviews`}
                    className={`w-2.5 h-2.5 rounded-[3px] border transition-opacity hover:opacity-80 ${
                      HEATMAP_COLORS[day.level]
                    }`}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Forecast & Card State */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#F6EFE6]">Future Due Forecast</h3>
              <p className="text-[11px] text-[#F6EFE6]/45">
                Stacked by learning, young (&lt;21d), and mature (21d+)
              </p>
            </div>
            <div className="flex items-center gap-1 rounded-xl bg-[#0A0714] p-0.5 border border-white/[0.08] text-[11px]">
              {([30, 90] as const).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setForecastWindow(w)}
                  className={`px-2.5 py-1 rounded-lg font-medium tabular-nums ${
                    forecastWindow === w
                      ? "bg-[#3A2148] text-[#F3D7A1]"
                      : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
                  }`}
                >
                  {w}d
                </button>
              ))}
            </div>
          </div>

          <div className="h-36 flex items-end gap-[2px] pt-2">
            {forecastData.map((d) => {
              const maturePct = (d.mature / maxForecastTotal) * 100;
              const youngPct = (d.young / maxForecastTotal) * 100;
              const learnPct = (d.learning / maxForecastTotal) * 100;
              return (
                <div
                  key={d.dayOffset}
                  title={`Day +${d.dayOffset} (${d.dayKey}): ${d.total} due (${d.mature} mature, ${d.young} young, ${d.learning} learning)`}
                  className="flex-1 h-full flex flex-col justify-end group"
                >
                  <div className="w-full flex flex-col justify-end h-full rounded-t-sm overflow-hidden">
                    {d.learning > 0 && (
                      <div
                        style={{ height: `${learnPct}%` }}
                        className="w-full bg-[#C4786A] min-h-[2px]"
                      />
                    )}
                    {d.young > 0 && (
                      <div
                        style={{ height: `${youngPct}%` }}
                        className="w-full bg-[#8CC8A2] min-h-[2px]"
                      />
                    )}
                    {d.mature > 0 && (
                      <div
                        style={{ height: `${maturePct}%` }}
                        className="w-full bg-[#F3D7A1] min-h-[2px]"
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex items-center justify-between text-[10px] text-[#F6EFE6]/45 tabular-nums">
            <span>Today</span>
            <span>+{Math.round(forecastWindow / 2)}d</span>
            <span>+{forecastWindow}d</span>
          </div>
        </div>

        {/* Card State + True Retention */}
        <div className="lg:col-span-5 rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-4">
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-[#F6EFE6]">Card States</h3>
            <div className="h-3 w-full rounded-full bg-[#0A0714] overflow-hidden flex">
              {stateSegments.map((seg) =>
                seg.count > 0 ? (
                  <div
                    key={seg.label}
                    style={{
                      width: `${(seg.count / stateTotal) * 100}%`,
                      backgroundColor: seg.color,
                    }}
                    title={`${seg.label}: ${seg.count}`}
                  />
                ) : null
              )}
            </div>
            <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
              {stateSegments.map((seg) => (
                <div key={seg.label} className="flex items-center gap-1.5 text-[#F6EFE6]/70">
                  <span
                    className="w-2 h-2 rounded-full shrink-0"
                    style={{ backgroundColor: seg.color }}
                  />
                  <span className="truncate">{seg.label}</span>
                  <span className="text-[#F6EFE6] font-medium ml-auto">{seg.count}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2 pt-2 border-t border-white/[0.08]">
            <h3 className="text-xs font-semibold text-[#F6EFE6]">True Retention (Review Cards)</h3>
            <div className="grid grid-cols-5 gap-1.5 text-center tabular-nums">
              {stats.retention.map((r) => (
                <div
                  key={r.label}
                  className="rounded-xl bg-[#0A0714]/60 border border-white/[0.06] py-2 px-1"
                >
                  <div className="text-[10px] text-[#F6EFE6]/45">{r.label}</div>
                  <div className="text-xs font-semibold text-[#F3D7A1] mt-0.5">
                    {r.total > 0 ? `${r.retentionPct}%` : "—"}
                  </div>
                  <div className="text-[10px] text-[#F6EFE6]/40">
                    {r.passed}/{r.total}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Answer Buttons & FSRS Retention Simulator */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-6 rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
          <h3 className="text-xs font-semibold text-[#F6EFE6]">Answer Buttons Distribution</h3>
          <div className="space-y-2.5">
            {stats.answerButtons.map((ab) => {
              const t = Math.max(1, ab.total);
              return (
                <div key={ab.group} className="space-y-1">
                  <div className="flex items-center justify-between text-[11px] tabular-nums">
                    <span className="capitalize text-[#F6EFE6]/80 font-medium">{ab.group}</span>
                    <span className="text-[#F6EFE6]/55">
                      {ab.total > 0 ? `${ab.passPct}% pass (${ab.total})` : "No reviews yet"}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-[#0A0714] overflow-hidden flex">
                    {ab.total > 0 && (
                      <>
                        <div style={{ width: `${(ab.counts[1] / t) * 100}%` }} className="bg-[#C4786A]" />
                        <div style={{ width: `${(ab.counts[2] / t) * 100}%` }} className="bg-[#E5B27A]" />
                        <div style={{ width: `${(ab.counts[3] / t) * 100}%` }} className="bg-[#8CC8A2]" />
                        <div style={{ width: `${(ab.counts[4] / t) * 100}%` }} className="bg-[#7BB3E8]" />
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-3 text-[10px] text-[#F6EFE6]/55 pt-1">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#C4786A]" />Again</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#E5B27A]" />Hard</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#8CC8A2]" />Good</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#7BB3E8]" />Easy</span>
          </div>
        </div>

        {/* FSRS Retention Simulator SVG */}
        <div className="lg:col-span-6 rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-[#F6EFE6]">FSRS-5 Retention Curve Simulator</h3>
              <p className="text-[11px] text-[#F6EFE6]/45 tabular-nums">
                Projected 30d recall decay · {simDueSum} simulated reviews
              </p>
            </div>
            <span className="text-xs font-semibold text-[#F3D7A1] tabular-nums">
              Target {Math.round(simRetention * 100)}%
            </span>
          </div>
          <input
            type="range"
            min={0.75}
            max={0.98}
            step={0.01}
            value={simRetention}
            onChange={(e) => setSimRetention(Number(e.target.value))}
            aria-label="Simulated desired retention"
            className="w-full accent-[#E7A0B6] bg-transparent border-0"
          />
          <svg
            viewBox="0 0 360 110"
            className="w-full h-28 rounded-xl bg-[#0A0714] border border-white/[0.06]"
            role="img"
            aria-label="Simulated FSRS retrievability curve over 30 days"
          >
            <line
              x1="10"
              y1={10 + (1 - simRetention) * 90}
              x2="350"
              y2={10 + (1 - simRetention) * 90}
              stroke="#F3D7A1"
              strokeOpacity="0.35"
              strokeDasharray="4 4"
            />
            {simSvgPath && (
              <path
                d={simSvgPath}
                fill="none"
                stroke="#E7A0B6"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            )}
          </svg>
        </div>
      </div>

      {/* Distributions + Hourly Success */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#F6EFE6]">Interval Distribution</h3>
          <div className="space-y-1.5">
            {stats.intervalDist.map((b) => (
              <div key={b.label} className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className="w-12 text-[#F6EFE6]/55">{b.label}</span>
                <div className="flex-1 h-2 rounded-full bg-[#0A0714] overflow-hidden">
                  <div
                    style={{ width: `${(b.count / maxIntervalBucket) * 100}%` }}
                    className="h-full bg-[#E7A0B6] rounded-full"
                  />
                </div>
                <span className="w-7 text-right text-[#F6EFE6]/75">{b.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#F6EFE6]">Ease Distribution</h3>
          <div className="space-y-1.5">
            {stats.easeDist.map((b) => (
              <div key={b.label} className="flex items-center gap-2 text-[11px] tabular-nums">
                <span className="w-12 text-[#F6EFE6]/55">{b.label}</span>
                <div className="flex-1 h-2 rounded-full bg-[#0A0714] overflow-hidden">
                  <div
                    style={{ width: `${(b.count / maxEaseBucket) * 100}%` }}
                    className="h-full bg-[#F3D7A1] rounded-full"
                  />
                </div>
                <span className="w-7 text-right text-[#F6EFE6]/75">{b.count}</span>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-2.5">
          <h3 className="text-xs font-semibold text-[#F6EFE6]">Hourly Recall Rate</h3>
          <div className="h-28 flex items-end gap-[3px] pt-2">
            {stats.hourly.map((h) => (
              <div
                key={h.hour}
                title={`${h.hour}:00 — ${h.total > 0 ? `${h.passPct}% pass (${h.total})` : "No reviews"}`}
                className="flex-1 h-full flex flex-col justify-end"
              >
                <div
                  style={{ height: `${h.total > 0 ? Math.max(8, h.passPct) : 4}%` }}
                  className={`w-full rounded-t-sm ${
                    h.total === 0
                      ? "bg-white/[0.05]"
                      : h.passPct >= 85
                        ? "bg-[#8CC8A2]"
                        : h.passPct >= 70
                          ? "bg-[#F3D7A1]"
                          : "bg-[#C4786A]"
                  }`}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between text-[10px] text-[#F6EFE6]/45 tabular-nums">
            <span>00h</span>
            <span>06h</span>
            <span>12h</span>
            <span>18h</span>
            <span>23h</span>
          </div>
        </div>
      </div>

      {/* Leech Radar */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-[#C4786A]" />
            <div>
              <h3 className="text-xs font-semibold text-[#F6EFE6]">Leech Radar</h3>
              <p className="text-[11px] text-[#F6EFE6]/45">
                Cards with {preset.leechThreshold}+ lapses that may need rewriting or splitting
              </p>
            </div>
          </div>
          <span className="text-xs font-semibold text-[#C4786A] tabular-nums">
            {stats.leeches.length} flagged
          </span>
        </div>

        {stats.leeches.length === 0 ? (
          <p className="text-xs text-[#F6EFE6]/45 py-2">
            No leeches detected in this scope.
          </p>
        ) : (
          <div className="divide-y divide-white/[0.06]">
            {stats.leeches.slice(0, 12).map((card) => {
              const note = noteMap.get(card.noteId);
              const deck = deckMap.get(card.deckId);
              const front = note
                ? stripHtml(Object.values(note.fields)[0] ?? "").slice(0, 90)
                : "Card";
              return (
                <div
                  key={card.id}
                  className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="text-[#F6EFE6] font-medium truncate">{front || "(Empty)"}</div>
                    <div className="text-[11px] text-[#F6EFE6]/45 tabular-nums">
                      {deck?.name ?? "Deck"} · {card.lapses} lapses ·{" "}
                      {card.queue === "suspended" ? "Suspended" : card.state}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {card.queue !== "suspended" && (
                      <button
                        type="button"
                        onClick={() => onSuspendCard(card)}
                        className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F6EFE6]/80 hover:bg-white/[0.08]"
                      >
                        <PauseCircle className="w-3 h-3" />
                        Suspend
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onResetCard(card)}
                      className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-white/[0.04] px-2.5 py-1 text-[11px] text-[#F3D7A1] hover:bg-white/[0.08]"
                    >
                      <RotateCcw className="w-3 h-3" />
                      Reset
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
