"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Layers,
  Plus,
  Upload,
  SlidersHorizontal,
  Flame,
  ChevronRight,
  ChevronDown,
  Play,
  FolderPlus,
  Filter,
  Pencil,
  Trash2,
  BarChart3,
  Search,
  BookOpen,
  ArrowLeft,
  X,
  Check,
  Sparkles,
} from "lucide-react";
import type {
  Card,
  Deck,
  DeckOptionsPreset,
  HluuDairySettings,
  Note,
  Rating,
  ReviewLog,
  UndoSnapshot,
} from "@/lib/hluu-dairy/types";
import type { HluuCollectionState } from "@/lib/hluu-dairy/storage";
import {
  deleteEntity,
  loadCollection,
  saveEntities,
  saveEntity,
  saveSettings,
} from "@/lib/hluu-dairy/storage";
import {
  buildStudyQueue,
  burySiblingsForCard,
  computeDeckTreeCounts,
  getStudyDayIndex,
  getStudyDayKey,
  scheduleCard,
  unburyAllAutoSiblings,
} from "@/lib/hluu-dairy/schedulers";
import { getClozeOrdinals, matchesSearchQuery } from "@/lib/hluu-dairy/parsers";
import { computeStats } from "@/lib/hluu-dairy/stats";
import DeckOptionsModal from "./DeckOptionsModal";
import StatsDashboard from "./StatsDashboard";
import NoteEditorModal, { type SaveNewNotePayload } from "./NoteEditorModal";
import CardBrowser from "./CardBrowser";
import StudyReviewer from "./StudyReviewer";
import ImportExportPanel, { type ApkgMergePayload } from "./ImportExportPanel";

export interface HluuDairyAppProps {
  onBack?: () => void;
  onToast?: (message: string) => void;
}

type ActiveTab = "decks" | "study" | "browse" | "stats" | "import";

interface DeckTreeNode {
  segment: string;
  fullName: string;
  deck: Deck | null;
  children: DeckTreeNode[];
}

