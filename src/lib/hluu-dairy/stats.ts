import type { Card, Rating, ReviewLog } from "./types";
import {
  fsrsRetrievability,
  getStudyDayIndex,
  getStudyDayKey,
} from "./schedulers";

export interface HeatmapDay {
  dayKey: string;
  dayIndex: number;
  count: number;
  level: 0 | 1 | 2 | 3 | 4;
}

export interface ForecastDay {
  dayOffset: number;
  dayKey: string;
  learning: number;
  young: number;
  mature: number;
  total: number;
}

export interface RetentionBucket {
  label: string;
  days: number;
  total: number;
  passed: number;
  retentionPct: number;
}

export interface AnswerButtonStat {
  group: "learning" | "young" | "mature";
  counts: Record<Rating, number>;
  total: number;
  passPct: number;
}

export interface HourBucket {
  hour: number;
  total: number;
  passed: number;
  passPct: number;
}

export interface HistogramBucket {
  label: string;
  count: number;
}

export interface HluuStatsSummary {
  totalCards: number;
  newCount: number;
  learningCount: number;
  youngCount: number;
  matureCount: number;
  suspendedCount: number;
  buriedCount: number;
  leechCount: number;
  reviewsToday: number;
  studyMinutesToday: number;
  totalReviews: number;
  currentStreak: number;
  longestStreak: number;
  dailyAverage: number;
  maxDailyReviews: number;
  avgEase: number;
  avgStability: number;
  avgRetrievability: number;
  heatmap: HeatmapDay[];
  forecast30: ForecastDay[];
  forecast90: ForecastDay[];
  retention: RetentionBucket[];
  answerButtons: AnswerButtonStat[];
  hourly: HourBucket[];
  intervalDist: HistogramBucket[];
  easeDist: HistogramBucket[];
  leeches: Card[];
}

const MS_PER_DAY = 86_400_000;
const MS_PER_HOUR = 3_600_000;
const MAX_SINGLE_REVIEW_MS = 300_000;
const HEATMAP_DAYS = 365;

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

function pct1(part: number, total: number): number {
  return total > 0 ? round1((part / total) * 100) : 0;
}

function safeRolloverHour(rolloverHour: number): number {
  if (!Number.isFinite(rolloverHour)) return 4;
  return Math.max(0, Math.min(23, Math.floor(rolloverHour)));
}

function dayKeyFromIndex(dayIndex: number, rolloverHour: number): string {
  const anchorMs = dayIndex * MS_PER_DAY + rolloverHour * MS_PER_HOUR + MS_PER_DAY / 2;
  return getStudyDayKey(anchorMs, rolloverHour);
}

function heatmapLevel(count: number, maxDailyReviews: number): 0 | 1 | 2 | 3 | 4 {
  if (count <= 0) return 0;
  if (maxDailyReviews < 40) {
    const ratio = count / Math.max(1, maxDailyReviews);
    if (ratio <= 0.25) return 1;
    if (ratio <= 0.5) return 2;
    if (ratio <= 0.75) return 3;
    return 4;
  }
  if (count <= 9) return 1;
  if (count <= 29) return 2;
  if (count <= 59) return 3;
  return 4;
}

function emptyRatingCounts(): Record<Rating, number> {
  return { 1: 0, 2: 0, 3: 0, 4: 0 };
}

function buildForecast(
  cards: Card[],
  todayIdx: number,
  rolloverHour: number,
  days: number
): ForecastDay[] {
  const forecast: ForecastDay[] = Array.from({ length: days }, (_, dayOffset) => ({
    dayOffset,
    dayKey: dayKeyFromIndex(todayIdx + dayOffset, rolloverHour),
    learning: 0,
    young: 0,
    mature: 0,
    total: 0,
  }));

  for (const card of cards) {
    if (
      card.queue === "suspended" ||
      card.queue === "buried_sibling" ||
      card.queue === "buried_user"
    ) {
      continue;
    }
    if (card.state === "learning" || card.state === "relearning") {
      const dueIdx = getStudyDayIndex(card.due, rolloverHour);
      const offset = Math.max(0, dueIdx - todayIdx);
      if (offset < days) {
        forecast[offset].learning += 1;
        forecast[offset].total += 1;
      }
    } else if (card.state === "review") {
      const offset = Math.max(0, Math.floor(card.due) - todayIdx);
      if (offset < days) {
        if (card.interval < 21) forecast[offset].young += 1;
        else forecast[offset].mature += 1;
        forecast[offset].total += 1;
      }
    }
  }

  return forecast;
}

