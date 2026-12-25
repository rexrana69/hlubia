import type {
  Card,
  CollectionBackup,
  Deck,
  DeckOptionsPreset,
  HluuDairySettings,
  MediaItem,
  Note,
  NoteType,
  ReviewLog,
} from "./types";
import { DEFAULT_FSRS5_WEIGHTS } from "./types";
import { getStudyDayKey } from "./schedulers";

// Local-first IndexedDB storage + localStorage fallback + default presets,
// 6 built-in Anki note types, starter nested deck, backups & sync deltas.
// Worker: openrouter/z-ai/glm-5.3:free (oc_06_storage.md)
// Manager audit: aligned all default objects strictly to types.ts, added
// occlusion rects to starter SVG card, and cleared store on backup replace.

const DB_NAME = "hluu-dairy-db-v1";
const DB_VERSION = 1;
const FALLBACK_KEY = "hluu_dairy_fallback_v1";
const STORES = ["decks", "presets", "noteTypes", "notes", "cards", "revlog", "media", "meta"] as const;
type EntityStore = "decks" | "presets" | "noteTypes" | "notes" | "cards" | "revlog" | "media";

export interface HluuCollectionState {
  decks: Deck[];
  presets: DeckOptionsPreset[];
  noteTypes: NoteType[];
  notes: Note[];
  cards: Card[];
  revlog: ReviewLog[];
  media: MediaItem[];
  settings: HluuDairySettings;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openDB(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === "undefined") return Promise.resolve(null);
  if (!dbPromise) {
    dbPromise = new Promise<IDBDatabase | null>((resolve) => {
      try {
        const req = indexedDB.open(DB_NAME, DB_VERSION);
        req.onupgradeneeded = () => {
          const db = req.result;
          for (const s of STORES) {
            if (!db.objectStoreNames.contains(s)) {
              db.createObjectStore(s, { keyPath: "id" });
            }
          }
        };
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => resolve(null);
        req.onblocked = () => resolve(null);
      } catch {
        resolve(null);
      }
    });
  }
  return dbPromise;
}