function uid(prefix: string): string {
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`;
}

function buildDeckTree(decks: Deck[]): DeckTreeNode[] {
  const roots: DeckTreeNode[] = [];
  const sorted = [...decks].sort((a, b) => a.name.localeCompare(b.name));

  for (const deck of sorted) {
    const parts = deck.name.split("::").map((s) => s.trim()).filter(Boolean);
    let currentLevel = roots;
    let accum = "";
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      accum = accum ? `${accum}::${seg}` : seg;
      let node = currentLevel.find((n) => n.segment === seg);
      if (!node) {
        node = { segment: seg, fullName: accum, deck: null, children: [] };
        currentLevel.push(node);
      }
      if (i === parts.length - 1) {
        node.deck = deck;
      }
      currentLevel = node.children;
    }
  }
  return roots;
}

export default function HluuDairyApp({ onBack, onToast }: HluuDairyAppProps) {
  const [collection, setCollection] = useState<HluuCollectionState | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<ActiveTab>("decks");
  const [activeDeckId, setActiveDeckId] = useState<string>("");
  const [statsDeckId, setStatsDeckId] = useState<string | "all">("all");

  // Modals
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [optionsDeckId, setOptionsDeckId] = useState<string | null>(null);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingNote, setEditingNote] = useState<Note | null>(null);
  const [editingDeckId, setEditingDeckId] = useState<string | undefined>(undefined);

  // Deck dialogs
  const [createDeckOpen, setCreateDeckOpen] = useState(false);
  const [newDeckName, setNewDeckName] = useState("");
  const [renamingDeck, setRenamingDeck] = useState<Deck | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [filteredModalOpen, setFilteredModalOpen] = useState(false);
  const [filterName, setFilterName] = useState("Custom Study");
  const [filterQuery, setFilterQuery] = useState("is:due");
  const [filterLimit, setFilterLimit] = useState(50);
  const [filterOrder, setFilterOrder] = useState<NonNullable<Deck["filterOrder"]>>("due");
  const [filterReschedule, setFilterReschedule] = useState(true);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<UndoSnapshot[]>([]);
  const [redoStack, setRedoStack] = useState<UndoSnapshot[]>([]);

  // Local toast banner
  const [banner, setBanner] = useState<{ text: string; tone: "info" | "success" | "warn" } | null>(
    null
  );

  const notify = useCallback(
    (message: string, tone: "info" | "success" | "warn" = "info") => {
      setBanner({ text: message, tone });
      onToast?.(message);
    },
    [onToast]
  );

  useEffect(() => {
    if (!banner) return;
    const t = window.setTimeout(() => setBanner(null), 3200);
    return () => window.clearTimeout(t);
  }, [banner]);

  useEffect(() => {
    let mounted = true;
    loadCollection()
      .then((col) => {
        if (!mounted) return;
        const unburied = unburyAllAutoSiblings(col.cards);
        setCollection({ ...col, cards: unburied });
        const firstDeck = col.decks.find((d) => !d.isFiltered) ?? col.decks[0];
        if (firstDeck) setActiveDeckId(firstDeck.id);
        setLoading(false);
      })
      .catch(() => {
        if (mounted) setLoading(false);
      });
    return () => {
      mounted = false;
    };
  }, []);

  const presetMap = useMemo(() => {
    const rec: Record<string, DeckOptionsPreset> = {};
    if (!collection) return rec;
    for (const p of collection.presets) rec[p.id] = p;
    return rec;
  }, [collection]);

  const activeDeck = useMemo(() => {
    if (!collection) return null;
    return (
      collection.decks.find((d) => d.id === activeDeckId) ??
      collection.decks[0] ??
      null
    );
  }, [collection, activeDeckId]);

  const activePreset = useMemo(() => {
    if (!collection) return null;
    const targetPresetId =
      (optionsDeckId
        ? collection.decks.find((d) => d.id === optionsDeckId)?.presetId
        : activeDeck?.presetId) ?? collection.settings.activePresetId;
    return (
      presetMap[targetPresetId] ??
      presetMap[collection.settings.activePresetId] ??
      collection.presets[0] ??
      null
    );
  }, [collection, optionsDeckId, activeDeck, presetMap]);

  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  const deckTreeCounts = useMemo(() => {
    if (!collection) return {};
    return computeDeckTreeCounts(collection.cards, collection.decks, presetMap, nowMs);
  }, [collection, presetMap, nowMs]);

  const totalDueCount = useMemo(() => {
    if (!collection) return 0;
    const rootDecks = collection.decks.filter(
      (d) => !d.isFiltered && !collection.decks.some((p) => d.name.startsWith(p.name + "::"))
    );
    return rootDecks.reduce(
      (sum, d) => sum + (deckTreeCounts[d.id]?.totalDue ?? 0),
      0
    );
  }, [collection, deckTreeCounts]);

  const activeStudyQueue = useMemo(() => {
    if (!collection || !activeDeck || !activePreset) {
      return {
        queue: [] as Card[],
        counts: { newCount: 0, learningCount: 0, reviewCount: 0, totalDue: 0 },
      };
    }
    const built = buildStudyQueue(
      collection.cards,
      activeDeck,
      activePreset,
      nowMs,
      collection.decks
    );
    const ordered: Card[] = [];
    if (built.nextCard) ordered.push(built.nextCard);
    for (const c of [...built.learning, ...built.review, ...built.newCards]) {
      if (c.id !== built.nextCard?.id) ordered.push(c);
    }
    return { queue: ordered, counts: built.counts };
  }, [collection, activeDeck, activePreset, nowMs]);

  const statsSummary = useMemo(() => {
    if (!collection) return null;
    let deckIds: Set<string> | undefined;
    if (statsDeckId !== "all") {
      const target = collection.decks.find((d) => d.id === statsDeckId);
      if (target) {
        deckIds = new Set([target.id]);
        for (const d of collection.decks) {
          if (d.name.startsWith(target.name + "::")) deckIds.add(d.id);
        }
      }
    }
    return computeStats(collection.cards, collection.revlog, nowMs, {
      rolloverHour: collection.settings.rolloverHour,
      deckIds,
      leechThreshold: activePreset?.leechThreshold ?? 8,
    });
  }, [collection, statsDeckId, nowMs, activePreset?.leechThreshold]);

  const deckTree = useMemo(
    () => (collection ? buildDeckTree(collection.decks) : []),
    [collection]
  );

  // Handlers
  const handleRateCard = useCallback(
    (card: Card, rating: Rating, durationMs: number, isCram: boolean) => {
      if (!collection || !activePreset) return;
      const now = Date.now();
      const todayKey = getStudyDayKey(now, activePreset.rolloverHour);

      const dueCounts = new Map<number, number>();
      for (const c of collection.cards) {
        if (c.state === "review" && c.queue === "review") {
          dueCounts.set(c.due, (dueCounts.get(c.due) ?? 0) + 1);
        }
      }

      const scheduled = scheduleCard(card, rating, activePreset, now, {
        isCram: isCram || (activeDeck?.isFiltered && !activeDeck.filterReschedule),
        dueCountsByDay: dueCounts,
      });

      const revlogEntry: ReviewLog = {
        id: uid("rev"),
        cardId: card.id,
        noteId: card.noteId,
        deckId: card.deckId,
        rating,
        stateBefore: card.state,
        stateAfter: scheduled.card.state,
        intervalBefore: card.interval,
        intervalAfter: scheduled.card.interval,
        easeBefore: card.ease,
        easeAfter: scheduled.card.ease,
        stabilityBefore: card.fsrs.stability,
        stabilityAfter: scheduled.card.fsrs.stability,
        difficultyBefore: card.fsrs.difficulty,
        difficultyAfter: scheduled.card.fsrs.difficulty,
        durationMs,
        reviewedAt: now,
        scheduler: activePreset.scheduler,
        isCram: Boolean(isCram),
        usn: 0,
      };

      const prevSiblings: Card[] = [];
      let nextCards = collection.cards.map((c) =>
        c.id === card.id ? scheduled.card : c
      );
      if (!isCram) {
        const beforeMap = new Map(nextCards.map((c) => [c.id, c] as const));
        nextCards = burySiblingsForCard(nextCards, scheduled.card, activePreset);
        for (const c of nextCards) {
          const prev = beforeMap.get(c.id);
          if (prev && prev.queue !== c.queue) prevSiblings.push(prev);
        }
      }

      // Tag leech if needed
      let nextNotes = collection.notes;
      const changedNotes: Note[] = [];
      if (scheduled.becameLeech) {
        nextNotes = collection.notes.map((n) => {
          if (n.id !== card.noteId || n.tags.includes("leech")) return n;
          const updated = { ...n, tags: [...n.tags, "leech"], mod: now };
          changedNotes.push(updated);
          return updated;
        });
        notify(
          activePreset.leechAction === "suspend"
            ? "Leech detected: card suspended."
            : "Leech detected: tagged as leech.",
          "warn"
        );
      }

      // Update deck daily counters
      const nextDecks = collection.decks.map((d) => {
        if (d.id !== card.deckId || isCram) return d;
        const reset = d.lastStudyDayKey !== todayKey;
        return {
          ...d,
          newToday: (reset ? 0 : d.newToday) + (card.state === "new" ? 1 : 0),
          reviewsToday: (reset ? 0 : d.reviewsToday) + (card.state === "review" ? 1 : 0),
          lastStudyDayKey: todayKey,
          mod: now,
        };
      });

      const snapshot: UndoSnapshot = {
        id: uid("undo"),
        label: `Rate ${rating}`,
        cardBefore: card,
        siblingsBefore: prevSiblings.length > 0 ? prevSiblings : undefined,
        revlogId: revlogEntry.id,
        createdAt: now,
      };
      setUndoStack((prev) => [...prev.slice(-29), snapshot]);
      setRedoStack([]);

      setCollection((prev) =>
        prev
          ? {
              ...prev,
              cards: nextCards,
              notes: nextNotes,
              decks: nextDecks,
              revlog: [...prev.revlog, revlogEntry],
            }
          : prev
      );

      void saveEntity("cards", scheduled.card);
      void saveEntity("revlog", revlogEntry);
      if (prevSiblings.length > 0) {
        const affectedIds = new Set(prevSiblings.map((s) => s.id));
        void saveEntities(
          "cards",
          nextCards.filter((c) => affectedIds.has(c.id))
        );
      }
      if (changedNotes.length > 0) void saveEntities("notes", changedNotes);
      const changedDeck = nextDecks.find((d) => d.id === card.deckId);
      if (changedDeck) void saveEntity("decks", changedDeck);
      setNowMs(now);
    },
    [collection, activePreset, activeDeck, notify]
  );

  const handleUndo = useCallback(() => {
    if (!collection || undoStack.length === 0) return;
    const snap = undoStack[undoStack.length - 1];
    const currentCard = collection.cards.find((c) => c.id === snap.cardBefore.id);
    if (!currentCard) return;

    const sibRestoreMap = new Map(
      (snap.siblingsBefore ?? []).map((s) => [s.id, s] as const)
    );
    const nextCards = collection.cards.map((c) => {
      if (c.id === snap.cardBefore.id) return snap.cardBefore;
      return sibRestoreMap.get(c.id) ?? c;
    });
    const nextRevlog = snap.revlogId
      ? collection.revlog.filter((l) => l.id !== snap.revlogId)
      : collection.revlog;

    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [
      ...prev,
      { ...snap, cardBefore: currentCard, createdAt: Date.now() },
    ]);
    setCollection((prev) =>
      prev ? { ...prev, cards: nextCards, revlog: nextRevlog } : prev
    );

    void saveEntity("cards", snap.cardBefore);
    if (snap.siblingsBefore?.length) void saveEntities("cards", snap.siblingsBefore);
    if (snap.revlogId) void deleteEntity("revlog", snap.revlogId);
    notify(`Undid ${snap.label}.`, "info");
  }, [collection, undoStack, notify]);

  const handleRedo = useCallback(() => {
    if (!collection || redoStack.length === 0) return;
    const snap = redoStack[redoStack.length - 1];
    const currentCard = collection.cards.find((c) => c.id === snap.cardBefore.id);
    if (!currentCard) return;
    const nextCards = collection.cards.map((c) =>
      c.id === snap.cardBefore.id ? snap.cardBefore : c
    );
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [
      ...prev,
      { ...snap, cardBefore: currentCard, createdAt: Date.now() },
    ]);
    setCollection((prev) => (prev ? { ...prev, cards: nextCards } : prev));
    void saveEntity("cards", snap.cardBefore);
    notify(`Redid ${snap.label}.`, "info");
  }, [collection, redoStack, notify]);

  const handleUpdateSingleCard = useCallback(
    (updated: Card, label = "Card update") => {
      if (!collection) return;
      const before = collection.cards.find((c) => c.id === updated.id);
      if (before) {
        setUndoStack((prev) => [
          ...prev.slice(-29),
          { id: uid("undo"), label, cardBefore: before, createdAt: Date.now() },
        ]);
        setRedoStack([]);
      }
      const nextCard = { ...updated, mod: Date.now() };
      setCollection((prev) =>
        prev
          ? { ...prev, cards: prev.cards.map((c) => (c.id === nextCard.id ? nextCard : c)) }
          : prev
      );
      void saveEntity("cards", nextCard);
    },
    [collection]
  );

  const handleBurySiblings = useCallback(
    (card: Card) => {
      if (!collection) return;
      const now = Date.now();
      const updatedSiblings: Card[] = [];
      const nextCards = collection.cards.map((c) => {
        if (
          c.id !== card.id &&
          c.noteId === card.noteId &&
          (c.queue === "new" || c.queue === "learning" || c.queue === "review")
        ) {
          const buried = { ...c, queue: "buried_user" as const, mod: now };
          updatedSiblings.push(buried);
          return buried;
        }
        return c;
      });
      if (updatedSiblings.length === 0) return;
      setCollection((prev) => (prev ? { ...prev, cards: nextCards } : prev));
      void saveEntities("cards", updatedSiblings);
    },
    [collection]
  );

  const handleSaveNewNotes = useCallback(
    (payloads: SaveNewNotePayload[]) => {
      if (!collection || payloads.length === 0) return;
      const now = Date.now();
      const newNotes: Note[] = [];
      const newCards: Card[] = [];
      const newMedia: typeof collection.media = [];
      let duePos =
        collection.cards.reduce((m, c) => (c.state === "new" ? Math.max(m, c.due) : m), 0) + 1;

      for (const p of payloads) {
        const nt = collection.noteTypes.find((t) => t.id === p.noteTypeId);
        if (!nt) continue;
        const noteId = uid("note");
        const note: Note = {
          id: noteId,
          noteTypeId: nt.id,
          fields: p.fields,
          tags: p.tags,
          occlusion: p.occlusion,
          createdAt: now,
          mod: now,
          usn: 0,
          guid: uid("guid"),
        };
        newNotes.push(note);
        if (p.newMedia) newMedia.push(p.newMedia);

        const baseCard = (tplId: string, ord: number): Card => ({
          id: uid("card"),
          noteId,
          deckId: p.deckId,
          templateId: tplId,
          ord,
          state: "new",
          queue: "new",
          due: duePos++,
          interval: 0,
          ease: activePreset?.startingEase ?? 2.5,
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
        });

        if (nt.kind === "cloze") {
          const textField = nt.fields[0]?.name ?? "Text";
          const ords = getClozeOrdinals(p.fields[textField] ?? "");
          const finalOrds = ords.length > 0 ? ords : [1];
          const tplId = nt.templates[0]?.id ?? "tpl_c_1";
          for (const ord of finalOrds) {
            newCards.push(baseCard(tplId, ord));
          }
        } else if (nt.kind === "image_occlusion") {
          const rectCount = Math.max(1, p.occlusion?.rects.length ?? 1);
          const tplId = nt.templates[0]?.id ?? "tpl_o_1";
          for (let ord = 0; ord < rectCount; ord++) {
            newCards.push(baseCard(tplId, ord));
          }
        } else if (nt.kind === "basic_optional_reversed") {
          const revField = nt.fields[2]?.name ?? "Add Reverse";
          newCards.push(baseCard(nt.templates[0]?.id ?? "tpl_or_1", 0));
          if ((p.fields[revField] ?? "").trim().length > 0 && nt.templates[1]) {
            newCards.push(baseCard(nt.templates[1].id, 1));
          }
        } else {
          nt.templates.forEach((tpl, idx) => {
            newCards.push(baseCard(tpl.id, idx));
          });
        }
      }

      setCollection((prev) =>
        prev
          ? {
              ...prev,
              notes: [...prev.notes, ...newNotes],
              cards: [...prev.cards, ...newCards],
              media: [...prev.media, ...newMedia],
            }
          : prev
      );
      void saveEntities("notes", newNotes);
      void saveEntities("cards", newCards);
      if (newMedia.length > 0) void saveEntities("media", newMedia);
    },
    [collection, activePreset?.startingEase]
  );

  const handleUpdateNote = useCallback(
    (updatedNote: Note, targetDeckId?: string, newMedia?: HluuCollectionState["media"][number]) => {
      if (!collection) return;
      const now = Date.now();
      const updatedCards: Card[] = [];
      const nextCards = collection.cards.map((c) => {
        if (c.noteId === updatedNote.id && targetDeckId && c.deckId !== targetDeckId) {
          const nextC = { ...c, deckId: targetDeckId, mod: now };
          updatedCards.push(nextC);
          return nextC;
        }
        return c;
      });
      setCollection((prev) =>
        prev
          ? {
              ...prev,
              notes: prev.notes.map((n) => (n.id === updatedNote.id ? updatedNote : n)),
              cards: nextCards,
              media: newMedia ? [...prev.media, newMedia] : prev.media,
            }
          : prev
      );
      void saveEntity("notes", updatedNote);
      if (updatedCards.length > 0) void saveEntities("cards", updatedCards);
      if (newMedia) void saveEntity("media", newMedia);
    },
    [collection]
  );

  const handleCreateDeck = () => {
    if (!collection) return;
    const clean = newDeckName.trim();
    if (!clean) return;
    if (collection.decks.some((d) => d.name.toLowerCase() === clean.toLowerCase())) {
      notify("A deck with that name already exists.", "warn");
      return;
    }
    const now = Date.now();
    const deck: Deck = {
      id: uid("deck"),
      name: clean,
      presetId: activePreset?.id ?? collection.settings.activePresetId,
      newToday: 0,
      reviewsToday: 0,
      lastStudyDayKey: getStudyDayKey(now, collection.settings.rolloverHour),
      createdAt: now,
      mod: now,
    };
    setCollection((prev) => (prev ? { ...prev, decks: [...prev.decks, deck] } : prev));
    void saveEntity("decks", deck);
    setActiveDeckId(deck.id);
    setCreateDeckOpen(false);
    setNewDeckName("");
    notify(`Created deck "${clean}".`, "success");
  };

  const handleRenameDeck = () => {
    if (!collection || !renamingDeck) return;
    const nextName = renameValue.trim();
    if (!nextName) return;
    const oldPrefix = renamingDeck.name + "::";
    const now = Date.now();
    const changed: Deck[] = [];
    const nextDecks = collection.decks.map((d) => {
      if (d.id === renamingDeck.id) {
        const u = { ...d, name: nextName, mod: now };
        changed.push(u);
        return u;
      }
      if (d.name.startsWith(oldPrefix)) {
        const u = { ...d, name: nextName + "::" + d.name.slice(oldPrefix.length), mod: now };
        changed.push(u);
        return u;
      }
      return d;
    });
    setCollection((prev) => (prev ? { ...prev, decks: nextDecks } : prev));
    void saveEntities("decks", changed);
    setRenamingDeck(null);
    notify("Deck renamed.", "success");
  };

  const handleDeleteDeck = (deck: Deck) => {
    if (!collection) return;
    if (collection.decks.length <= 1) {
      notify("Keep at least one deck in your collection.", "warn");
      return;
    }
    const removeIds = new Set(
      collection.decks
        .filter((d) => d.id === deck.id || d.name.startsWith(deck.name + "::"))
        .map((d) => d.id)
    );
    const removedCards = collection.cards.filter((c) => removeIds.has(c.deckId));
    const removedCardIds = new Set(removedCards.map((c) => c.id));
    const nextCards = collection.cards.filter((c) => !removeIds.has(c.deckId));
    const remainingNoteIds = new Set(nextCards.map((c) => c.noteId));
    const removedNoteIds = collection.notes
      .filter((n) => !remainingNoteIds.has(n.id))
      .map((n) => n.id);
    const nextDecks = collection.decks.filter((d) => !removeIds.has(d.id));
    const nextNotes = collection.notes.filter((n) => remainingNoteIds.has(n.id));

    setCollection((prev) =>
      prev ? { ...prev, decks: nextDecks, cards: nextCards, notes: nextNotes } : prev
    );
    if (removeIds.has(activeDeckId) && nextDecks[0]) {
      setActiveDeckId(nextDecks[0].id);
    }
    for (const id of removeIds) void deleteEntity("decks", id);
    for (const id of removedCardIds) void deleteEntity("cards", id);
    for (const id of removedNoteIds) void deleteEntity("notes", id);
    notify(`Deleted "${deck.name}".`, "info");
  };

  const handleCreateFilteredDeck = () => {
    if (!collection) return;
    const now = Date.now();
    const todayIdx = getStudyDayIndex(now, collection.settings.rolloverHour);
    const deckMap = new Map(collection.decks.map((d) => [d.id, d] as const));
    const noteMap = new Map(collection.notes.map((n) => [n.id, n] as const));
    const ntMap = new Map(collection.noteTypes.map((nt) => [nt.id, nt] as const));

    const matched: Card[] = [];
    for (const c of collection.cards) {
      if (c.queue === "suspended") continue;
      const n = noteMap.get(c.noteId);
      const d = deckMap.get(c.deckId);
      if (!n || !d || d.isFiltered) continue;
      if (
        matchesSearchQuery(filterQuery, {
          card: c,
          note: n,
          deck: d,
          noteType: ntMap.get(n.noteTypeId),
          nowMs: now,
          todayDayIndex: todayIdx,
        })
      ) {
        matched.push(c);
      }
    }
    if (matched.length === 0) {
      notify("No cards matched that custom study query.", "warn");
      return;
    }

    const filteredDeck: Deck = {
      id: uid("fdeck"),
      name: filterName.trim() || "Custom Study",
      presetId: activePreset?.id ?? collection.settings.activePresetId,
      isFiltered: true,
      filterQuery,
      filterLimit,
      filterOrder,
      filterReschedule,
      newToday: 0,
      reviewsToday: 0,
      lastStudyDayKey: getStudyDayKey(now, collection.settings.rolloverHour),
      createdAt: now,
      mod: now,
    };

    const movedIds = new Set(matched.slice(0, filterLimit).map((c) => c.id));
    const updatedCards: Card[] = [];
    const nextCards = collection.cards.map((c) => {
      if (!movedIds.has(c.id)) return c;
      const moved: Card = {
        ...c,
        originalDeckId: c.originalDeckId ?? c.deckId,
        deckId: filteredDeck.id,
        mod: now,
      };
      updatedCards.push(moved);
      return moved;
    });

    setCollection((prev) =>
      prev ? { ...prev, decks: [...prev.decks, filteredDeck], cards: nextCards } : prev
    );
    void saveEntity("decks", filteredDeck);
    void saveEntities("cards", updatedCards);
    setActiveDeckId(filteredDeck.id);
    setFilteredModalOpen(false);
    setActiveTab("study");
    notify(`Custom study ready (${updatedCards.length} cards).`, "success");
  };

  const handleEmptyFilteredDeck = (deck: Deck) => {
    if (!collection || !deck.isFiltered) return;
    const now = Date.now();
    const fallbackDeckId =
      collection.decks.find((d) => !d.isFiltered)?.id ?? collection.decks[0]?.id ?? "";
    const restored: Card[] = [];
    const nextCards = collection.cards.map((c) => {
      if (c.deckId !== deck.id) return c;
      const back: Card = {
        ...c,
        deckId: c.originalDeckId ?? fallbackDeckId,
        originalDeckId: undefined,
        mod: now,
      };
      restored.push(back);
      return back;
    });
    const nextDecks = collection.decks.filter((d) => d.id !== deck.id);
    setCollection((prev) =>
      prev ? { ...prev, decks: nextDecks, cards: nextCards } : prev
    );
    if (activeDeckId === deck.id && nextDecks[0]) setActiveDeckId(nextDecks[0].id);
    void saveEntities("cards", restored);
    void deleteEntity("decks", deck.id);
    notify(`Returned ${restored.length} cards to home decks.`, "info");
  };

  const handleBulkUpdateCards = useCallback(
    (updatedCards: Card[], updatedNotes?: Note[]) => {
      if (!collection) return;
      const cardMap = new Map(updatedCards.map((c) => [c.id, c] as const));
      const noteMap = new Map((updatedNotes ?? []).map((n) => [n.id, n] as const));
      setCollection((prev) =>
        prev
          ? {
              ...prev,
              cards: prev.cards.map((c) => cardMap.get(c.id) ?? c),
              notes: prev.notes.map((n) => noteMap.get(n.id) ?? n),
            }
          : prev
      );
      if (updatedCards.length > 0) void saveEntities("cards", updatedCards);
      if (updatedNotes && updatedNotes.length > 0) void saveEntities("notes", updatedNotes);
    },
    [collection]
  );

  const handleBulkDeleteCards = useCallback(
    (cardIds: string[]) => {
      if (!collection || cardIds.length === 0) return;
      const idSet = new Set(cardIds);
      const nextCards = collection.cards.filter((c) => !idSet.has(c.id));
      const usedNoteIds = new Set(nextCards.map((c) => c.noteId));
      const orphanNoteIds = collection.notes
        .filter((n) => !usedNoteIds.has(n.id))
        .map((n) => n.id);
      const nextNotes = collection.notes.filter((n) => usedNoteIds.has(n.id));

      setCollection((prev) =>
        prev ? { ...prev, cards: nextCards, notes: nextNotes } : prev
      );
      for (const cid of idSet) void deleteEntity("cards", cid);
      for (const nid of orphanNoteIds) void deleteEntity("notes", nid);
    },
    [collection]
  );

  const handleImportApkgResult = useCallback(
    (payload: ApkgMergePayload) => {
      if (!collection) return;
      const mergeById = <T extends { id: string }>(cur: T[], inc: T[]): T[] => {
        const map = new Map(cur.map((x) => [x.id, x] as const));
        for (const item of inc) map.set(item.id, item);
        return [...map.values()];
      };
      setCollection((prev) =>
        prev
          ? {
              ...prev,
              decks: mergeById(prev.decks, payload.decks),
              noteTypes: mergeById(prev.noteTypes, payload.noteTypes),
              notes: mergeById(prev.notes, payload.notes),
              cards: mergeById(prev.cards, payload.cards),
              media: mergeById(prev.media, payload.media),
            }
          : prev
      );
      if (payload.decks.length) void saveEntities("decks", payload.decks);
      if (payload.noteTypes.length) void saveEntities("noteTypes", payload.noteTypes);
      if (payload.notes.length) void saveEntities("notes", payload.notes);
      if (payload.cards.length) void saveEntities("cards", payload.cards);
      if (payload.media.length) void saveEntities("media", payload.media);
      if (payload.decks[0]) setActiveDeckId(payload.decks[0].id);
    },
    [collection]
  );

  const handleImportDelimitedRows = useCallback(
    (deckId: string, rows: { front: string; back: string; tags: string[] }[]) => {
      if (!collection) return;
      const basicNt =
        collection.noteTypes.find((nt) => nt.kind === "basic") ?? collection.noteTypes[0];
      if (!basicNt) return;
      handleSaveNewNotes(
        rows.map((r) => ({
          noteTypeId: basicNt.id,
          deckId,
          fields: { Front: r.front, Back: r.back },
          tags: r.tags,
        }))
      );
    },
    [collection, handleSaveNewNotes]
  );

  const toggleCollapse = useCallback((deck: Deck) => {
    const updated = { ...deck, collapsed: !deck.collapsed, mod: Date.now() };
    setCollection((prev) =>
      prev
        ? { ...prev, decks: prev.decks.map((d) => (d.id === deck.id ? updated : d)) }
        : prev
    );
    void saveEntity("decks", updated);
  }, []);

  // Loading skeleton (no early hooks below!)
  if (loading || !collection || !activePreset) {
    return (
      <div className="rounded-2xl bg-[#0A0714] border border-white/[0.08] p-6 space-y-4">
        <div className="h-10 rounded-xl bg-[#171233] animate-pulse" />
        <div className="grid grid-cols-3 gap-3">
          <div className="h-24 rounded-xl bg-[#171233] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#171233] animate-pulse" />
          <div className="h-24 rounded-xl bg-[#171233] animate-pulse" />
        </div>
      </div>
    );
  }

  const dailyGoal = Math.max(1, collection.settings.dailyGoalReviews);
  const reviewsToday = statsSummary?.reviewsToday ?? 0;
  const goalPct = Math.min(1, reviewsToday / dailyGoal);
  const ringCircumference = 2 * Math.PI * 11;

  const renderDeckNode = (node: DeckTreeNode, depth = 0): React.ReactNode => {
    const deck = node.deck;
    const counts = deck ? deckTreeCounts[deck.id] : undefined;
    const hasChildren = node.children.length > 0;
    const collapsed = Boolean(deck?.collapsed);

    return (
      <div key={node.fullName} className="space-y-1">
        <div
          style={{ paddingLeft: `${depth * 18 + 12}px` }}
          className={`group flex flex-wrap items-center justify-between gap-2 rounded-xl pr-3 py-2.5 border transition-[background-color,border-color] ${
            deck && deck.id === activeDeckId
              ? "bg-[#3A2148]/55 border-[#E7A0B6]/40"
              : "bg-[#171233]/75 border-white/[0.06] hover:border-white/[0.14]"
          }`}
        >
          <div className="flex items-center gap-2 min-w-0 flex-1">
            {hasChildren ? (
              <button
                type="button"
                onClick={() => deck && toggleCollapse(deck)}
                aria-label={collapsed ? "Expand subdecks" : "Collapse subdecks"}
                className="p-0.5 rounded text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
              >
                {collapsed ? (
                  <ChevronRight className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            ) : (
              <span className="w-4.5 shrink-0" />
            )}

            <button
              type="button"
              onClick={() => {
                if (!deck) return;
                setActiveDeckId(deck.id);
                setActiveTab("study");
              }}
              className="text-left min-w-0 flex-1"
            >
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-[#F6EFE6] truncate">
                  {node.segment}
                </span>
                {deck?.isFiltered && (
                  <span className="rounded-md bg-[#3A2148] px-1.5 py-0.5 text-[10px] text-[#F3D7A1]">
                    Custom
                  </span>
                )}
              </div>
            </button>
          </div>

          {deck && counts && (
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5 text-xs font-semibold tabular-nums">
                <span className="text-[#7BB3E8]" title="New">
                  {counts.newCount}
                </span>
                <span className="text-[#C4786A]" title="Learning">
                  {counts.learningCount}
                </span>
                <span className="text-[#8CC8A2]" title="Review">
                  {counts.reviewCount}
                </span>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => {
                    setActiveDeckId(deck.id);
                    setActiveTab("study");
                  }}
                  title="Study deck"
                  className="inline-flex items-center gap-1 rounded-lg bg-[#E7A0B6] text-[#0A0714] px-2.5 py-1 text-[11px] font-semibold hover:opacity-90"
                >
                  <Play className="w-3 h-3" />
                  Study
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOptionsDeckId(deck.id);
                    setOptionsOpen(true);
                  }}
                  title="Deck options"
                  className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F6EFE6] hover:bg-white/[0.06]"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                </button>
                {deck.isFiltered ? (
                  <button
                    type="button"
                    onClick={() => handleEmptyFilteredDeck(deck)}
                    title="Return cards & close custom study"
                    className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#C4786A] hover:bg-white/[0.06]"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        setRenamingDeck(deck);
                        setRenameValue(deck.name);
                      }}
                      title="Rename deck"
                      className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F3D7A1] hover:bg-white/[0.06]"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteDeck(deck)}
                      title="Delete deck"
                      className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#C4786A] hover:bg-white/[0.06]"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            </div>
          )}
        </div>

        {hasChildren && !collapsed && (
          <div className="space-y-1">
            {node.children.map((child) => renderDeckNode(child, depth + 1))}
          </div>
        )}
      </div>
    );
  };

  const navTabs: { id: ActiveTab; label: string; icon: React.ReactNode }[] = [
    { id: "decks", label: "Decks", icon: <Layers className="w-3.5 h-3.5" /> },
    { id: "study", label: "Study", icon: <BookOpen className="w-3.5 h-3.5" /> },
    { id: "browse", label: "Browse", icon: <Search className="w-3.5 h-3.5" /> },
    { id: "stats", label: "Stats", icon: <BarChart3 className="w-3.5 h-3.5" /> },
    { id: "import", label: "Import", icon: <Upload className="w-3.5 h-3.5" /> },
  ];

  return (
    <div className="w-full rounded-2xl bg-[#0A0714] border border-white/[0.08] text-[#F6EFE6] p-4 sm:p-5 space-y-4">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.08]">
        <div className="flex items-center gap-2.5">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              aria-label="Back"
              className="p-2 rounded-xl border border-white/[0.08] text-[#F6EFE6]/70 hover:text-[#F6EFE6] hover:bg-white/[0.06]"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
          )}
          <div className="w-9 h-9 rounded-xl bg-[#3A2148] border border-white/[0.08] flex items-center justify-center">
            <Sparkles className="w-4 h-4 text-[#F3D7A1]" />
          </div>
          <div>
            <h1 className="text-base font-semibold text-[#F6EFE6] tracking-tight">
              Hluu Dairy
            </h1>
            <p className="text-[11px] text-[#F6EFE6]/50 tabular-nums">
              {totalDueCount} due · {activePreset.scheduler === "fsrs5" ? "FSRS-5" : "SM-2 V3"}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Streak Pill */}
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-[#171233] border border-white/[0.08] px-2.5 py-1.5 text-xs tabular-nums">
            <Flame className="w-3.5 h-3.5 text-[#F3D7A1]" />
            <span>{statsSummary?.currentStreak ?? 0}d</span>
          </div>

          {/* Daily Goal Ring */}
          <div
            className="inline-flex items-center gap-2 rounded-xl bg-[#171233] border border-white/[0.08] px-2.5 py-1 text-xs tabular-nums"
            title={`Daily goal: ${reviewsToday}/${dailyGoal} reviews`}
          >
            <svg width="26" height="26" viewBox="0 0 28 28" className="-rotate-90">
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="2.5"
              />
              <circle
                cx="14"
                cy="14"
                r="11"
                fill="none"
                stroke={goalPct >= 1 ? "#8CC8A2" : "#E7A0B6"}
                strokeWidth="2.5"
                strokeDasharray={ringCircumference}
                strokeDashoffset={ringCircumference * (1 - goalPct)}
                strokeLinecap="round"
              />
            </svg>
            <span className="text-[#F6EFE6]/85">
              {reviewsToday}/{dailyGoal}
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setEditingNote(null);
              setEditingDeckId(activeDeck?.id);
              setEditorOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3 py-1.5 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("import")}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#171233] px-2.5 py-1.5 text-xs text-[#F6EFE6]/80 hover:bg-[#3A2148]"
            title="Import .apkg / CSV / JSON"
          >
            <Upload className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={() => {
              setOptionsDeckId(activeDeck?.id ?? null);
              setOptionsOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#171233] px-2.5 py-1.5 text-xs text-[#F6EFE6]/80 hover:bg-[#3A2148]"
            title="Deck options"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* View Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {navTabs.map((t) => {
          const active = activeTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveTab(t.id)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-medium border transition-[background-color,border-color,color] motion-reduce:transition-none ${
                active
                  ? "bg-[#3A2148] border-[#E7A0B6]/50 text-[#F3D7A1]"
                  : "bg-[#171233]/60 border-white/[0.06] text-[#F6EFE6]/65 hover:text-[#F6EFE6] hover:border-white/[0.14]"
              }`}
            >
              {t.icon}
              {t.label}
              {t.id === "study" && activeStudyQueue.counts.totalDue > 0 && (
                <span className="rounded-full bg-[#E7A0B6]/20 px-1.5 py-0.2 text-[10px] text-[#E7A0B6] tabular-nums">
                  {activeStudyQueue.counts.totalDue}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Inline Toast Banner */}
      {banner && (
        <div
          className={`rounded-xl border px-3.5 py-2 text-xs flex items-center justify-between ${
            banner.tone === "warn"
              ? "bg-[#C4786A]/15 border-[#C4786A]/45 text-[#F6EFE6]"
              : banner.tone === "success"
                ? "bg-[#8CC8A2]/15 border-[#8CC8A2]/40 text-[#8CC8A2]"
                : "bg-[#171233] border-white/[0.12] text-[#F3D7A1]"
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Decks View */}
      {activeTab === "decks" && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs text-[#F6EFE6]/55">
              Click any deck to study · Nested <code className="text-[#F3D7A1]">Parent::Child</code> decks supported
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setFilteredModalOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#171233] px-3 py-1.5 text-xs text-[#F6EFE6]/85 hover:bg-[#3A2148]"
              >
                <Filter className="w-3.5 h-3.5 text-[#F3D7A1]" />
                Custom Study
              </button>
              <button
                type="button"
                onClick={() => setCreateDeckOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.08] bg-[#171233] px-3 py-1.5 text-xs text-[#F6EFE6]/85 hover:bg-[#3A2148]"
              >
                <FolderPlus className="w-3.5 h-3.5 text-[#E7A0B6]" />
                Create Deck
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            {deckTree.map((node) => renderDeckNode(node, 0))}
          </div>
        </div>
      )}

      {/* Study View */}
      {activeTab === "study" && (
        <StudyReviewer
          deck={activeDeck}
          queue={activeStudyQueue.queue}
          counts={activeStudyQueue.counts}
          allCards={collection.cards}
          notes={collection.notes}
          noteTypes={collection.noteTypes}
          mediaItems={collection.media}
          preset={activePreset}
          settings={collection.settings}
          canUndo={undoStack.length > 0}
          canRedo={redoStack.length > 0}
          onRate={handleRateCard}
          onUndo={handleUndo}
          onRedo={handleRedo}
          onUpdateCard={handleUpdateSingleCard}
          onBurySiblings={handleBurySiblings}
          onEditNote={(note, deckId) => {
            setEditingNote(note);
            setEditingDeckId(deckId);
            setEditorOpen(true);
          }}
          onOpenOptions={() => {
            setOptionsDeckId(activeDeck?.id ?? null);
            setOptionsOpen(true);
          }}
          onBackToDecks={() => setActiveTab("decks")}
          onNotify={notify}
        />
      )}

      {/* Browse View */}
      {activeTab === "browse" && (
        <CardBrowser
          cards={collection.cards}
          notes={collection.notes}
          decks={collection.decks}
          noteTypes={collection.noteTypes}
          presets={collection.presets}
          rolloverHour={collection.settings.rolloverHour}
          onEditNote={(note, deckId) => {
            setEditingNote(note);
            setEditingDeckId(deckId);
            setEditorOpen(true);
          }}
          onAddCard={() => {
            setEditingNote(null);
            setEditingDeckId(activeDeck?.id);
            setEditorOpen(true);
          }}
          onBulkUpdateCards={handleBulkUpdateCards}
          onBulkDeleteCards={handleBulkDeleteCards}
          onNotify={notify}
        />
      )}

      {/* Stats View */}
      {activeTab === "stats" && statsSummary && (
        <StatsDashboard
          stats={statsSummary}
          cards={collection.cards}
          notes={collection.notes}
          decks={collection.decks}
          preset={activePreset}
          selectedDeckId={statsDeckId}
          onSelectDeckScope={setStatsDeckId}
          onSuspendCard={(c) => handleUpdateSingleCard({ ...c, queue: "suspended" }, "Suspend leech")}
          onResetCard={(c) =>
            handleUpdateSingleCard(
              {
                ...c,
                state: "new",
                queue: "new",
                due: c.createdAt,
                interval: 0,
                ease: 2.5,
                stepIndex: 0,
                reps: 0,
                lapses: 0,
                fsrs: {
                  stability: 0,
                  difficulty: 0,
                  elapsedDays: 0,
                  scheduledDays: 0,
                  reps: 0,
                  lapses: 0,
                  lastReview: null,
                },
              },
              "Reset leech"
            )
          }
        />
      )}

      {/* Import / Export View */}
      {activeTab === "import" && (
        <ImportExportPanel
          collection={collection}
          onReplaceCollection={(next) => {
            setCollection(next);
            const first = next.decks.find((d) => !d.isFiltered) ?? next.decks[0];
            if (first) setActiveDeckId(first.id);
          }}
          onImportApkgResult={handleImportApkgResult}
          onImportDelimitedRows={handleImportDelimitedRows}
          onNotify={notify}
        />
      )}

      {/* Create Deck Modal */}
      {createDeckOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Create Deck"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#F6EFE6]">Create Deck</h3>
            <input
              type="text"
              autoFocus
              value={newDeckName}
              onChange={(e) => setNewDeckName(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleCreateDeck();
                if (e.key === "Escape") setCreateDeckOpen(false);
              }}
              placeholder="e.g. Medicine::Pharmacology"
              className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-sm text-[#F6EFE6]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreateDeckOpen(false)}
                className="rounded-xl border border-white/[0.08] px-3.5 py-1.5 text-xs text-[#F6EFE6]/70"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateDeck}
                className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3.5 py-1.5 text-xs font-semibold"
              >
                Create
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Rename Deck Modal */}
      {renamingDeck && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Rename Deck"
        >
          <div className="w-full max-w-sm rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-4">
            <h3 className="text-sm font-semibold text-[#F6EFE6]">Rename Deck</h3>
            <input
              type="text"
              autoFocus
              value={renameValue}
              onChange={(e) => setRenameValue(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleRenameDeck();
                if (e.key === "Escape") setRenamingDeck(null);
              }}
              className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-sm text-[#F6EFE6]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setRenamingDeck(null)}
                className="rounded-xl border border-white/[0.08] px-3.5 py-1.5 text-xs text-[#F6EFE6]/70"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRenameDeck}
                className="inline-flex items-center gap-1 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3.5 py-1.5 text-xs font-semibold"
              >
                <Check className="w-3.5 h-3.5" />
                Save
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Custom Study / Filtered Deck Modal */}
      {filteredModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Custom Study Filtered Deck"
        >
          <div className="w-full max-w-md rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F6EFE6]">Custom Study / Filtered Deck</h3>
              <button
                type="button"
                onClick={() => setFilteredModalOpen(false)}
                className="p-1 text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[#F6EFE6]/65 mb-1">Deck Name</label>
                <input
                  type="text"
                  value={filterName}
                  onChange={(e) => setFilterName(e.target.value)}
                  className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-[#F6EFE6]"
                />
              </div>
              <div>
                <label className="block text-[#F6EFE6]/65 mb-1">Search Filter</label>
                <input
                  type="text"
                  value={filterQuery}
                  onChange={(e) => setFilterQuery(e.target.value)}
                  placeholder="is:due or tag:exam or prop:lapses>=2"
                  className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-[#F6EFE6]"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[#F6EFE6]/65 mb-1">Limit</label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={filterLimit}
                    onChange={(e) => setFilterLimit(Number(e.target.value))}
                    className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-[#F6EFE6] tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[#F6EFE6]/65 mb-1">Order</label>
                  <select
                    value={filterOrder}
                    onChange={(e) =>
                      setFilterOrder(e.target.value as NonNullable<Deck["filterOrder"]>)
                    }
                    className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-[#F6EFE6]"
                  >
                    <option value="due" className="bg-[#171233]">Most Due</option>
                    <option value="random" className="bg-[#171233]">Random</option>
                    <option value="lapses" className="bg-[#171233]">Most Lapses</option>
                    <option value="interval_asc" className="bg-[#171233]">Shortest Interval</option>
                    <option value="oldest" className="bg-[#171233]">Oldest Added</option>
                    <option value="newest" className="bg-[#171233]">Newest Added</option>
                  </select>
                </div>
              </div>
              <label className="inline-flex items-center gap-2 text-[#F6EFE6]/75 cursor-pointer">
                <input
                  type="checkbox"
                  checked={filterReschedule}
                  onChange={(e) => setFilterReschedule(e.target.checked)}
                  className="accent-[#E7A0B6]"
                />
                Reschedule cards based on answers (uncheck for cram-only)
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFilteredModalOpen(false)}
                className="rounded-xl border border-white/[0.08] px-3.5 py-1.5 text-xs text-[#F6EFE6]/70"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleCreateFilteredDeck}
                className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-1.5 text-xs font-semibold"
              >
                Build & Study
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Deck Options Modal */}
      <DeckOptionsModal
        isOpen={optionsOpen}
        onClose={() => setOptionsOpen(false)}
        deck={
          optionsDeckId
            ? collection.decks.find((d) => d.id === optionsDeckId) ?? activeDeck
            : activeDeck
        }
        preset={activePreset}
        allPresets={collection.presets}
        revlog={collection.revlog}
        settings={collection.settings}
        onSavePreset={(p) => {
          setCollection((prev) =>
            prev
              ? { ...prev, presets: prev.presets.map((x) => (x.id === p.id ? p : x)) }
              : prev
          );
          void saveEntity("presets", p);
        }}
        onCreatePreset={(p) => {
          setCollection((prev) =>
            prev ? { ...prev, presets: [...prev.presets, p] } : prev
          );
          void saveEntity("presets", p);
        }}
        onAssignDeckPreset={(deckId, presetId) => {
          const target = collection.decks.find((d) => d.id === deckId);
          if (!target) return;
          const updated = { ...target, presetId, mod: Date.now() };
          setCollection((prev) =>
            prev
              ? { ...prev, decks: prev.decks.map((d) => (d.id === deckId ? updated : d)) }
              : prev
          );
          void saveEntity("decks", updated);
        }}
        onSaveSettings={(s: HluuDairySettings) => {
          setCollection((prev) => (prev ? { ...prev, settings: s } : prev));
          void saveSettings(s);
        }}
        onNotify={notify}
      />

      {/* Note Editor Modal */}
      <NoteEditorModal
        isOpen={editorOpen}
        onClose={() => setEditorOpen(false)}
        decks={collection.decks}
        noteTypes={collection.noteTypes}
        defaultDeckId={activeDeck?.id ?? collection.decks[0]?.id ?? ""}
        editingNote={editingNote}
        editingDeckId={editingDeckId}
        mediaItems={collection.media}
        onSaveNotes={handleSaveNewNotes}
        onUpdateNote={handleUpdateNote}
        onNotify={notify}
      />
    </div>
  );
}
