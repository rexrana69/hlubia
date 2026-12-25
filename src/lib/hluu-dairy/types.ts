export const DEFAULT_FSRS5_WEIGHTS: readonly number[] = [
  0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046,
  1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315,
  2.9898, 0.51655, 0.6621,
];

export const FLAG_COLORS: Readonly<Record<number, string>> = {
  0: "none",
  1: "#E06C75",
  2: "#E5A46A",
  3: "#7EC699",
  4: "#6CB6FF",
  5: "#E7A0B6",
  6: "#65C7C4",
  7: "#B392F0",
};

export type Rating = 1 | 2 | 3 | 4;

export type CardState = "new" | "learning" | "review" | "relearning";

export type CardQueue =
  | "new"
  | "learning"
  | "review"
  | "suspended"
  | "buried_sibling"
  | "buried_user";

export type SchedulerMode = "fsrs5" | "sm2";

export type LeechAction = "tag" | "suspend";

export type NoteKind =
  | "basic"
  | "basic_reversed"
  | "basic_optional_reversed"
  | "type_answer"
  | "cloze"
  | "image_occlusion"
  | "custom";

export interface FieldDef {
  name: string;
  ord: number;
  rtl?: boolean;
  font?: string;
}

export interface CardTemplate {
  id: string;
  name: string;
  qfmt: string;
  afmt: string;
  isCloze?: boolean;
}

export interface NoteType {
  id: string;
  name: string;
  kind: NoteKind;
  fields: FieldDef[];
  templates: CardTemplate[];
  css: string;
  mod: number;
}

export interface OcclusionRect {
  id: string;
  x: number;
  y: number;
  w: number;
  h: number;
  label?: string;
}

export interface OcclusionData {
  imageMediaId?: string;
  imageDataUrl?: string;
  mode: "hide_all_guess_one" | "hide_one_guess_one";
  rects: OcclusionRect[];
}

export interface Note {
  id: string;
  noteTypeId: string;
  fields: Record<string, string>;
  tags: string[];
  occlusion?: OcclusionData;
  createdAt: number;
  mod: number;
  usn: number;
  guid: string;
}

export interface FSRSState {
  stability: number;
  difficulty: number;
  elapsedDays: number;
  scheduledDays: number;
  reps: number;
  lapses: number;
  lastReview: number | null;
}

/**
 * Due convention:
 * - For `learning` and `relearning` states, `due` is an epoch-ms timestamp
 *   indicating when the card should next appear.
 * - For `new` state, `due` is a position integer used for ordering within
 *   the new-card queue.
 * - For `review` state, `due` is a day-index integer relative to the epoch
 *   (resolved via rollover to an absolute date).
 */
export interface Card {
  id: string;
  noteId: string;
  deckId: string;
  originalDeckId?: string;
  templateId: string;
  ord: number;
  state: CardState;
  queue: CardQueue;
  due: number;
  interval: number;
  ease: number;
  stepIndex: number;
  reps: number;
  lapses: number;
  flag: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
  marked: boolean;
  fsrs: FSRSState;
  createdAt: number;
  mod: number;
  usn: number;
  leftToday?: number;
}

export interface DeckOptionsPreset {
  id: string;
  name: string;
  scheduler: SchedulerMode;
  newPerDay: number;
  reviewsPerDay: number;
  learningStepsMin: number[];
  relearningStepsMin: number[];
  graduatingIntervalDays: number;
  easyIntervalDays: number;
  startingEase: number;
  easyBonus: number;
  hardMultiplier: number;
  intervalModifier: number;
  lapseNewInterval: number;
  minIntervalDays: number;
  maxIntervalDays: number;
  leechThreshold: number;
  leechAction: LeechAction;
  buryNewSiblings: boolean;
  buryReviewSiblings: boolean;
  learnAheadMin: number;
  rolloverHour: number;
  fuzzEnabled: boolean;
  loadBalance: boolean;
  desiredRetention: number;
  fsrsWeights: number[];
  easyDays: number[];
  speedFocusAlertSec: number;
  speedFocusFlipSec: number;
  speedFocusAutoRate: boolean;
  autoPlayAudio: boolean;
  mod: number;
}

export interface Deck {
  id: string;
  name: string;
  presetId: string;
  description?: string;
  collapsed?: boolean;
  isFiltered?: boolean;
  filterQuery?: string;
  filterLimit?: number;
  filterOrder?: "due" | "random" | "lapses" | "oldest" | "newest" | "interval_asc";
  filterReschedule?: boolean;
  newToday: number;
  reviewsToday: number;
  lastStudyDayKey: string;
  createdAt: number;
  mod: number;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  noteId: string;
  deckId: string;
  rating: Rating;
  stateBefore: CardState;
  stateAfter: CardState;
  intervalBefore: number;
  intervalAfter: number;
  easeBefore: number;
  easeAfter: number;
  stabilityBefore?: number;
  stabilityAfter?: number;
  difficultyBefore?: number;
  difficultyAfter?: number;
  durationMs: number;
  reviewedAt: number;
  scheduler: SchedulerMode;
  isCram: boolean;
  usn: number;
}

export interface MediaItem {
  id: string;
  filename: string;
  mime: string;
  dataUrl: string;
  sizeBytes: number;
  createdAt: number;
}

export interface UndoSnapshot {
  id: string;
  label: string;
  cardBefore: Card;
  noteBefore?: Note;
  siblingsBefore?: Card[];
  revlogId?: string;
  createdAt: number;
}

export interface HluuDairySettings {
  activePresetId: string;
  dailyGoalReviews: number;
  showTimer: boolean;
  showRemaining: boolean;
  showNextIntervals: boolean;
  enableShortcuts: boolean;
  swipeMode: boolean;
  ttsRate: number;
  ttsLang: string;
  theme: "candlelight" | "midnight" | "paper";
  syncEnabled: boolean;
  lastSyncAt: number | null;
  rolloverHour: number;
}

export interface CollectionBackup {
  version: 1;
  app: "hluu-dairy";
  exportedAt: number;
  decks: Deck[];
  presets: DeckOptionsPreset[];
  noteTypes: NoteType[];
  notes: Note[];
  cards: Card[];
  revlog: ReviewLog[];
  media: MediaItem[];
  settings: HluuDairySettings;
}

export interface IntervalPreview {
  rating: Rating;
  label: string;
  nextState: CardState;
  nextIntervalDays: number;
  nextDue: number;
}

export interface QueueCounts {
  newCount: number;
  learningCount: number;
  reviewCount: number;
  totalDue: number;
}
