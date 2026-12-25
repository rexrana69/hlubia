"use client";

import React, { useMemo, useState } from "react";
import {
  Search,
  Replace,
  ArrowUpDown,
  PauseCircle,
  PlayCircle,
  EyeOff,
  Eye,
  FolderInput,
  Tag,
  Flag,
  RotateCcw,
  CalendarClock,
  Trash2,
  Pencil,
  Plus,
  HelpCircle,
  X,
} from "lucide-react";
import type {
  Card,
  Deck,
  DeckOptionsPreset,
  Note,
  NoteType,
} from "@/lib/hluu-dairy/types";
import { FLAG_COLORS } from "@/lib/hluu-dairy/types";
import { matchesSearchQuery, stripHtml } from "@/lib/hluu-dairy/parsers";
import { formatInterval, getStudyDayIndex } from "@/lib/hluu-dairy/schedulers";

export interface CardBrowserProps {
  cards: Card[];
  notes: Note[];
  decks: Deck[];
  noteTypes: NoteType[];
  presets: DeckOptionsPreset[];
  rolloverHour: number;
  onEditNote: (note: Note, deckId: string) => void;
  onAddCard: () => void;
  onBulkUpdateCards: (updatedCards: Card[], updatedNotes?: Note[]) => void;
  onBulkDeleteCards: (cardIds: string[]) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "warn") => void;
}

type SortKey = "front" | "deck" | "state" | "due" | "interval" | "ease" | "lapses" | "flag";

const QUICK_FILTERS = [
  { id: "all", label: "All", query: "" },
  { id: "due", label: "Due", query: "is:due" },
  { id: "new", label: "New", query: "is:new" },
  { id: "learning", label: "Learning", query: "is:learning" },
  { id: "review", label: "Review", query: "is:review" },
  { id: "suspended", label: "Suspended", query: "is:suspended" },
  { id: "buried", label: "Buried", query: "is:buried" },
  { id: "marked", label: "Marked", query: "is:marked" },
  { id: "leech", label: "Leech", query: "is:leech" },
];