export function computeStats(
  cards: Card[],
  revlog: ReviewLog[],
  nowMs: number,
  options?: {
    rolloverHour?: number;
    deckIds?: Set<string>;
    leechThreshold?: number;
  }
): HluuStatsSummary {
  const rolloverHour = safeRolloverHour(options?.rolloverHour ?? 4);
  const leechThreshold = Math.max(1, options?.leechThreshold ?? 8);
  const deckIds = options?.deckIds;

  const scopedCards = deckIds ? cards.filter((c) => deckIds.has(c.deckId)) : cards;
  const scopedLogs = deckIds ? revlog.filter((l) => deckIds.has(l.deckId)) : revlog;
  const nonCramLogs = scopedLogs.filter((l) => !l.isCram);

  const todayIdx = getStudyDayIndex(nowMs, rolloverHour);

  let newCount = 0;
  let learningCount = 0;
  let youngCount = 0;
  let matureCount = 0;
  let suspendedCount = 0;
  let buriedCount = 0;

  let easeSum = 0;
  let easeCount = 0;
  let stabilitySum = 0;
  let stabilityCount = 0;
  let retrievabilitySum = 0;
  let retrievabilityCount = 0;

  const intervalBuckets: HistogramBucket[] = [
    { label: "1d", count: 0 },
    { label: "2-3d", count: 0 },
    { label: "4-7d", count: 0 },
    { label: "1-3w", count: 0 },
    { label: "1-3m", count: 0 },
    { label: "3-12m", count: 0 },
    { label: "1y+", count: 0 },
  ];

  const easeBuckets: HistogramBucket[] = [
    { label: "<1.5", count: 0 },
    { label: "1.5-1.9", count: 0 },
    { label: "2.0-2.3", count: 0 },
    { label: "2.4-2.6", count: 0 },
    { label: "2.7-3.0", count: 0 },
    { label: "3.0+", count: 0 },
  ];

  for (const card of scopedCards) {
    if (card.queue === "suspended") {
      suspendedCount += 1;
    } else if (card.queue === "buried_sibling" || card.queue === "buried_user") {
      buriedCount += 1;
    } else if (card.state === "new") {
      newCount += 1;
    } else if (card.state === "learning" || card.state === "relearning") {
      learningCount += 1;
    } else if (card.state === "review") {
      if (card.interval < 21) youngCount += 1;
      else matureCount += 1;
    }

    if (card.queue !== "suspended" && card.state !== "new") {
      if (Number.isFinite(card.ease) && card.ease > 0) {
        easeSum += card.ease;
        easeCount += 1;
        if (card.ease < 1.5) easeBuckets[0].count += 1;
        else if (card.ease < 2.0) easeBuckets[1].count += 1;
        else if (card.ease < 2.4) easeBuckets[2].count += 1;
        else if (card.ease < 2.7) easeBuckets[3].count += 1;
        else if (card.ease <= 3.0) easeBuckets[4].count += 1;
        else easeBuckets[5].count += 1;
      }

      if (card.fsrs.stability > 0 && Number.isFinite(card.fsrs.stability)) {
        stabilitySum += card.fsrs.stability;
        stabilityCount += 1;
        const elapsedDays =
          card.fsrs.lastReview != null
            ? Math.max(0, (nowMs - card.fsrs.lastReview) / MS_PER_DAY)
            : Math.max(0, card.fsrs.elapsedDays);
        retrievabilitySum += fsrsRetrievability(elapsedDays, card.fsrs.stability);
        retrievabilityCount += 1;
      }
    }

    if (card.queue !== "suspended" && card.state === "review") {
      const ivl = card.interval;
      if (ivl <= 1) intervalBuckets[0].count += 1;
      else if (ivl <= 3) intervalBuckets[1].count += 1;
      else if (ivl <= 7) intervalBuckets[2].count += 1;
      else if (ivl <= 21) intervalBuckets[3].count += 1;
      else if (ivl <= 90) intervalBuckets[4].count += 1;
      else if (ivl <= 365) intervalBuckets[5].count += 1;
      else intervalBuckets[6].count += 1;
    }
  }

  const leeches = scopedCards
    .filter((c) => c.lapses >= leechThreshold)
    .sort((a, b) => b.lapses - a.lapses || b.mod - a.mod);

  const countsByDay = new Map<number, number>();
  let reviewsToday = 0;
  let studyDurationTodayMs = 0;

  for (const log of scopedLogs) {
    const dayIdx = getStudyDayIndex(log.reviewedAt, rolloverHour);
    countsByDay.set(dayIdx, (countsByDay.get(dayIdx) ?? 0) + 1);
    if (dayIdx === todayIdx) {
      reviewsToday += 1;
      const clampedDuration = Math.min(
        MAX_SINGLE_REVIEW_MS,
        Math.max(0, Number.isFinite(log.durationMs) ? log.durationMs : 0)
      );
      studyDurationTodayMs += clampedDuration;
    }
  }

  let maxDailyReviews = 0;
  for (const count of countsByDay.values()) {
    if (count > maxDailyReviews) maxDailyReviews = count;
  }

  const heatmapStartIdx = todayIdx - (HEATMAP_DAYS - 1);
  let windowTotal = 0;
  let earliestWindowActiveDay: number | null = null;
  const heatmap: HeatmapDay[] = [];
  for (let i = 0; i < HEATMAP_DAYS; i++) {
    const dayIndex = heatmapStartIdx + i;
    const count = countsByDay.get(dayIndex) ?? 0;
    if (count > 0) {
      windowTotal += count;
      if (earliestWindowActiveDay === null) earliestWindowActiveDay = dayIndex;
    }
    heatmap.push({
      dayKey: dayKeyFromIndex(dayIndex, rolloverHour),
      dayIndex,
      count,
      level: heatmapLevel(count, maxDailyReviews),
    });
  }

  const activeWindowSpan =
    earliestWindowActiveDay === null
      ? 0
      : Math.max(1, todayIdx - earliestWindowActiveDay + 1);
  const dailyAverage =
    activeWindowSpan > 0 ? round1(windowTotal / activeWindowSpan) : 0;

  let currentStreak = 0;
  let streakCursor = (countsByDay.get(todayIdx) ?? 0) > 0
    ? todayIdx
    : (countsByDay.get(todayIdx - 1) ?? 0) > 0
      ? todayIdx - 1
      : null;
  while (streakCursor !== null && (countsByDay.get(streakCursor) ?? 0) > 0) {
    currentStreak += 1;
    streakCursor -= 1;
  }

  const activeDaysSorted = [...countsByDay.entries()]
    .filter(([, count]) => count > 0)
    .map(([day]) => day)
    .sort((a, b) => a - b);
  let longestStreak = 0;
  let run = 0;
  for (let i = 0; i < activeDaysSorted.length; i++) {
    if (i > 0 && activeDaysSorted[i] === activeDaysSorted[i - 1] + 1) run += 1;
    else run = 1;
    if (run > longestStreak) longestStreak = run;
  }

  const forecast90 = buildForecast(scopedCards, todayIdx, rolloverHour, 90);
  const forecast30 = forecast90.slice(0, 30);

  const retentionDefs: { label: string; days: number }[] = [
    { label: "1d", days: 1 },
    { label: "7d", days: 7 },
    { label: "30d", days: 30 },
    { label: "365d", days: 365 },
    { label: "All", days: 0 },
  ];
  const retentionReviewLogs = nonCramLogs.filter((l) => l.stateBefore === "review");
  const retention: RetentionBucket[] = retentionDefs.map(({ label, days }) => {
    let total = 0;
    let passed = 0;
    for (const log of retentionReviewLogs) {
      if (days > 0) {
        const logDayIdx = getStudyDayIndex(log.reviewedAt, rolloverHour);
        const ageDays = todayIdx - logDayIdx;
        if (ageDays < 0 || ageDays >= days) continue;
      }
      total += 1;
      if (log.rating >= 2) passed += 1;
    }
    return {
      label,
      days,
      total,
      passed,
      retentionPct: pct1(passed, total),
    };
  });

  const buttonGroups: Record<"learning" | "young" | "mature", Record<Rating, number>> = {
    learning: emptyRatingCounts(),
    young: emptyRatingCounts(),
    mature: emptyRatingCounts(),
  };

  const hourlyRaw = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    total: 0,
    passed: 0,
  }));

  for (const log of nonCramLogs) {
    const group: "learning" | "young" | "mature" =
      log.stateBefore === "review"
        ? log.intervalBefore < 21
          ? "young"
          : "mature"
        : "learning";
    buttonGroups[group][log.rating] += 1;

    const hour = new Date(log.reviewedAt).getHours();
    if (hour >= 0 && hour < 24) {
      hourlyRaw[hour].total += 1;
      if (log.rating >= 2) hourlyRaw[hour].passed += 1;
    }
  }

  const answerButtons: AnswerButtonStat[] = (["learning", "young", "mature"] as const).map(
    (group) => {
      const counts = buttonGroups[group];
      const total = counts[1] + counts[2] + counts[3] + counts[4];
      const passed = counts[2] + counts[3] + counts[4];
      return {
        group,
        counts,
        total,
        passPct: pct1(passed, total),
      };
    }
  );

  const hourly: HourBucket[] = hourlyRaw.map(({ hour, total, passed }) => ({
    hour,
    total,
    passed,
    passPct: pct1(passed, total),
  }));

  return {
    totalCards: scopedCards.length,
    newCount,
    learningCount,
    youngCount,
    matureCount,
    suspendedCount,
    buriedCount,
    leechCount: leeches.length,
    reviewsToday,
    studyMinutesToday: round1(studyDurationTodayMs / 60_000),
    totalReviews: scopedLogs.length,
    currentStreak,
    longestStreak,
    dailyAverage,
    maxDailyReviews,
    avgEase: easeCount > 0 ? Math.round((easeSum / easeCount) * 100) / 100 : 0,
    avgStability: stabilityCount > 0 ? round1(stabilitySum / stabilityCount) : 0,
    avgRetrievability:
      retrievabilityCount > 0
        ? Math.round((retrievabilitySum / retrievabilityCount) * 1000) / 1000
        : 0,
    heatmap,
    forecast30,
    forecast90,
    retention,
    answerButtons,
    hourly,
    intervalDist: intervalBuckets,
    easeDist: easeBuckets,
    leeches,
  };
}