function fallbackRead(): Record<string, unknown> {
  if (typeof localStorage === "undefined") return {};
  try {
    const raw = localStorage.getItem(FALLBACK_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === "object" ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

function fallbackWrite(data: Record<string, unknown>): void {
  if (typeof localStorage === "undefined") return;
  try {
    localStorage.setItem(FALLBACK_KEY, JSON.stringify(data));
  } catch {
    /* local persistence is best-effort */
  }
}

function upsertById<T extends { id: string }>(arr: T[] | undefined, items: T[]): T[] {
  const map = new Map((arr ?? []).map((x) => [x.id, x] as const));
  for (const it of items) map.set(it.id, it);
  return [...map.values()];
}

function removeById<T extends { id: string }>(arr: T[] | undefined, id: string): T[] {
  return (arr ?? []).filter((x) => x.id !== id);
}

function fallbackRows(store: EntityStore): { id: string }[] {
  const rows = fallbackRead()[store];
  return Array.isArray(rows) ? (rows as { id: string }[]) : [];
}

async function putMany(store: EntityStore, items: { id: string }[]): Promise<void> {
  const db = await openDB();
  if (!db) {
    const fb = fallbackRead();
    fb[store] = upsertById(fallbackRows(store), items);
    fallbackWrite(fb);
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    const os = t.objectStore(store);
    for (const it of items) os.put(it);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

async function getAll<T extends { id: string }>(store: EntityStore): Promise<T[]> {
  const db = await openDB();
  if (!db) return fallbackRows(store) as T[];
  return new Promise<T[]>((resolve, reject) => {
    const req = db.transaction(store, "readonly").objectStore(store).getAll();
    req.onsuccess = () => resolve(Array.isArray(req.result) ? (req.result as T[]) : []);
    req.onerror = () => reject(req.error);
  });
}

export function createDefaultSettings(): HluuDairySettings {
  return {
    activePresetId: "fsrs_default",
    dailyGoalReviews: 40,
    showTimer: true,
    showRemaining: true,
    showNextIntervals: true,
    enableShortcuts: true,
    swipeMode: true,
    ttsRate: 1.0,
    ttsLang: "en-US",
    theme: "candlelight",
    syncEnabled: false,
    lastSyncAt: null,
    rolloverHour: 4,
  };
}

export function createDefaultPresets(nowMs = Date.now()): DeckOptionsPreset[] {
  return [
    {
      id: "fsrs_default",
      name: "FSRS-5 Default",
      scheduler: "fsrs5",
      newPerDay: 20,
      reviewsPerDay: 200,
      learningStepsMin: [1, 10],
      relearningStepsMin: [10],
      graduatingIntervalDays: 1,
      easyIntervalDays: 4,
      startingEase: 2.5,
      easyBonus: 1.3,
      hardMultiplier: 1.2,
      intervalModifier: 1.0,
      lapseNewInterval: 0.2,
      minIntervalDays: 1,
      maxIntervalDays: 36500,
      leechThreshold: 8,
      leechAction: "tag",
      buryNewSiblings: true,
      buryReviewSiblings: true,
      learnAheadMin: 20,
      rolloverHour: 4,
      fuzzEnabled: true,
      loadBalance: true,
      desiredRetention: 0.9,
      fsrsWeights: [...DEFAULT_FSRS5_WEIGHTS],
      easyDays: [],
      speedFocusAlertSec: 15,
      speedFocusFlipSec: 0,
      speedFocusAutoRate: false,
      autoPlayAudio: false,
      mod: nowMs,
    },
    {
      id: "sm2_classic",
      name: "SM-2 V3 Classic",
      scheduler: "sm2",
      newPerDay: 20,
      reviewsPerDay: 200,
      learningStepsMin: [1, 10],
      relearningStepsMin: [10],
      graduatingIntervalDays: 1,
      easyIntervalDays: 4,
      startingEase: 2.5,
      easyBonus: 1.3,
      hardMultiplier: 1.2,
      intervalModifier: 1.0,
      lapseNewInterval: 0.0,
      minIntervalDays: 1,
      maxIntervalDays: 36500,
      leechThreshold: 8,
      leechAction: "tag",
      buryNewSiblings: true,
      buryReviewSiblings: true,
      learnAheadMin: 20,
      rolloverHour: 4,
      fuzzEnabled: true,
      loadBalance: false,
      desiredRetention: 0.9,
      fsrsWeights: [...DEFAULT_FSRS5_WEIGHTS],
      easyDays: [],
      speedFocusAlertSec: 0,
      speedFocusFlipSec: 0,
      speedFocusAutoRate: false,
      autoPlayAudio: false,
      mod: nowMs,
    },
  ];
}

export function createDefaultNoteTypes(nowMs = Date.now()): NoteType[] {
  const baseCss =
    ".card { font-family: var(--font-geist-sans), sans-serif; color: #F6EFE6; line-height: 1.55; }";
  return [
    {
      id: "nt_basic",
      name: "Basic",
      kind: "basic",
      fields: [
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
      ],
      templates: [{ id: "tpl_b_1", name: "Card 1", qfmt: "{{Front}}", afmt: "{{FrontSide}}<hr/>{{Back}}" }],
      css: baseCss,
      mod: nowMs,
    },
    {
      id: "nt_reversed",
      name: "Basic (and reversed card)",
      kind: "basic_reversed",
      fields: [
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
      ],
      templates: [
        { id: "tpl_r_1", name: "Forward", qfmt: "{{Front}}", afmt: "{{FrontSide}}<hr/>{{Back}}" },
        { id: "tpl_r_2", name: "Reverse", qfmt: "{{Back}}", afmt: "{{FrontSide}}<hr/>{{Front}}" },
      ],
      css: baseCss,
      mod: nowMs,
    },
    {
      id: "nt_optional_reversed",
      name: "Basic (optional reversed card)",
      kind: "basic_optional_reversed",
      fields: [
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
        { name: "Add Reverse", ord: 2 },
      ],
      templates: [
        { id: "tpl_or_1", name: "Forward", qfmt: "{{Front}}", afmt: "{{FrontSide}}<hr/>{{Back}}" },
        {
          id: "tpl_or_2",
          name: "Reverse",
          qfmt: "{{#Add Reverse}}{{Back}}{{/Add Reverse}}",
          afmt: "{{FrontSide}}<hr/>{{Front}}",
        },
      ],
      css: baseCss,
      mod: nowMs,
    },
    {
      id: "nt_type",
      name: "Basic (type in the answer)",
      kind: "type_answer",
      fields: [
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
      ],
      templates: [
        {
          id: "tpl_t_1",
          name: "Type Answer",
          qfmt: "{{Front}}<br/>{{type:Back}}",
          afmt: "{{Front}}<hr/>{{type:Back}}",
        },
      ],
      css: baseCss,
      mod: nowMs,
    },
    {
      id: "nt_cloze",
      name: "Cloze",
      kind: "cloze",
      fields: [
        { name: "Text", ord: 0 },
        { name: "Extra", ord: 1 },
      ],
      templates: [
        {
          id: "tpl_c_1",
          name: "Cloze",
          qfmt: "{{cloze:Text}}",
          afmt: "{{cloze:Text}}<br/><br/>{{Extra}}",
          isCloze: true,
        },
      ],
      css: baseCss,
      mod: nowMs,
    },
    {
      id: "nt_occlusion",
      name: "Image Occlusion",
      kind: "image_occlusion",
      fields: [
        { name: "Header", ord: 0 },
        { name: "Extra", ord: 1 },
      ],
      templates: [{ id: "tpl_o_1", name: "Occlusion", qfmt: "{{Header}}", afmt: "{{Header}}<hr/>{{Extra}}" }],
      css: baseCss,
      mod: nowMs,
    },
  ];
}

function mkCard(
  id: string,
  noteId: string,
  deckId: string,
  templateId: string,
  ord: number,
  duePos: number,
  now: number
): Card {
  return {
    id,
    noteId,
    deckId,
    templateId,
    ord,
    state: "new",
    queue: "new",
    due: duePos,
    interval: 0,
    ease: 2.5,
    stepIndex: 0,
    reps: 0,
    lapses: 0,
    flag: 0,
    marked: false,
    fsrs: {
      stability: 0,
      difficulty: 0,
      elapsedDays: 0,
      scheduledDays: 0,
      reps: 0,
      lapses: 0,
      lastReview: null,
    },
    createdAt: now,
    mod: now,
    usn: 0,
  };
}

export function createStarterCollection(nowMs = Date.now()): HluuCollectionState {
  const now = nowMs;
  const dayKey = getStudyDayKey(now, 4);
  const OCCLUSION_SVG =
    "<svg xmlns='http://www.w3.org/2000/svg' width='360' height='180'>" +
    "<rect width='360' height='180' fill='#0A0714'/>" +
    "<rect x='14' y='14' width='332' height='152' rx='16' fill='#171233' stroke='#3A2148' stroke-width='2'/>" +
    "<ellipse cx='105' cy='92' rx='66' ry='40' fill='#281B45' stroke='#E7A0B6' stroke-width='2'/>" +
    "<text x='105' y='97' text-anchor='middle' font-family='sans-serif' font-size='14' fill='#F6EFE6'>Hippocampus</text>" +
    "<ellipse cx='255' cy='92' rx='62' ry='38' fill='#281B45' stroke='#F3D7A1' stroke-width='2'/>" +
    "<text x='255' y='97' text-anchor='middle' font-family='sans-serif' font-size='14' fill='#F6EFE6'>Amygdala</text>" +
    "<text x='180' y='38' text-anchor='middle' font-family='sans-serif' font-size='11' fill='#F3D7A1'>Limbic Memory Map</text>" +
    "</svg>";
  const occlusionDataUrl = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(OCCLUSION_SVG);

  const decks: Deck[] = [
    {
      id: "deck_hluu_root",
      name: "Hluu Dairy",
      presetId: "fsrs_default",
      description: "Your private spaced-repetition memory sanctuary.",
      newToday: 0,
      reviewsToday: 0,
      lastStudyDayKey: dayKey,
      createdAt: now,
      mod: now,
    },
    {
      id: "deck_quickstart",
      name: "Hluu Dairy::Quick Start",
      presetId: "fsrs_default",
      description: "Basic, reversed, and type-answer cards.",
      newToday: 0,
      reviewsToday: 0,
      lastStudyDayKey: dayKey,
      createdAt: now,
      mod: now,
    },
    {
      id: "deck_science",
      name: "Hluu Dairy::FSRS Science",
      presetId: "fsrs_default",
      description: "Cloze, nested cloze, and image occlusion demos.",
      newToday: 0,
      reviewsToday: 0,
      lastStudyDayKey: dayKey,
      createdAt: now,
      mod: now,
    },
  ];

  const notes: Note[] = [
    {
      id: "n_welcome_basic",
      noteTypeId: "nt_basic",
      fields: {
        Front: "What is spaced repetition?",
        Back: "Reviewing material at expanding intervals so active recall lands right before forgetting.",
      },
      tags: ["welcome", "basics"],
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_basic_1",
    },
    {
      id: "n_welcome_reversed",
      noteTypeId: "nt_reversed",
      fields: {
        Front: "FSRS-5",
        Back: "Free Spaced Repetition Scheduler v5 (19 weights, DSR memory model).",
      },
      tags: ["welcome", "fsrs"],
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_rev_1",
    },
    {
      id: "n_welcome_type",
      noteTypeId: "nt_type",
      fields: {
        Front: "Type the process that moves memories from hippocampus to cortex during sleep.",
        Back: "consolidation",
      },
      tags: ["welcome", "neuro"],
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_type_1",
    },
    {
      id: "n_welcome_cloze",
      noteTypeId: "nt_cloze",
      fields: {
        Text: "The {{c1::hippocampus}} tags new {{c2::episodic memories::kind of memory}} for replay during deep sleep.",
        Extra: "Tip: Picture a seahorse pinning polaroids onto your bedroom ceiling (Method of Loci).",
      },
      tags: ["welcome", "cloze"],
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_cloze_1",
    },
    {
      id: "n_welcome_nested",
      noteTypeId: "nt_cloze",
      fields: {
        Text: "{{c1::A 10-second {{c2::micro-pause}} triggers replay up to 20x faster}} during study.",
        Extra: "Nested cloze: c1 tests the full rule, c2 tests the key term inside it.",
      },
      tags: ["welcome", "nested"],
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_nested_1",
    },
    {
      id: "n_welcome_occlusion",
      noteTypeId: "nt_occlusion",
      fields: {
        Header: "Limbic Memory Map — identify the masked brain structure",
        Extra: "Left: Hippocampus (episodic indexing). Right: Amygdala (emotional memory glue).",
      },
      tags: ["welcome", "occlusion"],
      occlusion: {
        imageMediaId: "media_limbic_svg",
        imageDataUrl: occlusionDataUrl,
        mode: "hide_all_guess_one",
        rects: [
          { id: "occ_r1", x: 0.11, y: 0.30, w: 0.36, h: 0.42, label: "Hippocampus" },
          { id: "occ_r2", x: 0.54, y: 0.30, w: 0.35, h: 0.42, label: "Amygdala" },
        ],
      },
      createdAt: now,
      mod: now,
      usn: 0,
      guid: "hd_guid_occ_1",
    },
  ];

  const media: MediaItem[] = [
    {
      id: "media_limbic_svg",
      filename: "limbic-map.svg",
      mime: "image/svg+xml",
      dataUrl: occlusionDataUrl,
      sizeBytes: occlusionDataUrl.length,
      createdAt: now,
    },
  ];

  const cards: Card[] = [
    mkCard("c_welcome_basic_1", "n_welcome_basic", "deck_quickstart", "tpl_b_1", 0, 1, now),
    mkCard("c_welcome_rev_f", "n_welcome_reversed", "deck_quickstart", "tpl_r_1", 0, 2, now),
    mkCard("c_welcome_rev_r", "n_welcome_reversed", "deck_quickstart", "tpl_r_2", 1, 3, now),
    mkCard("c_welcome_type_1", "n_welcome_type", "deck_quickstart", "tpl_t_1", 0, 4, now),
    mkCard("c_welcome_cloze_1", "n_welcome_cloze", "deck_science", "tpl_c_1", 1, 5, now),
    mkCard("c_welcome_cloze_2", "n_welcome_cloze", "deck_science", "tpl_c_1", 2, 6, now),
    mkCard("c_welcome_nested_1", "n_welcome_nested", "deck_science", "tpl_c_1", 1, 7, now),
    mkCard("c_welcome_nested_2", "n_welcome_nested", "deck_science", "tpl_c_1", 2, 8, now),
    mkCard("c_welcome_occ_1", "n_welcome_occlusion", "deck_science", "tpl_o_1", 0, 9, now),
    mkCard("c_welcome_occ_2", "n_welcome_occlusion", "deck_science", "tpl_o_1", 1, 10, now),
  ];

  return {
    decks,
    presets: createDefaultPresets(now),
    noteTypes: createDefaultNoteTypes(now),
    notes,
    cards,
    revlog: [],
    media,
    settings: createDefaultSettings(),
  };
}

async function persistState(state: HluuCollectionState): Promise<void> {
  const entries: [EntityStore, { id: string }[]][] = [
    ["decks", state.decks],
    ["presets", state.presets],
    ["noteTypes", state.noteTypes],
    ["notes", state.notes],
    ["cards", state.cards],
    ["revlog", state.revlog],
    ["media", state.media],
  ];
  await Promise.all(entries.map(([store, items]) => putMany(store, items)));
  await saveSettings(state.settings);
}

async function loadSettingsRaw(): Promise<HluuDairySettings | null> {
  const db = await openDB();
  if (!db) return (fallbackRead()["settings"] as HluuDairySettings | undefined) ?? null;
  return new Promise((resolve, reject) => {
    const req = db.transaction("meta", "readonly").objectStore("meta").get("settings");
    req.onsuccess = () =>
      resolve(((req.result as { data?: HluuDairySettings } | undefined)?.data) ?? null);
    req.onerror = () => reject(req.error);
  });
}

export async function loadCollection(): Promise<HluuCollectionState> {
  const [decks, presets, noteTypes, notes, cards, revlog, media] = await Promise.all([
    getAll<Deck>("decks"),
    getAll<DeckOptionsPreset>("presets"),
    getAll<NoteType>("noteTypes"),
    getAll<Note>("notes"),
    getAll<Card>("cards"),
    getAll<ReviewLog>("revlog"),
    getAll<MediaItem>("media"),
  ]);
  if (decks.length === 0) {
    const seeded = createStarterCollection(Date.now());
    await persistState(seeded);
    return seeded;
  }
  const settings = (await loadSettingsRaw()) ?? createDefaultSettings();
  return {
    decks,
    presets: presets.length ? presets : createDefaultPresets(),
    noteTypes: noteTypes.length ? noteTypes : createDefaultNoteTypes(),
    notes,
    cards,
    revlog,
    media,
    settings,
  };
}

export async function saveEntity<T extends { id: string }>(store: EntityStore, item: T): Promise<void> {
  await putMany(store, [item]);
}

export async function saveEntities<T extends { id: string }>(store: EntityStore, items: T[]): Promise<void> {
  if (items.length === 0) return;
  await putMany(store, items);
}

export async function deleteEntity(store: EntityStore, id: string): Promise<void> {
  const db = await openDB();
  if (!db) {
    const fb = fallbackRead();
    fb[store] = removeById(fallbackRows(store), id);
    fallbackWrite(fb);
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction(store, "readwrite");
    t.objectStore(store).delete(id);
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export async function saveSettings(settings: HluuDairySettings): Promise<void> {
  const db = await openDB();
  if (!db) {
    const fb = fallbackRead();
    fb["settings"] = settings;
    fallbackWrite(fb);
    return;
  }
  await new Promise<void>((resolve, reject) => {
    const t = db.transaction("meta", "readwrite");
    t.objectStore("meta").put({ id: "settings", data: settings });
    t.oncomplete = () => resolve();
    t.onerror = () => reject(t.error);
    t.onabort = () => reject(t.error);
  });
}

export function exportBackup(state: HluuCollectionState): CollectionBackup {
  return {
    version: 1,
    app: "hluu-dairy",
    exportedAt: Date.now(),
    decks: [...state.decks],
    presets: [...state.presets],
    noteTypes: [...state.noteTypes],
    notes: [...state.notes],
    cards: [...state.cards],
    revlog: [...state.revlog],
    media: [...state.media],
    settings: state.settings,
  };
}

export async function importBackup(
  backup: CollectionBackup,
  mode: "merge" | "replace"
): Promise<HluuCollectionState> {
  if (!backup || backup.version !== 1) {
    throw new Error("Invalid backup: unsupported version.");
  }
  const safe = <T,>(x: unknown): T[] => (Array.isArray(x) ? (x as T[]) : []);
  const incoming: HluuCollectionState = {
    decks: safe<Deck>(backup.decks),
    presets: safe<DeckOptionsPreset>(backup.presets),
    noteTypes: safe<NoteType>(backup.noteTypes),
    notes: safe<Note>(backup.notes),
    cards: safe<Card>(backup.cards),
    revlog: safe<ReviewLog>(backup.revlog),
    media: safe<MediaItem>(backup.media),
    settings: backup.settings ?? createDefaultSettings(),
  };
  if (mode === "replace") {
    await clearAllHluuData();
    await persistState(incoming);
    return incoming;
  }
  const local = await loadCollection();
  const next = mergeRemoteDelta(local, incoming);
  await persistState(next);
  return next;
}

export async function clearAllHluuData(): Promise<void> {
  const db = await openDB();
  if (db) {
    await new Promise<void>((resolve, reject) => {
      const t = db.transaction([...STORES], "readwrite");
      for (const s of STORES) t.objectStore(s).clear();
      t.oncomplete = () => resolve();
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }
  if (typeof localStorage !== "undefined") localStorage.removeItem(FALLBACK_KEY);
}

type Modded = { id: string; mod?: number };
const ENTITY_KEYS = ["decks", "presets", "noteTypes", "notes", "cards", "revlog", "media"] as const;
const modOf = (x: { mod?: number }): number => (typeof x.mod === "number" ? x.mod : 0);

export function computeSyncDelta(
  state: HluuCollectionState,
  sinceMod: number
): Partial<HluuCollectionState> {
  const delta: Partial<HluuCollectionState> = {};
  for (const key of ENTITY_KEYS) {
    const rows = (state[key] as unknown as Modded[]).filter((r) => modOf(r) > sinceMod);
    if (rows.length > 0) (delta as Record<string, unknown>)[key] = rows;
  }
  return delta;
}

export function mergeRemoteDelta(
  local: HluuCollectionState,
  remote: Partial<HluuCollectionState>
): HluuCollectionState {
  const merged: HluuCollectionState = { ...local };
  for (const key of ENTITY_KEYS) {
    const rem = remote[key] as unknown as Modded[] | undefined;
    if (!rem || rem.length === 0) continue;
    const map = new Map((local[key] as unknown as Modded[]).map((r) => [r.id, r] as const));
    for (const r of rem) {
      const cur = map.get(r.id);
      if (!cur || modOf(r) >= modOf(cur)) map.set(r.id, r);
    }
    (merged as unknown as Record<string, unknown>)[key] = [...map.values()];
  }
  if (remote.settings) merged.settings = remote.settings;
  return merged;
}