export default function CardBrowser({
  cards,
  notes,
  decks,
  noteTypes,
  rolloverHour,
  onEditNote,
  onAddCard,
  onBulkUpdateCards,
  onBulkDeleteCards,
  onNotify,
}: CardBrowserProps) {
  const [query, setQuery] = useState("");
  const [deckFilter, setDeckFilter] = useState<string>("all");
  const [sortKey, setSortKey] = useState<SortKey>("due");
  const [sortAsc, setSortAsc] = useState(true);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [showSyntax, setShowSyntax] = useState(false);

  // Bulk helpers
  const [moveDeckId, setMoveDeckId] = useState<string>("");
  const [addTagText, setAddTagText] = useState<string>("");
  const [dueOffsetDays, setDueOffsetDays] = useState<string>("0");
  const [confirmDelete, setConfirmDelete] = useState(false);

  // Find & replace
  const [showReplace, setShowReplace] = useState(false);
  const [findStr, setFindStr] = useState("");
  const [replaceStr, setReplaceStr] = useState("");
  const [useRegex, setUseRegex] = useState(false);
  const [caseSens, setCaseSens] = useState(false);
  const [onlySelectedScope, setOnlySelectedScope] = useState(false);

  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n] as const)), [notes]);
  const deckMap = useMemo(() => new Map(decks.map((d) => [d.id, d] as const)), [decks]);
  const ntMap = useMemo(() => new Map(noteTypes.map((nt) => [nt.id, nt] as const)), [noteTypes]);

  const [nowMs] = useState<number>(() => Date.now());
  const todayIdx = getStudyDayIndex(nowMs, rolloverHour);

  const filteredRows = useMemo(() => {
    const out: { card: Card; note: Note; deck: Deck; noteType?: NoteType; frontText: string }[] =
      [];
    for (const card of cards) {
      const note = noteMap.get(card.noteId);
      const deck = deckMap.get(card.deckId);
      if (!note || !deck) continue;
      if (deckFilter !== "all") {
        const filterDeck = deckMap.get(deckFilter);
        if (
          filterDeck &&
          deck.id !== filterDeck.id &&
          !deck.name.startsWith(filterDeck.name + "::")
        ) {
          continue;
        }
      }
      const noteType = ntMap.get(note.noteTypeId);
      if (
        !matchesSearchQuery(query, {
          card,
          note,
          deck,
          noteType,
          nowMs,
          todayDayIndex: todayIdx,
        })
      ) {
        continue;
      }
      const firstFieldName = noteType?.fields[0]?.name ?? Object.keys(note.fields)[0] ?? "";
      const rawFront = note.fields[firstFieldName] ?? Object.values(note.fields)[0] ?? "";
      const frontText = stripHtml(rawFront).replace(/\s+/g, " ").trim() || "(Empty)";
      out.push({ card, note, deck, noteType, frontText });
    }

    out.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "front":
          cmp = a.frontText.localeCompare(b.frontText);
          break;
        case "deck":
          cmp = a.deck.name.localeCompare(b.deck.name);
          break;
        case "state":
          cmp = a.card.state.localeCompare(b.card.state);
          break;
        case "due":
          cmp = a.card.due - b.card.due;
          break;
        case "interval":
          cmp = a.card.interval - b.card.interval;
          break;
        case "ease":
          cmp = a.card.ease - b.card.ease;
          break;
        case "lapses":
          cmp = a.card.lapses - b.card.lapses;
          break;
        case "flag":
          cmp = a.card.flag - b.card.flag;
          break;
      }
      return sortAsc ? cmp : -cmp;
    });
    return out;
  }, [cards, noteMap, deckMap, ntMap, deckFilter, query, sortKey, sortAsc, nowMs, todayIdx]);

  const replacePreview = useMemo(() => {
    if (!showReplace || !findStr) return { count: 0, error: "" };
    try {
      const re = useRegex
        ? new RegExp(findStr, caseSens ? "g" : "gi")
        : new RegExp(findStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), caseSens ? "g" : "gi");
      const seenNotes = new Set<string>();
      let count = 0;
      for (const row of filteredRows) {
        if (onlySelectedScope && !selectedIds.has(row.card.id)) continue;
        if (seenNotes.has(row.note.id)) continue;
        seenNotes.add(row.note.id);
        for (const val of Object.values(row.note.fields)) {
          const matches = val.match(re);
          if (matches) count += matches.length;
        }
      }
      return { count, error: "" };
    } catch {
      return { count: 0, error: "Invalid regex pattern." };
    }
  }, [showReplace, findStr, useRegex, caseSens, filteredRows, onlySelectedScope, selectedIds]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else {
      setSortKey(key);
      setSortAsc(key === "front" || key === "deck" || key === "due");
    }
  };

  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedIds.has(r.card.id));

  const toggleSelectAll = () => {
    if (allVisibleSelected) {
      setSelectedIds(new Set());
    } else {
      setSelectedIds(new Set(filteredRows.map((r) => r.card.id)));
    }
  };

  const toggleSelect = (cardId: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(cardId)) next.delete(cardId);
      else next.add(cardId);
      return next;
    });
  };

  const selectedCards = useMemo(
    () => cards.filter((c) => selectedIds.has(c.id)),
    [cards, selectedIds]
  );

  const runCardTransform = (
    label: string,
    fn: (c: Card) => Card
  ) => {
    if (selectedCards.length === 0) return;
    const now = Date.now();
    const updated = selectedCards.map((c) => ({ ...fn(c), mod: now }));
    onBulkUpdateCards(updated);
    onNotify?.(`${label} (${updated.length} cards).`, "success");
  };

  const handleBulkAddTag = () => {
    const clean = addTagText.trim().replace(/\s+/g, "_");
    if (!clean || selectedCards.length === 0) return;
    const now = Date.now();
    const noteIds = new Set(selectedCards.map((c) => c.noteId));
    const updatedNotes = notes
      .filter((n) => noteIds.has(n.id))
      .map((n) => ({
        ...n,
        tags: [...new Set([...n.tags, clean])],
        mod: now,
      }));
    onBulkUpdateCards([], updatedNotes);
    setAddTagText("");
    onNotify?.(`Tagged ${updatedNotes.length} notes with "${clean}".`, "success");
  };

  const handleBulkMoveDeck = (targetId: string) => {
    if (!targetId || selectedCards.length === 0) return;
    runCardTransform("Moved deck", (c) => ({
      ...c,
      deckId: targetId,
      originalDeckId: undefined,
    }));
    setMoveDeckId("");
  };

  const handleSetDue = () => {
    const offset = Number(dueOffsetDays);
    if (!Number.isFinite(offset) || selectedCards.length === 0) return;
    const day = todayIdx + Math.round(offset);
    runCardTransform(`Set due in ${Math.round(offset)}d`, (c) => ({
      ...c,
      state: "review",
      queue: c.queue === "suspended" ? "suspended" : "review",
      due: day,
      interval: Math.max(1, c.interval || Math.max(1, Math.round(offset))),
    }));
  };

  const handleResetProgress = () => {
    runCardTransform("Reset progress", (c) => ({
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
    }));
  };

  const handleBulkDelete = () => {
    if (selectedCards.length === 0) return;
    onBulkDeleteCards(selectedCards.map((c) => c.id));
    setSelectedIds(new Set());
    setConfirmDelete(false);
    onNotify?.(`Deleted ${selectedCards.length} cards.`, "info");
  };

  const handleApplyReplace = () => {
    if (!findStr || replacePreview.error) return;
    const re = useRegex
      ? new RegExp(findStr, caseSens ? "g" : "gi")
      : new RegExp(findStr.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), caseSens ? "g" : "gi");
    const seen = new Set<string>();
    const updatedNotes: Note[] = [];
    const now = Date.now();
    for (const row of filteredRows) {
      if (onlySelectedScope && !selectedIds.has(row.card.id)) continue;
      if (seen.has(row.note.id)) continue;
      seen.add(row.note.id);
      let changed = false;
      const nextFields: Record<string, string> = {};
      for (const [k, v] of Object.entries(row.note.fields)) {
        const nv = v.replace(re, replaceStr);
        if (nv !== v) changed = true;
        nextFields[k] = nv;
      }
      if (changed) {
        updatedNotes.push({ ...row.note, fields: nextFields, mod: now });
      }
    }
    if (updatedNotes.length === 0) {
      onNotify?.("No matching notes updated.", "warn");
      return;
    }
    onBulkUpdateCards([], updatedNotes);
    onNotify?.(`Updated ${updatedNotes.length} notes.`, "success");
  };

  const formatDueLabel = (card: Card): string => {
    if (card.queue === "suspended") return "Suspended";
    if (card.queue === "buried_sibling" || card.queue === "buried_user") return "Buried";
    if (card.state === "new") return "New";
    if (card.state === "learning" || card.state === "relearning") {
      const diffMin = Math.round((card.due - nowMs) / 60_000);
      return diffMin <= 0 ? "Now" : `${diffMin}m`;
    }
    const delta = card.due - todayIdx;
    if (delta === 0) return "Today";
    if (delta < 0) return `${Math.abs(delta)}d ago`;
    return `in ${delta}d`;
  };

  return (
    <div className="space-y-4">
      {/* Top search toolbar */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#F6EFE6]/45 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Search cards (e.g. deck:Science is:due tag:fsrs prop:lapses>=2)...'
              className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] pl-9 pr-16 py-2 text-sm text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none focus:border-[#E7A0B6]/60"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search"
                className="absolute right-8 top-1/2 -translate-y-1/2 p-1 text-[#F6EFE6]/45 hover:text-[#F6EFE6]"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSyntax((s) => !s)}
              aria-label="Search syntax help"
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-[#F6EFE6]/45 hover:text-[#F3D7A1]"
            >
              <HelpCircle className="w-3.5 h-3.5" />
            </button>
          </div>

          <select
            value={deckFilter}
            onChange={(e) => setDeckFilter(e.target.value)}
            aria-label="Filter by deck"
            className="rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-xs text-[#F6EFE6] focus:outline-none focus:border-[#E7A0B6]/60"
          >
            <option value="all" className="bg-[#171233]">All Decks</option>
            {decks.map((d) => (
              <option key={d.id} value={d.id} className="bg-[#171233]">
                {d.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowReplace((s) => !s)}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-medium transition-[background-color,border-color,color] ${
              showReplace
                ? "bg-[#3A2148] border-[#E7A0B6]/50 text-[#F3D7A1]"
                : "bg-white/[0.04] border-white/[0.08] text-[#F6EFE6]/80 hover:bg-white/[0.08]"
            }`}
          >
            <Replace className="w-3.5 h-3.5" />
            Find & Replace
          </button>

          <button
            type="button"
            onClick={onAddCard}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3.5 py-2 text-xs font-semibold hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Note
          </button>
        </div>

        {/* Syntax helper */}
        {showSyntax && (
          <div className="rounded-xl bg-[#0A0714]/80 border border-white/[0.08] px-3.5 py-2.5 text-[11px] text-[#F6EFE6]/70 flex flex-wrap gap-x-4 gap-y-1">
            <span><code className="text-[#F3D7A1]">deck:name</code> deck filter</span>
            <span><code className="text-[#F3D7A1]">tag:label</code> note tag</span>
            <span><code className="text-[#F3D7A1]">is:due / new / learning / review / suspended / buried / leech / marked</code></span>
            <span><code className="text-[#F3D7A1]">flag:1..7</code> flag color</span>
            <span><code className="text-[#F3D7A1]">prop:ivl&gt;=7</code> or <code className="text-[#F3D7A1]">prop:lapses&gt;=3</code></span>
            <span><code className="text-[#F3D7A1]">added:7</code> recent notes</span>
            <span><code className="text-[#F3D7A1]">OR</code> / <code className="text-[#F3D7A1]">-negate</code></span>
          </div>
        )}

        {/* Quick chips */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            {QUICK_FILTERS.map((f) => {
              const active = query.trim().toLowerCase() === f.query;
              return (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setQuery(f.query)}
                  className={`rounded-full px-2.5 py-1 text-[11px] font-medium border transition-[background-color,border-color,color] ${
                    active
                      ? "bg-[#3A2148] border-[#E7A0B6]/60 text-[#F3D7A1]"
                      : "bg-white/[0.03] border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6] hover:border-white/[0.16]"
                  }`}
                >
                  {f.label}
                </button>
              );
            })}
          </div>
          <span className="text-xs text-[#F6EFE6]/50 tabular-nums">
            {filteredRows.length} card{filteredRows.length === 1 ? "" : "s"}
          </span>
        </div>

        {/* Find & Replace Drawer */}
        {showReplace && (
          <div className="rounded-xl bg-[#0A0714]/80 border border-white/[0.08] p-3.5 space-y-2.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                value={findStr}
                onChange={(e) => setFindStr(e.target.value)}
                placeholder="Find..."
                className="rounded-xl bg-[#171233] border border-white/[0.08] px-3 py-1.5 text-xs text-[#F6EFE6]"
              />
              <input
                type="text"
                value={replaceStr}
                onChange={(e) => setReplaceStr(e.target.value)}
                placeholder="Replace with..."
                className="rounded-xl bg-[#171233] border border-white/[0.08] px-3 py-1.5 text-xs text-[#F6EFE6]"
              />
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-3 text-[#F6EFE6]/70">
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={useRegex}
                    onChange={(e) => setUseRegex(e.target.checked)}
                    className="accent-[#E7A0B6]"
                  />
                  Regex
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={caseSens}
                    onChange={(e) => setCaseSens(e.target.checked)}
                    className="accent-[#E7A0B6]"
                  />
                  Case sensitive
                </label>
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlySelectedScope}
                    onChange={(e) => setOnlySelectedScope(e.target.checked)}
                    className="accent-[#E7A0B6]"
                  />
                  Selected only ({selectedIds.size})
                </label>
              </div>
              <div className="flex items-center gap-2">
                {replacePreview.error ? (
                  <span className="text-[#C4786A]">{replacePreview.error}</span>
                ) : (
                  <span className="text-[#F6EFE6]/55 tabular-nums">
                    {replacePreview.count} match{replacePreview.count === 1 ? "" : "es"}
                  </span>
                )}
                <button
                  type="button"
                  onClick={handleApplyReplace}
                  disabled={!findStr || Boolean(replacePreview.error) || replacePreview.count === 0}
                  className="rounded-lg bg-[#E7A0B6] text-[#0A0714] px-3 py-1 text-xs font-semibold hover:opacity-90 disabled:opacity-40"
                >
                  Replace All
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && (
        <div className="rounded-2xl bg-[#3A2148] border border-[#E7A0B6]/35 px-4 py-3 flex flex-wrap items-center gap-2 text-xs">
          <span className="font-semibold text-[#F3D7A1] mr-1 tabular-nums">
            {selectedIds.size} selected
          </span>
          <button
            type="button"
            onClick={() => runCardTransform("Suspended", (c) => ({ ...c, queue: "suspended" }))}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2.5 py-1.5 text-[#F6EFE6] hover:bg-[#0A0714]"
          >
            <PauseCircle className="w-3.5 h-3.5" />
            Suspend
          </button>
          <button
            type="button"
            onClick={() =>
              runCardTransform("Unsuspended", (c) => ({
                ...c,
                queue: c.state === "new" ? "new" : c.state === "review" ? "review" : "learning",
              }))
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2.5 py-1.5 text-[#F6EFE6] hover:bg-[#0A0714]"
          >
            <PlayCircle className="w-3.5 h-3.5" />
            Unsuspend
          </button>
          <button
            type="button"
            onClick={() => runCardTransform("Buried", (c) => ({ ...c, queue: "buried_user" }))}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2.5 py-1.5 text-[#F6EFE6] hover:bg-[#0A0714]"
          >
            <EyeOff className="w-3.5 h-3.5" />
            Bury
          </button>
          <button
            type="button"
            onClick={() =>
              runCardTransform("Unburied", (c) => ({
                ...c,
                queue: c.state === "new" ? "new" : c.state === "review" ? "review" : "learning",
              }))
            }
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2.5 py-1.5 text-[#F6EFE6] hover:bg-[#0A0714]"
          >
            <Eye className="w-3.5 h-3.5" />
            Unbury
          </button>

          {/* Move deck */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2 py-1">
            <FolderInput className="w-3.5 h-3.5 text-[#F6EFE6]/60" />
            <select
              value={moveDeckId}
              onChange={(e) => handleBulkMoveDeck(e.target.value)}
              className="bg-transparent border-0 text-xs text-[#F6EFE6] focus:outline-none py-0.5"
              aria-label="Move selected cards to deck"
            >
              <option value="" className="bg-[#171233]">Move deck...</option>
              {decks
                .filter((d) => !d.isFiltered)
                .map((d) => (
                  <option key={d.id} value={d.id} className="bg-[#171233]">
                    {d.name}
                  </option>
                ))}
            </select>
          </div>

          {/* Add tag */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2 py-1">
            <Tag className="w-3.5 h-3.5 text-[#F6EFE6]/60" />
            <input
              type="text"
              value={addTagText}
              onChange={(e) => setAddTagText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") handleBulkAddTag();
              }}
              placeholder="Add tag..."
              className="w-20 bg-transparent border-0 text-xs text-[#F6EFE6] focus:outline-none py-0.5"
            />
            <button
              type="button"
              onClick={handleBulkAddTag}
              className="text-[#F3D7A1] hover:underline font-medium"
            >
              Apply
            </button>
          </div>

          {/* Flag picker */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2 py-1.5">
            <Flag className="w-3 h-3 text-[#F6EFE6]/60 mr-0.5" />
            {([0, 1, 2, 3, 4, 5, 6, 7] as const).map((f) => (
              <button
                key={f}
                type="button"
                title={f === 0 ? "Clear flag" : `Flag ${f}`}
                onClick={() => runCardTransform(`Flag ${f}`, (c) => ({ ...c, flag: f }))}
                className="w-3.5 h-3.5 rounded-full border border-white/[0.25] hover:scale-110 transition-transform"
                style={{
                  backgroundColor: f === 0 ? "transparent" : FLAG_COLORS[f],
                }}
              />
            ))}
          </div>

          {/* Set Due */}
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2 py-1">
            <CalendarClock className="w-3.5 h-3.5 text-[#F6EFE6]/60" />
            <input
              type="number"
              value={dueOffsetDays}
              onChange={(e) => setDueOffsetDays(e.target.value)}
              className="w-12 bg-transparent border-0 text-xs text-[#F6EFE6] focus:outline-none py-0.5 tabular-nums"
              aria-label="Due offset days"
            />
            <span className="text-[#F6EFE6]/45">d</span>
            <button
              type="button"
              onClick={handleSetDue}
              className="text-[#F3D7A1] hover:underline font-medium ml-1"
            >
              Set Due
            </button>
          </div>

          <button
            type="button"
            onClick={handleResetProgress}
            className="inline-flex items-center gap-1 rounded-lg bg-[#0A0714]/60 border border-white/[0.1] px-2.5 py-1.5 text-[#F6EFE6] hover:bg-[#0A0714]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset
          </button>

          {!confirmDelete ? (
            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-[#C4786A]/20 border border-[#C4786A]/45 px-2.5 py-1.5 text-[#C4786A] hover:bg-[#C4786A]/30"
            >
              <Trash2 className="w-3.5 h-3.5" />
              Delete
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 rounded-lg bg-[#C4786A]/25 border border-[#C4786A]/60 px-2.5 py-1">
              <span className="text-[#F6EFE6]">Delete {selectedIds.size}?</span>
              <button
                type="button"
                onClick={handleBulkDelete}
                className="font-semibold text-[#C4786A] hover:underline"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmDelete(false)}
                className="text-[#F6EFE6]/70 hover:text-[#F6EFE6]"
              >
                Cancel
              </button>
            </div>
          )}
        </div>
      )}

      {/* Sortable table */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-white/[0.08] bg-[#0A0714]/50 text-[#F6EFE6]/60">
                <th className="w-10 px-3 py-3">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAll}
                    aria-label="Select all visible cards"
                    className="accent-[#E7A0B6]"
                  />
                </th>
                {(
                  [
                    { key: "front", label: "Card Front" },
                    { key: "deck", label: "Deck" },
                    { key: "state", label: "State" },
                    { key: "due", label: "Due" },
                    { key: "interval", label: "Interval" },
                    { key: "ease", label: "Ease" },
                    { key: "lapses", label: "Lapses" },
                    { key: "flag", label: "Flag" },
                  ] as const
                ).map((col) => (
                  <th key={col.key} className="px-3 py-3 font-medium whitespace-nowrap">
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex items-center gap-1 hover:text-[#F6EFE6] transition-colors"
                    >
                      {col.label}
                      <ArrowUpDown
                        className={`w-3 h-3 ${
                          sortKey === col.key ? "text-[#F3D7A1]" : "opacity-40"
                        }`}
                      />
                    </button>
                  </th>
                ))}
                <th className="w-12 px-3 py-3 text-right font-medium">Edit</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.05]">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={10} className="px-4 py-12 text-center text-[#F6EFE6]/50">
                    No cards match this filter.
                  </td>
                </tr>
              ) : (
                filteredRows.slice(0, 500).map(({ card, note, deck, frontText }) => {
                  const isSel = selectedIds.has(card.id);
                  const stateTone =
                    card.queue === "suspended"
                      ? "bg-[#C4786A]/15 text-[#C4786A]"
                      : card.queue === "buried_sibling" || card.queue === "buried_user"
                        ? "bg-white/[0.06] text-[#F6EFE6]/55"
                        : card.state === "new"
                          ? "bg-[#7BB3E8]/15 text-[#7BB3E8]"
                          : card.state === "review"
                            ? "bg-[#8CC8A2]/15 text-[#8CC8A2]"
                            : "bg-[#C4786A]/15 text-[#C4786A]";
                  return (
                    <tr
                      key={card.id}
                      className={`transition-colors ${
                        isSel ? "bg-[#3A2148]/55" : "hover:bg-white/[0.025]"
                      }`}
                    >
                      <td className="px-3 py-2.5">
                        <input
                          type="checkbox"
                          checked={isSel}
                          onChange={() => toggleSelect(card.id)}
                          aria-label={`Select card ${frontText}`}
                          className="accent-[#E7A0B6]"
                        />
                      </td>
                      <td className="px-3 py-2.5 max-w-[280px]">
                        <div className="truncate text-[#F6EFE6] font-medium">
                          {frontText}
                        </div>
                        {note.tags.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-1">
                            {note.tags.slice(0, 3).map((t) => (
                              <span
                                key={t}
                                className="rounded bg-white/[0.05] px-1.5 py-0.5 text-[10px] text-[#F6EFE6]/55"
                              >
                                {t}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-[#F6EFE6]/70 whitespace-nowrap max-w-[160px] truncate">
                        {deck.name}
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium capitalize ${stateTone}`}>
                          {card.queue === "suspended"
                            ? "suspended"
                            : card.queue === "buried_sibling" || card.queue === "buried_user"
                              ? "buried"
                              : card.state}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-[#F6EFE6]/75 whitespace-nowrap tabular-nums">
                        {formatDueLabel(card)}
                      </td>
                      <td className="px-3 py-2.5 text-[#F6EFE6]/75 whitespace-nowrap tabular-nums">
                        {card.interval > 0 ? formatInterval(card.interval) : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-[#F6EFE6]/75 whitespace-nowrap tabular-nums">
                        {Math.round((card.ease || 2.5) * 100)}%
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap tabular-nums">
                        <span className={card.lapses >= 5 ? "text-[#C4786A] font-semibold" : "text-[#F6EFE6]/70"}>
                          {card.lapses}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 whitespace-nowrap">
                        {card.flag > 0 ? (
                          <span
                            className="inline-block w-3 h-3 rounded-full"
                            style={{ backgroundColor: FLAG_COLORS[card.flag] }}
                            title={`Flag ${card.flag}`}
                          />
                        ) : (
                          <span className="text-[#F6EFE6]/25">—</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => onEditNote(note, deck.id)}
                          aria-label="Edit note"
                          className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F3D7A1] hover:bg-white/[0.06]"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredRows.length > 500 && (
          <div className="px-4 py-2 text-[11px] text-[#F6EFE6]/45 border-t border-white/[0.06] tabular-nums">
            Showing first 500 of {filteredRows.length} cards. Narrow your search to see more.
          </div>
        )}
      </div>
    </div>
  );
}
