import { DEFAULT_FSRS5_WEIGHTS } from "./types";
import type {
  Card,
  Deck,
  DeckOptionsPreset,
  IntervalPreview,
  QueueCounts,
  Rating,
  ReviewLog,
} from "./types";

// ---------------------------------------------------------------------------
// 1. Day-index helpers
// ---------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function safeRolloverHour(rolloverHour: number): number {
  if (!Number.isFinite(rolloverHour)) return 4;
  return clamp(Math.floor(rolloverHour), 0, 23);
}

/**
 * Integer day number shifted by `rolloverHour`.
 * A review at 23:30 with rollover 4 belongs to the same study day as one at 03:00.
 */
export function getStudyDayIndex(nowMs: number, rolloverHour: number): number {
  const shifted = nowMs - safeRolloverHour(rolloverHour) * 3_600_000;
  return Math.floor(shifted / MS_PER_DAY);
}

/** `"YYYY-MM-DD"` for the rollover-shifted day. */
export function getStudyDayKey(nowMs: number, rolloverHour: number): string {
  const shifted = new Date(nowMs - safeRolloverHour(rolloverHour) * 3_600_000);
  const y = shifted.getUTCFullYear();
  const m = String(shifted.getUTCMonth() + 1).padStart(2, "0");
  const d = String(shifted.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/** Human interval label: `<1m`, `10m`, `1.5h`, `1d`, `4d`, `2.3mo`, `1.2y`. */
export function formatInterval(days: number, isLearningMs?: number): string {
  if (isLearningMs !== undefined && isLearningMs > 0) {
    if (isLearningMs < 60_000) return "<1m";
    const mins = isLearningMs / 60_000;
    if (mins < 60) return `${Math.round(mins)}m`;
    const hours = mins / 60;
    if (hours < 24) return `${trimNum(hours)}h`;
  }
  if (days < 1) return "<1d";
  if (days < 30) return `${trimNum(days)}d`;
  if (days < 365) return `${trimNum(days / 30.44)}mo`;
  return `${trimNum(days / 365.25)}y`;
}

function trimNum(n: number): string {
  const rounded = Math.round(n * 10) / 10;
  return Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(1);
}

// ---------------------------------------------------------------------------
// 2. Deterministic fuzz / load balance / easy days
// ---------------------------------------------------------------------------

/** Deterministic PRNG in [0,1) from an integer seed (mulberry32). */
export function seededRandom(seed: number): number {
  let t = (seed | 0) + 0x6d2b79f5;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function hashSeed(card: Card): number {
  let h = 5381;
  const src = card.id;
  for (let i = 0; i < src.length; i++) {
    h = (h * 33) ^ src.charCodeAt(i);
  }
  return h ^ (card.reps * 2654435761);
}

/**
 * Anki V3 interval fuzz:
 *  - none for < 2.5d
 *  - +/-1 day for 2.5..6.9d
 *  - +/-5% (rounded to whole days, min 7) for >= 7d
 */
export function applyFuzz(
  intervalDays: number,
  card: Card,
  minDays: number,
  maxDays: number
): number {
  let out = intervalDays;
  const r = seededRandom(hashSeed(card));
  if (out < 2.5) {
    // no fuzz
  } else if (out < 7) {
    out += r < 0.5 ? -1 : 1;
  } else {
    const pct = 0.05;
    const lo = Math.round(out * (1 - pct));
    const hi = Math.round(out * (1 + pct));
    out = lo + Math.floor(r * (hi - lo + 1));
  }
  return clamp(Math.round(out), Math.max(1, minDays), Math.max(1, maxDays));
}

/**
 * Shifts a review day within [dueDay - maxShift, dueDay + maxShift] to the
 * least-loaded day, never before `minDueDay` (caller passes today+1).
 */
export function applyLoadBalance(
  dueDay: number,
  dueCountsByDay: Map<number, number>,
  maxShift: number,
  minDueDay = dueDay - maxShift
): number {
  if (maxShift <= 0) return Math.max(dueDay, minDueDay);
  const lo = Math.max(minDueDay, dueDay - maxShift);
  const hi = Math.max(lo, dueDay + maxShift);
  let bestDay = Math.max(dueDay, lo);
  let bestCount = Number.POSITIVE_INFINITY;
  for (let d = lo; d <= hi; d++) {
    const c = dueCountsByDay.get(d) ?? 0;
    if (c < bestCount) {
      bestCount = c;
      bestDay = d;
    }
  }
  return bestDay;
}

/**
 * Avoids weekdays in `easyDays` (0=Sun..6=Sat) if possible within +2 days.
 * Manager audit fix: epoch day 0 (1970-01-01) is Thursday (4).
 */
export function applyEasyDays(
  dueDay: number,
  easyDays: number[],
  minDueDay: number
): number {
  if (easyDays.length === 0) return Math.max(dueDay, minDueDay);
  const start = Math.max(dueDay, minDueDay);
  const startDow = (((start + 4) % 7) + 7) % 7;
  for (let offset = 0; offset <= 2; offset++) {
    const candidate = start + offset;
    const dow = (startDow + offset) % 7;
    if (!easyDays.includes(dow)) return candidate;
  }
  return start;
}

// ---------------------------------------------------------------------------
// 3. Exact FSRS-5 math
// ---------------------------------------------------------------------------

export const FSRS_FACTOR = 19 / 81;
export const FSRS_DECAY = -0.5;

export function fsrsRetrievability(
  elapsedDays: number,
  stability: number
): number {
  return Math.pow(
    1 +
      (FSRS_FACTOR * Math.max(0, elapsedDays)) /
        Math.max(0.001, stability),
    FSRS_DECAY
  );
}

export function fsrsNextInterval(
  stability: number,
  desiredRetention: number,
  maxInterval: number
): number {
  const r = clamp(desiredRetention, 0.7, 0.99);
  const raw =
    (stability / FSRS_FACTOR) *
    (Math.pow(r, 1 / FSRS_DECAY) - 1);
  return clamp(Math.round(raw), 1, Math.max(1, maxInterval));
}

export function fsrsInitStability(
  rating: Rating,
  w: readonly number[]
): number {
  return Math.max(0.1, w[clamp(rating, 1, 4) - 1]);
}

export function fsrsInitDifficulty(
  rating: Rating,
  w: readonly number[]
): number {
  const d = w[4] - Math.exp(w[5] * (clamp(rating, 1, 4) - 1)) + 1;
  return clamp(d, 1, 10);
}

export function fsrsNextDifficulty(
  d: number,
  rating: Rating,
  w: readonly number[]
): number {
  const deltaD = -w[6] * (clamp(rating, 1, 4) - 3);
  const damped = d + deltaD * ((10 - d) / 9);
  const target = fsrsInitDifficulty(4, w);
  return clamp(w[7] * target + (1 - w[7]) * damped, 1, 10);
}

// ---------------------------------------------------------------------------
// 3b. FSRS-5 advanced transitions, local optimizer & retention simulator
// (Qwen 03b_fsrs_advanced.md — Manager audit fixed 4 bugs: !isCram filter,
//  weight-coupled loss & [0.01..50] bound, readonly param typing, and
//  simulateFsrsRetention fsrsNextInterval arg + dueOffset calculation.)
// ---------------------------------------------------------------------------

export function fsrsShortTermStability(
  s: number,
  rating: Rating,
  w: readonly number[]
): number {
  return Math.max(0.1, s * Math.exp(w[17] * (clamp(rating, 1, 4) - 3 + w[18])));
}

export function fsrsNextRecallStability(
  d: number,
  s: number,
  r: number,
  rating: Rating,
  w: readonly number[]
): number {
  const mult =
    Math.exp(w[8]) *
      (11 - d) *
      Math.pow(Math.max(0.1, s), -w[9]) *
      (Math.exp(w[10] * (1 - r)) - 1) *
      (rating === 2 ? w[15] : 1) *
      (rating === 4 ? w[16] : 1) +
    1;
  return Math.max(0.1, s * mult);
}

export function fsrsNextForgetStability(
  d: number,
  s: number,
  r: number,
  w: readonly number[]
): number {
  return Math.max(
    0.1,
    Math.min(
      s,
      w[11] *
        Math.pow(Math.max(1, d), -w[12]) *
        (Math.pow(Math.max(0.1, s) + 1, w[13]) - 1) *
        Math.exp(w[14] * (1 - r))
    )
  );
}

export function optimizeFsrsWeights(
  logs: ReviewLog[],
  initialWeights?: readonly number[]
): {
  weights: number[];
  lossBefore: number;
  lossAfter: number;
  sampleSize: number;
  usedFallback: boolean;
} {
  const valid = logs.filter((l) => !l.isCram && l.intervalBefore > 0);
  const base: readonly number[] =
    initialWeights && initialWeights.length === 19
      ? initialWeights
      : DEFAULT_FSRS5_WEIGHTS;

  if (valid.length < 50) {
    return {
      weights: [...base],
      lossBefore: 0,
      lossAfter: 0,
      sampleSize: valid.length,
      usedFallback: true,
    };
  }

  // Group logs by card so candidate weights recompute stability along real history.
  const byCard = new Map<string, ReviewLog[]>();
  for (const l of valid) {
    const arr = byCard.get(l.cardId);
    if (arr) arr.push(l);
    else byCard.set(l.cardId, [l]);
  }
  for (const arr of byCard.values()) {
    arr.sort((a, b) => a.reviewedAt - b.reviewedAt);
  }

  const computeLoss = (w: readonly number[]): number => {
    let total = 0;
    let count = 0;
    for (const history of byCard.values()) {
      let s = fsrsInitStability(history[0].rating, w);
      let d = fsrsInitDifficulty(history[0].rating, w);
      for (let i = 1; i < history.length; i++) {
        const log = history[i];
        const elapsed = Math.max(0.1, log.intervalBefore);
        const r = fsrsRetrievability(elapsed, s);
        const p = clamp(r, 1e-5, 1 - 1e-5);
        const y = log.rating >= 2 ? 1 : 0;
        total -= y * Math.log(p) + (1 - y) * Math.log(1 - p);
        count++;
        d = fsrsNextDifficulty(d, log.rating, w);
        s =
          log.rating === 1
            ? fsrsNextForgetStability(d, s, r, w)
            : fsrsNextRecallStability(d, s, r, log.rating, w);
      }
    }
    return count > 0 ? total / count : 0;
  };

  const weights = [...base];
  const lossBefore = computeLoss(base);
  let currentLoss = lossBefore;
  const steps = [0.08, 0.04, 0.02];
  const indices = [0, 1, 2, 3, 8, 11, 14];

  for (const step of steps) {
    for (const idx of indices) {
      for (const dir of [1, -1]) {
        const candidate = [...weights];
        const hi = idx <= 3 ? 50 : 10;
        if (idx <= 3) {
          candidate[idx] = clamp(candidate[idx] * (1 + dir * step), 0.05, hi);
        } else {
          candidate[idx] = clamp(candidate[idx] + dir * step, 0.01, hi);
        }
        const candidateLoss = computeLoss(candidate);
        if (Number.isFinite(candidateLoss) && candidateLoss < currentLoss) {
          weights[idx] = candidate[idx];
          currentLoss = candidateLoss;
        }
      }
    }
  }

  return {
    weights,
    lossBefore,
    lossAfter: currentLoss,
    sampleSize: valid.length,
    usedFallback: false,
  };
}

export function simulateFsrsRetention(
  cards: Card[],
  desiredRetention: number,
  w: readonly number[],
  days = 30
): { dayOffset: number; avgRetrievability: number; dueCount: number }[] {
  const active = cards.filter(
    (c) => c.queue !== "suspended" && c.state !== "new"
  );
  const horizon = Math.max(0, days);
  const dueByOffset = new Map<number, number>();
  for (const c of active) {
    const s = Math.max(
      0.1,
      c.fsrs.stability > 0 ? c.fsrs.stability : c.interval || w[2] || 1
    );
    const nextInterval = fsrsNextInterval(s, desiredRetention, 36500);
    const dueOffset = Math.max(
      0,
      Math.round(nextInterval - Math.max(0, c.fsrs.elapsedDays))
    );
    dueByOffset.set(dueOffset, (dueByOffset.get(dueOffset) ?? 0) + 1);
  }

  const result: {
    dayOffset: number;
    avgRetrievability: number;
    dueCount: number;
  }[] = [];
  for (let dayOffset = 0; dayOffset < horizon; dayOffset++) {
    if (active.length === 0) {
      result.push({ dayOffset, avgRetrievability: 1, dueCount: 0 });
      continue;
    }
    let totalR = 0;
    for (const c of active) {
      const s = Math.max(
        0.1,
        c.fsrs.stability > 0 ? c.fsrs.stability : c.interval || w[2] || 1
      );
      const elapsed = Math.max(0, c.fsrs.elapsedDays) + dayOffset;
      totalR += fsrsRetrievability(elapsed, s);
    }
    result.push({
      dayOffset,
      avgRetrievability: totalR / active.length,
      dueCount: dueByOffset.get(dayOffset) ?? 0,
    });
  }
  return result;
}

// ---------------------------------------------------------------------------
// 4. Card scheduler & interval preview
// (Worker: openrouter/particle-ai/particle-1:free — oc_03c_schedule_card.md
//  Manager audit fixed 4 bugs: preset.scheduler === "fsrs5", applyFuzz args,
//  review nextDue as day-index integer, and learning preview labels in min/hr.)
// ---------------------------------------------------------------------------

export function scheduleCard(
  card: Card,
  rating: Rating,
  preset: DeckOptionsPreset,
  nowMs: number,
  options?: {
    isCram?: boolean;
    dueCountsByDay?: Map<number, number>;
    previewOnly?: boolean;
  }
): { card: Card; preview: IntervalPreview; becameLeech: boolean } {
  const next: Card = { ...card, fsrs: { ...card.fsrs } };
  if (options?.isCram) {
    next.reps = card.reps + 1;
    next.mod = nowMs;
    return {
      card: next,
      preview: {
        rating,
        label: "Cram",
        nextState: card.state,
        nextIntervalDays: card.interval,
        nextDue: card.due,
      },
      becameLeech: false,
    };
  }

  const today = getStudyDayIndex(nowMs, preset.rolloverHour);
  const learnSteps = preset.learningStepsMin.length ? preset.learningStepsMin : [1, 10];
  const relearnSteps = preset.relearningStepsMin.length ? preset.relearningStepsMin : [10];
  const w: readonly number[] =
    preset.fsrsWeights.length === 19 ? preset.fsrsWeights : DEFAULT_FSRS5_WEIGHTS;
  const isFsrs = preset.scheduler === "fsrs5";
  const minDays = Math.max(1, preset.minIntervalDays || 1);
  const maxDays = Math.max(minDays, preset.maxIntervalDays || 36500);
  const modifier = preset.intervalModifier || 1;
  let becameLeech = false;

  const finalizeReviewDay = (rawDays: number): { ivl: number; dueDay: number } => {
    let ivl = Math.round(clamp(rawDays, minDays, maxDays));
    if (preset.fuzzEnabled && !options?.previewOnly) {
      ivl = applyFuzz(ivl, card, minDays, maxDays);
    }
    let dueDay = today + ivl;
    if (preset.loadBalance && !options?.previewOnly && options?.dueCountsByDay && ivl >= 4) {
      dueDay = applyLoadBalance(
        dueDay,
        options.dueCountsByDay,
        Math.min(3, Math.floor(ivl * 0.15)),
        today + 1
      );
    }
    if (preset.easyDays.length && !options?.previewOnly) {
      dueDay = applyEasyDays(dueDay, preset.easyDays, today + 1);
    }
    ivl = Math.max(1, dueDay - today);
    return { ivl, dueDay };
  };

  let nextState = card.state;
  let nextQueue = card.queue;
  let nextDue = card.due;
  let nextInterval = card.interval;
  let nextEase = card.ease || preset.startingEase || 2.5;
  let nextLapses = card.lapses;
  let nextStepIndex = card.stepIndex;
  let elapsedDays = card.fsrs.elapsedDays;
  let learningDelayMs: number | undefined;

  if (card.state === "new" || card.state === "learning") {
    const stepIndex = Math.max(0, card.stepIndex ?? 0);
    const prevS = Math.max(0.1, card.fsrs.stability || 0.1);
    const newD =
      card.state === "new"
        ? fsrsInitDifficulty(rating, w)
        : fsrsNextDifficulty(card.fsrs.difficulty || 5, rating, w);
    const newS =
      card.state === "new"
        ? fsrsInitStability(rating, w)
        : fsrsShortTermStability(prevS, rating, w);
    next.fsrs.difficulty = newD;
    next.fsrs.stability = newS;
    nextState = "learning";
    nextQueue = "learning";
    elapsedDays = 0;

    if (rating === 1) {
      nextStepIndex = 0;
      learningDelayMs = learnSteps[0] * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else if (rating === 2) {
      nextStepIndex = stepIndex;
      const delayMin =
        learnSteps.length > 1 && stepIndex === 0
          ? (learnSteps[0] + learnSteps[1]) / 2
          : learnSteps[clamp(stepIndex, 0, learnSteps.length - 1)];
      learningDelayMs = delayMin * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else if (rating === 3 && stepIndex + 1 < learnSteps.length) {
      nextStepIndex = stepIndex + 1;
      learningDelayMs = learnSteps[nextStepIndex] * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else {
      const base = isFsrs
        ? fsrsNextInterval(newS, preset.desiredRetention, maxDays)
        : rating === 4
          ? preset.easyIntervalDays
          : preset.graduatingIntervalDays;
      const { ivl, dueDay } = finalizeReviewDay(base);
      nextState = "review";
      nextQueue = "review";
      nextInterval = ivl;
      nextDue = dueDay;
      nextStepIndex = 0;
    }
  } else if (card.state === "relearning") {
    const stepIndex = Math.max(0, card.stepIndex ?? 0);
    nextState = "relearning";
    nextQueue = "learning";
    next.fsrs.difficulty = fsrsNextDifficulty(card.fsrs.difficulty || 5, rating, w);
    next.fsrs.stability = fsrsShortTermStability(card.fsrs.stability || 0.1, rating, w);

    if (rating === 1) {
      nextStepIndex = 0;
      learningDelayMs = relearnSteps[0] * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else if (rating === 2) {
      nextStepIndex = stepIndex;
      learningDelayMs = relearnSteps[clamp(stepIndex, 0, relearnSteps.length - 1)] * 1.5 * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else if (rating === 3 && stepIndex + 1 < relearnSteps.length) {
      nextStepIndex = stepIndex + 1;
      learningDelayMs = relearnSteps[nextStepIndex] * 60_000;
      nextDue = nowMs + learningDelayMs;
    } else {
      const baseInterval = isFsrs
        ? fsrsNextInterval(next.fsrs.stability || 1, preset.desiredRetention, maxDays)
        : Math.max(minDays, card.interval);
      const raw =
        rating === 4
          ? Math.max(minDays + 1, Math.round(baseInterval * preset.easyBonus))
          : Math.max(minDays, Math.round(baseInterval));
      const { ivl, dueDay } = finalizeReviewDay(raw);
      nextState = "review";
      nextQueue = "review";
      nextInterval = ivl;
      nextDue = dueDay;
      nextStepIndex = 0;
    }
  } else {
    const elapsedFromLast = card.fsrs.lastReview
      ? Math.max(0, (nowMs - card.fsrs.lastReview) / MS_PER_DAY)
      : Math.max(1, card.interval);
    elapsedDays = elapsedFromLast;
    const s0 = Math.max(0.1, card.fsrs.stability || card.interval || 1);
    const d0 = clamp(card.fsrs.difficulty || 5, 1, 10);
    const r = fsrsRetrievability(elapsedDays, s0);
    const newD = fsrsNextDifficulty(d0, rating, w);
    const newS =
      rating === 1
        ? fsrsNextForgetStability(d0, s0, r, w)
        : fsrsNextRecallStability(d0, s0, r, rating, w);
    next.fsrs.difficulty = newD;
    next.fsrs.stability = newS;

    if (rating === 1) {
      nextLapses = card.lapses + 1;
      becameLeech = nextLapses >= preset.leechThreshold;
      nextEase = Math.max(1.3, nextEase - 0.2);
      nextInterval = Math.max(minDays, Math.round(card.interval * preset.lapseNewInterval));
      nextState = "relearning";
      learningDelayMs = relearnSteps[0] * 60_000;
      nextDue = nowMs + learningDelayMs;
      nextQueue = becameLeech && preset.leechAction === "suspend" ? "suspended" : "learning";
      nextStepIndex = 0;
    } else {
      let rawDays: number;
      if (isFsrs) {
        rawDays = fsrsNextInterval(newS, preset.desiredRetention, maxDays);
      } else {
        const baseIvl = Math.max(1, card.interval);
        if (rating === 2) {
          rawDays = baseIvl * preset.hardMultiplier * modifier;
          nextEase = nextEase - 0.15;
        } else if (rating === 3) {
          rawDays = baseIvl * nextEase * modifier;
        } else {
          rawDays = baseIvl * nextEase * preset.easyBonus * modifier;
          nextEase = nextEase + 0.15;
        }
        nextEase = Math.max(1.3, nextEase);
      }
      const { ivl, dueDay } = finalizeReviewDay(rawDays);
      nextState = "review";
      nextQueue = "review";
      nextInterval = ivl;
      nextDue = dueDay;
      nextStepIndex = 0;
    }
  }

  next.reps = card.reps + 1;
  next.mod = nowMs;
  next.state = nextState;
  next.queue = nextQueue;
  next.due = nextDue;
  next.interval = nextInterval;
  next.ease = nextEase;
  next.lapses = nextLapses;
  next.stepIndex = nextStepIndex;
  next.fsrs.lastReview = nowMs;
  next.fsrs.elapsedDays = elapsedDays;
  next.fsrs.scheduledDays = nextInterval;
  next.fsrs.reps = card.fsrs.reps + 1;
  next.fsrs.lapses = nextLapses;

  return {
    card: next,
    preview: {
      rating,
      label: formatInterval(nextInterval, learningDelayMs),
      nextState,
      nextIntervalDays: nextInterval,
      nextDue,
    },
    becameLeech,
  };
}

export function previewCardIntervals(
  card: Card,
  preset: DeckOptionsPreset,
  nowMs: number
): Record<Rating, IntervalPreview> {
  const ratings: Rating[] = [1, 2, 3, 4];
  return Object.fromEntries(
    ratings.map((r) => [r, scheduleCard(card, r, preset, nowMs, { previewOnly: true }).preview])
  ) as Record<Rating, IntervalPreview>;
}

// ---------------------------------------------------------------------------
// 5. Study queue builder & sibling burying
// (Worker: openrouter/particle-ai/particle-1:free — oc_03d_queue.md
//  Manager audit fixed QueueCounts field names + missing preset fallback.)
// ---------------------------------------------------------------------------

export function buildStudyQueue(
  cards: Card[],
  deck: Deck,
  preset: DeckOptionsPreset,
  nowMs: number,
  allDecks?: Deck[]
): { learning: Card[]; review: Card[]; newCards: Card[]; nextCard: Card | null; counts: QueueCounts } {
  const deckIds = new Set<string>([deck.id]);
  if (allDecks) {
    for (const d of allDecks) {
      if (d.name.startsWith(deck.name + "::")) deckIds.add(d.id);
    }
  }

  const todayKey = getStudyDayKey(nowMs, preset.rolloverHour);
  const todayIdx = getStudyDayIndex(nowMs, preset.rolloverHour);
  const newDone = deck.lastStudyDayKey === todayKey ? deck.newToday : 0;
  const revDone = deck.lastStudyDayKey === todayKey ? deck.reviewsToday : 0;
  const newLeft = Math.max(0, preset.newPerDay - newDone);
  const revLeft = Math.max(0, preset.reviewsPerDay - revDone);
  const learnAheadCutoff = nowMs + preset.learnAheadMin * 60_000;

  const active = cards.filter(
    (c) =>
      deckIds.has(c.deckId) &&
      c.queue !== "suspended" &&
      c.queue !== "buried_sibling" &&
      c.queue !== "buried_user"
  );

  const pickNextCard = (
    learningNow: Card[],
    review: Card[],
    newCards: Card[],
    learningAhead: Card[]
  ): Card | null => {
    if (learningNow.length) return learningNow[0];
    if (review.length) return review[0];
    if (newCards.length) return newCards[0];
    if (learningAhead.length) return learningAhead[0];
    return null;
  };

  if (deck.isFiltered) {
    const hashId = (id: string): number => {
      let h = 2166136261;
      for (let i = 0; i < id.length; i++) {
        h ^= id.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };

    const sorted = [...active].sort((a, b) => {
      switch (deck.filterOrder) {
        case "random":
          return hashId(a.id) - hashId(b.id);
        case "lapses":
          return (b.lapses ?? 0) - (a.lapses ?? 0);
        case "oldest":
          return (a.createdAt ?? 0) - (b.createdAt ?? 0);
        case "newest":
          return (b.createdAt ?? 0) - (a.createdAt ?? 0);
        case "interval_asc":
          return (a.interval ?? 0) - (b.interval ?? 0);
        case "due":
        default:
          return a.due - b.due;
      }
    });

    const sliced = sorted.slice(0, deck.filterLimit ?? 50);
    const learning = sliced.filter((c) => c.state === "learning" || c.state === "relearning");
    const review = sliced.filter((c) => c.state === "review");
    const newCards = sliced.filter((c) => c.state === "new");
    const learningNow = learning.filter((c) => c.due <= nowMs);
    const learningAhead = learning.filter((c) => c.due > nowMs);

    return {
      learning,
      review,
      newCards,
      nextCard: pickNextCard(learningNow, review, newCards, learningAhead),
      counts: {
        newCount: newCards.length,
        learningCount: learning.length,
        reviewCount: review.length,
        totalDue: sliced.length,
      },
    };
  }

  const learning = active
    .filter((c) => (c.state === "learning" || c.state === "relearning") && c.due <= learnAheadCutoff)
    .sort((a, b) => a.due - b.due);
  const review = active
    .filter((c) => c.state === "review" && c.due <= todayIdx)
    .sort((a, b) => a.due - b.due)
    .slice(0, revLeft);
  const newCards = active
    .filter((c) => c.state === "new")
    .sort((a, b) => a.due - b.due)
    .slice(0, newLeft);

  const learningNow = learning.filter((c) => c.due <= nowMs);
  const learningAhead = learning.filter((c) => c.due > nowMs);

  return {
    learning,
    review,
    newCards,
    nextCard: pickNextCard(learningNow, review, newCards, learningAhead),
    counts: {
      newCount: newCards.length,
      learningCount: learning.length,
      reviewCount: review.length,
      totalDue: newCards.length + learning.length + review.length,
    },
  };
}

export function burySiblingsForCard(
  cards: Card[],
  reviewedCard: Card,
  preset: DeckOptionsPreset
): Card[] {
  return cards.map((c) => {
    const isSibling =
      c.id !== reviewedCard.id &&
      c.noteId === reviewedCard.noteId &&
      (c.queue === "new" || c.queue === "learning" || c.queue === "review");
    if (!isSibling) return c;
    const shouldBury =
      (c.state === "new" && preset.buryNewSiblings) ||
      (c.state === "review" && preset.buryReviewSiblings);
    return shouldBury ? { ...c, queue: "buried_sibling" } : c;
  });
}

export function unburyAllAutoSiblings(cards: Card[]): Card[] {
  return cards.map((c) => {
    if (c.queue !== "buried_sibling") return c;
    const queue: Card["queue"] =
      c.state === "new" ? "new" : c.state === "review" ? "review" : "learning";
    return { ...c, queue };
  });
}

export function computeDeckTreeCounts(
  cards: Card[],
  decks: Deck[],
  presets: Record<string, DeckOptionsPreset>,
  nowMs: number
): Record<string, QueueCounts> {
  const result: Record<string, QueueCounts> = {};
  const fallback = Object.values(presets)[0];
  for (const deck of decks) {
    const preset = presets[deck.presetId] ?? fallback;
    if (!preset) continue;
    result[deck.id] = buildStudyQueue(cards, deck, preset, nowMs, decks).counts;
  }
  return result;
}
