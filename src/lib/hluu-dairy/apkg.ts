import JSZip from "jszip";
import initSqlJs from "sql.js";
import { DEFAULT_FSRS5_WEIGHTS } from "./types";
import type {
  Card,
  CardQueue,
  CardState,
  CardTemplate,
  Deck,
  FieldDef,
  MediaItem,
  Note,
  NoteKind,
  NoteType,
} from "./types";
import { getStudyDayIndex, getStudyDayKey } from "./schedulers";

export interface ApkgImportResult {
  decks: Deck[];
  noteTypes: NoteType[];
  notes: Note[];
  cards: Card[];
  media: MediaItem[];
  warnings: string[];
  summary: {
    deckCount: number;
    noteCount: number;
    cardCount: number;
    mediaCount: number;
  };
}

export interface ApkgImportOptions {
  defaultPresetId?: string;
  maxMediaItems?: number;
  maxMediaBytes?: number;
  rolloverHour?: number;
}

const MIME_MAP: Readonly<Record<string, string>> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  gif: "image/gif",
  webp: "image/webp",
  svg: "image/svg+xml",
  mp3: "audio/mpeg",
  ogg: "audio/ogg",
  wav: "audio/wav",
};

const FIELD_SEPARATOR = "\u001f";
const MS_PER_DAY = 86_400_000;
const FALLBACK_BASIC_NT_ID = "apkg_fallback_basic";
const FALLBACK_CLOZE_NT_ID = "apkg_fallback_cloze";
const FALLBACK_DECK_ID = "apkg_default";

interface AnkiField {
  name?: string;
  ord?: number;
  rtl?: boolean;
  font?: string;
}

interface AnkiTemplate {
  name?: string;
  qfmt?: string;
  afmt?: string;
  ord?: number;
}

interface AnkiModel {
  id: number | string;
  name?: string;
  type?: number;
  css?: string;
  mod?: number;
  flds?: AnkiField[];
  tmpls?: AnkiTemplate[];
}

interface AnkiDeck {
  id: number | string;
  name?: string;
  desc?: string;
  collapsed?: boolean;
  mod?: number;
}

interface AnkiCardFsrsData {
  s?: number;
  d?: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function guessMime(name: string): string {
  const ext = name.split(".").pop()?.toLowerCase() ?? "";
  return MIME_MAP[ext] ?? "application/octet-stream";
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function parseJson<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== "string" || raw.length === 0) return fallback;
  try {
    const parsed = JSON.parse(raw);
    return (parsed ?? fallback) as T;
  } catch {
    return fallback;
  }
}

function toEpochMs(raw: unknown, fallbackMs: number): number {
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) return fallbackMs;
  return n > 1e12 ? Math.round(n) : Math.round(n * 1000);
}

function inferNoteKind(model: AnkiModel, templates: CardTemplate[], fields: FieldDef[]): NoteKind {
  if (model.type === 1) return "cloze";
  const hasTypeAnswer = templates.some(
    (t) => /\{\{type:/i.test(t.qfmt) || /\{\{type:/i.test(t.afmt)
  );
  if (hasTypeAnswer) return "type_answer";
  if (fields.length === 2 && templates.length === 2) return "basic_reversed";
  if (fields.length === 2 && templates.length === 1) return "basic";
  return "custom";
}

function createFallbackNoteTypes(nowMs: number): NoteType[] {
  return [
    {
      id: FALLBACK_BASIC_NT_ID,
      name: "Basic (Imported)",
      kind: "basic",
      fields: [
        { name: "Front", ord: 0 },
        { name: "Back", ord: 1 },
      ],
      templates: [
        {
          id: "apkg_fallback_basic_tpl_0",
          name: "Card 1",
          qfmt: "{{Front}}",
          afmt: "{{FrontSide}}<hr/>{{Back}}",
          isCloze: false,
        },
      ],
      css: "",
      mod: nowMs,
    },
    {
      id: FALLBACK_CLOZE_NT_ID,
      name: "Cloze (Imported)",
      kind: "cloze",
      fields: [
        { name: "Text", ord: 0 },
        { name: "Extra", ord: 1 },
      ],
      templates: [
        {
          id: "apkg_fallback_cloze_tpl_0",
          name: "Cloze",
          qfmt: "{{cloze:Text}}",
          afmt: "{{cloze:Text}}<br/>{{Extra}}",
          isCloze: true,
        },
      ],
      css: "",
      mod: nowMs,
    },
  ];
}

function mapCardState(ankiType: number): CardState {
  if (ankiType === 2) return "review";
  if (ankiType === 1) return "learning";
  if (ankiType === 3) return "relearning";
  return "new";
}

function mapCardQueue(ankiQueue: number, state: CardState): CardQueue {
  if (ankiQueue === -1) return "suspended";
  if (ankiQueue === -2 || ankiQueue === -3) return "buried_sibling";
  if (state === "new") return "new";
  if (state === "review") return "review";
  return "learning";
}

function mapFlag(rawFlags: number): 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const masked = Number.isFinite(rawFlags) ? Math.floor(rawFlags) & 7 : 0;
  return (masked >= 0 && masked <= 7 ? masked : 0) as 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

function defaultFsrsDifficulty(): number {
  return clamp(
    DEFAULT_FSRS5_WEIGHTS[4] - Math.exp(DEFAULT_FSRS5_WEIGHTS[5] * 2) + 1,
    1,
    10
  );
}

export async function importApkgFile(
  file: File | ArrayBuffer,
  opts?: ApkgImportOptions
): Promise<ApkgImportResult> {
  if (typeof window === "undefined") {
    throw new Error("Anki import is only available in the browser.");
  }

  const nowMs = Date.now();
  const presetId = opts?.defaultPresetId ?? "fsrs_default";
  const maxMediaItems = opts?.maxMediaItems ?? 200;
  const maxMediaBytes = opts?.maxMediaBytes ?? 25 * 1024 * 1024;
  const rolloverHour = opts?.rolloverHour ?? 4;
  const todayDayKey = getStudyDayKey(nowMs, rolloverHour);
  const warnings: string[] = [];

  const buffer = file instanceof ArrayBuffer ? file : await file.arrayBuffer();
  const zip = await JSZip.loadAsync(buffer);

  if (zip.file("collection.anki21b") && !zip.file("collection.anki21")) {
    throw new Error(
      "This .apkg uses the newer compressed Anki format (collection.anki21b) and cannot be read directly in the browser. Please re-export from Anki with 'Support older Anki versions' enabled."
    );
  }

  const dbFile = zip.file("collection.anki21") ?? zip.file("collection.anki2");
  if (!dbFile) {
    throw new Error("No collection database found inside this .apkg file.");
  }

  const SQL = await initSqlJs({ locateFile: () => "/sql-wasm.wasm" });
  const dbBytes = await dbFile.async("uint8array");
  const db = new SQL.Database(dbBytes);

  try {
    const colResult = db.exec("SELECT models, decks, crt FROM col LIMIT 1");
    const colRow = colResult[0];
    if (!colRow || colRow.values.length === 0) {
      throw new Error("This .apkg has an empty or corrupted collection table.");
    }

    const [modelsRaw, decksRaw, crtRaw] = colRow.values[0];
    const crtSec = Number(crtRaw) || Math.floor(nowMs / 1000);
    const crtMs = crtSec * 1000;

    const ankiModels = parseJson<Record<string, AnkiModel>>(modelsRaw, {});
    const ankiDecks = parseJson<Record<string, AnkiDeck>>(decksRaw, {});

    const decks: Deck[] = [];
    const deckIdSet = new Set<string>();
    for (const [key, d] of Object.entries(ankiDecks)) {
      const rawId = d?.id ?? key;
      const deckId = `apkg_${rawId}`;
      if (deckIdSet.has(deckId)) continue;
      deckIdSet.add(deckId);
      decks.push({
        id: deckId,
        name: d?.name?.trim() || "Imported Deck",
        presetId,
        description: d?.desc || undefined,
        collapsed: Boolean(d?.collapsed),
        newToday: 0,
        reviewsToday: 0,
        lastStudyDayKey: todayDayKey,
        createdAt: nowMs,
        mod: toEpochMs(d?.mod, nowMs),
      });
    }

    const ensureFallbackDeck = (): string => {
      if (!deckIdSet.has(FALLBACK_DECK_ID)) {
        deckIdSet.add(FALLBACK_DECK_ID);
        decks.push({
          id: FALLBACK_DECK_ID,
          name: "Imported Deck",
          presetId,
          newToday: 0,
          reviewsToday: 0,
          lastStudyDayKey: todayDayKey,
          createdAt: nowMs,
          mod: nowMs,
        });
      }
      return FALLBACK_DECK_ID;
    };

    if (decks.length === 0) {
      ensureFallbackDeck();
      warnings.push("No decks found in col metadata; created a default imported deck.");
    }

    const noteTypes: NoteType[] = [];
    const noteTypeById = new Map<string, NoteType>();

    for (const [key, m] of Object.entries(ankiModels)) {
      const rawId = m?.id ?? key;
      const ntId = `apkg_${rawId}`;
      if (noteTypeById.has(ntId)) continue;
      const isCloze = m?.type === 1;
      const rawFields = Array.isArray(m?.flds) ? m.flds : [];
      const fields: FieldDef[] =
        rawFields.length > 0
          ? [...rawFields]
              .map((f, idx): FieldDef => ({
                name: f?.name?.trim() || `Field ${idx + 1}`,
                ord: typeof f?.ord === "number" ? f.ord : idx,
                ...(f?.rtl ? { rtl: true } : {}),
                ...(f?.font ? { font: f.font } : {}),
              }))
              .sort((a, b) => a.ord - b.ord)
          : [
              { name: isCloze ? "Text" : "Front", ord: 0 },
              { name: isCloze ? "Extra" : "Back", ord: 1 },
            ];

      const rawTemplates = Array.isArray(m?.tmpls) ? m.tmpls : [];
      const firstField = fields[0]?.name ?? "Field 1";
      const secondField = fields[1]?.name ?? "Field 2";
      const templates: CardTemplate[] =
        rawTemplates.length > 0
          ? rawTemplates.map((t, idx): CardTemplate => {
              const ord = typeof t?.ord === "number" ? t.ord : idx;
              return {
                id: `apkg_tpl_${rawId}_${ord}`,
                name: t?.name?.trim() || `Card ${ord + 1}`,
                qfmt: t?.qfmt || (isCloze ? `{{cloze:${firstField}}}` : `{{${firstField}}}`),
                afmt:
                  t?.afmt ||
                  (isCloze
                    ? `{{cloze:${firstField}}}<br/>{{${secondField}}}`
                    : `{{FrontSide}}<hr/>{{${secondField}}}`),
                isCloze,
              };
            })
          : [
              {
                id: `apkg_tpl_${rawId}_0`,
                name: isCloze ? "Cloze" : "Card 1",
                qfmt: isCloze ? `{{cloze:${firstField}}}` : `{{${firstField}}}`,
                afmt: isCloze
                  ? `{{cloze:${firstField}}}<br/>{{${secondField}}}`
                  : `{{FrontSide}}<hr/>{{${secondField}}}`,
                isCloze,
              },
            ];

      const noteType: NoteType = {
        id: ntId,
        name: m?.name?.trim() || (isCloze ? "Cloze" : "Basic"),
        kind: inferNoteKind(m, templates, fields),
        fields,
        templates,
        css: typeof m?.css === "string" ? m.css : "",
        mod: toEpochMs(m?.mod, nowMs),
      };
      noteTypes.push(noteType);
      noteTypeById.set(ntId, noteType);
    }

    const ensureFallbackNoteTypes = () => {
      if (!noteTypeById.has(FALLBACK_BASIC_NT_ID)) {
        for (const fb of createFallbackNoteTypes(nowMs)) {
          noteTypes.push(fb);
          noteTypeById.set(fb.id, fb);
        }
      }
    };

    if (noteTypes.length === 0) {
      ensureFallbackNoteTypes();
      warnings.push(
        "Collection model metadata was empty; synthesized fallback Basic and Cloze note types."
      );
    }

    const notesTable = db.exec("SELECT id, guid, mid, mod, tags, flds FROM notes");
    const notes: Note[] = [];
    const noteById = new Map<string, Note>();
    const seenNoteIds = new Set<string>();

    if (notesTable.length > 0) {
      for (const row of notesTable[0].values) {
        const [rawId, rawGuid, rawMid, rawMod, rawTags, rawFlds] = row;
        const idNum = Number(rawId);
        const noteId = `apkg_${String(rawId ?? "")}`;
        if (seenNoteIds.has(noteId)) continue;
        seenNoteIds.add(noteId);

        const rawFieldString = String(rawFlds ?? "");
        const parts = rawFieldString.split(FIELD_SEPARATOR);
        const requestedTypeId = `apkg_${String(rawMid ?? "")}`;
        let noteType = noteTypeById.get(requestedTypeId);
        if (!noteType) {
          ensureFallbackNoteTypes();
          const looksCloze = /\{\{c[1-9]\d*::/.test(rawFieldString);
          noteType = noteTypeById.get(looksCloze ? FALLBACK_CLOZE_NT_ID : FALLBACK_BASIC_NT_ID);
        }
        const resolvedTypeId = noteType?.id ?? FALLBACK_BASIC_NT_ID;

        const fields: Record<string, string> = {};
        const expectedCount = noteType?.fields.length ?? parts.length;
        for (let i = 0; i < parts.length; i++) {
          const fieldName = noteType?.fields[i]?.name ?? `Field ${i + 1}`;
          fields[fieldName] = parts[i] ?? "";
        }
        if (noteType && parts.length !== expectedCount) {
          warnings.push(
            `Note ${String(rawId)}: expected ${expectedCount} fields, found ${parts.length}.`
          );
        }

        const modMs = toEpochMs(rawMod, nowMs);
        const createdAt = Number.isFinite(idNum) && idNum > 1e12 ? Math.round(idNum) : modMs;
        const tags = String(rawTags ?? "")
          .split(/\s+/)
          .map((t) => t.trim())
          .filter((t) => t.length > 0 && !t.startsWith("::"));

        const note: Note = {
          id: noteId,
          noteTypeId: resolvedTypeId,
          fields,
          tags,
          createdAt,
          mod: modMs,
          usn: 0,
          guid: String(rawGuid ?? noteId),
        };
        notes.push(note);
        noteById.set(noteId, note);
      }
    }

    // Detect optional Anki columns (`flags`, `data`) safely for older & modern schemas.
    const cardColsResult = db.exec("PRAGMA table_info(cards)");
    const cardCols = new Set<string>(
      cardColsResult[0]?.values.map((r) => String(r[1] ?? "").toLowerCase()) ?? []
    );
    const hasFlagsCol = cardCols.has("flags");
    const hasDataCol = cardCols.has("data");

    const selectCardCols = [
      "id",
      "nid",
      "did",
      "ord",
      "mod",
      "type",
      "queue",
      "due",
      "ivl",
      "factor",
      "reps",
      "lapses",
      "left",
      ...(hasFlagsCol ? ["flags"] : []),
      ...(hasDataCol ? ["data"] : []),
    ];

    const cardsTable = db.exec(`SELECT ${selectCardCols.join(", ")} FROM cards`);
    const cards: Card[] = [];
    const seenCardIds = new Set<string>();
    const baseDifficulty = defaultFsrsDifficulty();

    if (cardsTable.length > 0) {
      for (const row of cardsTable[0].values) {
        const rawId = row[0];
        const rawNid = row[1];
        const rawDid = row[2];
        const rawOrd = row[3];
        const rawMod = row[4];
        const rawType = row[5];
        const rawQueue = row[6];
        const rawDue = row[7];
        const rawIvl = row[8];
        const rawFactor = row[9];
        const rawReps = row[10];
        const rawLapses = row[11];
        const rawLeft = row[12];
        let colCursor = 13;
        const rawFlags = hasFlagsCol ? row[colCursor++] : 0;
        const rawData = hasDataCol ? row[colCursor++] : "";

        const cardId = `apkg_${String(rawId ?? "")}`;
        if (seenCardIds.has(cardId)) continue;
        seenCardIds.add(cardId);

        const idNum = Number(rawId);
        const noteId = `apkg_${String(rawNid ?? "")}`;
        const rawDeckId = `apkg_${String(rawDid ?? "")}`;
        const deckId = deckIdSet.has(rawDeckId) ? rawDeckId : ensureFallbackDeck();
        const note = noteById.get(noteId);
        const noteType = note ? noteTypeById.get(note.noteTypeId) : undefined;
        const isCloze = noteType?.kind === "cloze";

        const ankiOrd = Math.max(0, Math.floor(Number(rawOrd) || 0));
        const template = isCloze
          ? noteType?.templates[0]
          : (noteType?.templates[ankiOrd] ?? noteType?.templates[0]);
        const templateId = template?.id ?? `apkg_tpl_fallback_${ankiOrd}`;
        // Anki stores cloze ordinals 0-indexed; Hluu Dairy stores cloze cN ordinals 1-indexed.
        const ord = isCloze ? ankiOrd + 1 : ankiOrd;

        const ankiType = Math.floor(Number(rawType) || 0);
        const ankiQueue = Math.floor(Number(rawQueue) || 0);
        const rawDueNum = Number(rawDue) || 0;
        const rawIvlNum = Number(rawIvl) || 0;
        const factorNum = Number(rawFactor) || 2500;
        const reps = Math.max(0, Math.floor(Number(rawReps) || 0));
        const lapses = Math.max(0, Math.floor(Number(rawLapses) || 0));
        const leftToday = Math.max(0, Math.floor(Number(rawLeft) || 0));

        const state = mapCardState(ankiType);
        const queue = mapCardQueue(ankiQueue, state);
        const intervalDays = rawIvlNum > 0 ? Math.round(rawIvlNum) : 0;
        const ease = Math.max(1.3, factorNum / 1000);
        const modMs = toEpochMs(rawMod, nowMs);
        const createdAt = Number.isFinite(idNum) && idNum > 1e12 ? Math.round(idNum) : modMs;

        let due: number;
        if (state === "review") {
          const dueMs = crtMs + rawDueNum * MS_PER_DAY;
          due = getStudyDayIndex(dueMs, rolloverHour);
        } else if (state === "learning" || state === "relearning") {
          if (ankiQueue === 3) {
            due = crtMs + rawDueNum * MS_PER_DAY;
          } else if (rawDueNum > 1e9) {
            due = Math.round(rawDueNum * 1000);
          } else {
            due = nowMs;
          }
        } else {
          due = Math.max(0, Math.floor(rawDueNum));
        }

        const parsedData = parseJson<AnkiCardFsrsData>(rawData, {});
        const hasFsrsS = typeof parsedData.s === "number" && Number.isFinite(parsedData.s) && parsedData.s > 0;
        const hasFsrsD = typeof parsedData.d === "number" && Number.isFinite(parsedData.d) && parsedData.d >= 1;
        const stability = hasFsrsS
          ? Math.max(0.1, parsedData.s as number)
          : state === "review"
            ? Math.max(0.1, intervalDays || 1)
            : 0;
        const difficulty = hasFsrsD
          ? clamp(parsedData.d as number, 1, 10)
          : state === "review"
            ? baseDifficulty
            : 0;

        const marked = note ? note.tags.some((t) => t.toLowerCase() === "marked") : false;

        cards.push({
          id: cardId,
          noteId,
          deckId,
          templateId,
          ord,
          state,
          queue,
          due,
          interval: intervalDays,
          ease,
          stepIndex: 0,
          reps,
          lapses,
          flag: mapFlag(Number(rawFlags) || 0),
          marked,
          fsrs: {
            stability,
            difficulty,
            elapsedDays: 0,
            scheduledDays: intervalDays,
            reps,
            lapses,
            lastReview: state === "review" || state === "relearning" ? modMs : null,
          },
          createdAt,
          mod: modMs,
          usn: 0,
          leftToday,
        });
      }
    }

    const media: MediaItem[] = [];
    const mediaFile = zip.file("media");
    if (mediaFile) {
      const mediaMap = parseJson<Record<string, unknown>>(
        await mediaFile.async("string"),
        {}
      );
      const seenFilenames = new Set<string>();
      const seenMediaIds = new Set<string>();
      let totalBytes = 0;

      for (const [zipKey, rawName] of Object.entries(mediaMap)) {
        if (typeof rawName !== "string" || rawName.trim().length === 0) continue;
        if (media.length >= maxMediaItems) {
          warnings.push(
            `Media limit of ${maxMediaItems} items reached; remaining media skipped.`
          );
          break;
        }
        if (totalBytes >= maxMediaBytes) {
          warnings.push(
            `Media size limit of ${maxMediaBytes} bytes reached; remaining media skipped.`
          );
          break;
        }
        const entry = zip.file(zipKey);
        if (!entry) continue;

        const cleanName = rawName.trim();
        const filename = seenFilenames.has(cleanName)
          ? `${zipKey}_${cleanName}`
          : cleanName;
        seenFilenames.add(filename);

        const baseId = `apkg_media_${zipKey.replace(/[^a-zA-Z0-9_-]/g, "_")}`;
        const mediaId = seenMediaIds.has(baseId)
          ? `${baseId}_${media.length}`
          : baseId;
        seenMediaIds.add(mediaId);

        const bytes = await entry.async("uint8array");
        if (totalBytes + bytes.length > maxMediaBytes) {
          warnings.push(
            `Media "${cleanName}" skipped: would exceed the ${maxMediaBytes}-byte limit.`
          );
          continue;
        }
        totalBytes += bytes.length;
        const mime = guessMime(filename);
        media.push({
          id: mediaId,
          filename,
          mime,
          dataUrl: `data:${mime};base64,${toBase64(bytes)}`,
          sizeBytes: bytes.length,
          createdAt: nowMs,
        });
      }
    }

    const orphanCount = cards.filter((c) => !noteById.has(c.noteId)).length;
    if (orphanCount > 0) {
      warnings.push(
        `${orphanCount} cards reference missing notes and were kept but may not render.`
      );
    }

    return {
      decks,
      noteTypes,
      notes,
      cards,
      media,
      warnings,
      summary: {
        deckCount: decks.length,
        noteCount: notes.length,
        cardCount: cards.length,
        mediaCount: media.length,
      },
    };
  } finally {
    db.close();
  }
}
