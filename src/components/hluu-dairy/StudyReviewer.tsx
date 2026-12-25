"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Flag,
  Bookmark,
  EyeOff,
  PauseCircle,
  Info,
  Volume2,
  Pencil,
  SlidersHorizontal,
  PenTool,
  Eraser,
  Trash2,
  RotateCcw,
  CheckCircle2,
  XCircle,
  Sparkles,
  HelpCircle,
  X,
  Eye,
  Clock,
} from "lucide-react";
import type {
  Card,
  Deck,
  DeckOptionsPreset,
  HluuDairySettings,
  MediaItem,
  Note,
  NoteType,
  QueueCounts,
  Rating,
} from "@/lib/hluu-dairy/types";
import { FLAG_COLORS } from "@/lib/hluu-dairy/types";
import {
  computeAnswerDiff,
  renderTemplate,
  stripHtml,
} from "@/lib/hluu-dairy/parsers";
import {
  formatInterval,
  fsrsRetrievability,
  previewCardIntervals,
} from "@/lib/hluu-dairy/schedulers";

export interface StudyReviewerProps {
  deck: Deck | null;
  queue: Card[];
  counts: QueueCounts;
  allCards: Card[];
  notes: Note[];
  noteTypes: NoteType[];
  mediaItems: MediaItem[];
  preset: DeckOptionsPreset;
  settings: HluuDairySettings;
  canUndo: boolean;
  canRedo: boolean;
  onRate: (card: Card, rating: Rating, durationMs: number, isCram: boolean) => void;
  onUndo: () => void;
  onRedo: () => void;
  onUpdateCard: (card: Card, label?: string) => void;
  onBurySiblings: (card: Card) => void;
  onEditNote: (note: Note, deckId: string) => void;
  onOpenOptions: () => void;
  onBackToDecks: () => void;
  onNotify?: (message: string, tone?: "info" | "success" | "warn") => void;
}

const RATING_META: { rating: Rating; label: string; color: string; bg: string }[] = [
  { rating: 1, label: "Again", color: "#C4786A", bg: "bg-[#C4786A]/15 border-[#C4786A]/45 hover:bg-[#C4786A]/25" },
  { rating: 2, label: "Hard", color: "#E5B27A", bg: "bg-[#E5B27A]/15 border-[#E5B27A]/40 hover:bg-[#E5B27A]/25" },
  { rating: 3, label: "Good", color: "#8CC8A2", bg: "bg-[#8CC8A2]/15 border-[#8CC8A2]/45 hover:bg-[#8CC8A2]/25" },
  { rating: 4, label: "Easy", color: "#7BB3E8", bg: "bg-[#7BB3E8]/15 border-[#7BB3E8]/45 hover:bg-[#7BB3E8]/25" },
];

type Stroke = {
  color: string;
  size: number;
  erase: boolean;
  points: { x: number; y: number }[];
};

export default function StudyReviewer({
  deck,
  queue,
  counts,
  allCards,
  notes,
  noteTypes,
  mediaItems,
  preset,
  settings,
  canUndo,
  canRedo,
  onRate,
  onUndo,
  onRedo,
  onUpdateCard,
  onBurySiblings,
  onEditNote,
  onOpenOptions,
  onBackToDecks,
  onNotify,
}: StudyReviewerProps) {
  const [studyMode, setStudyMode] = useState<"review" | "quiz">("review");
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [typedState, setTypedState] = useState<{ cardId: string; text: string }>({
    cardId: "",
    text: "",
  });
  const [elapsedSec, setElapsedSec] = useState(0);
  const [showInfo, setShowInfo] = useState(false);
  const [flagMenuCardId, setFlagMenuCardId] = useState<string | null>(null);
  const [peekCardId, setPeekCardId] = useState<string | null>(null);
  const [quizIndex, setQuizIndex] = useState(0);
  const [quizState, setQuizState] = useState<{ cardId: string; choice: string | null }>({
    cardId: "",
    choice: null,
  });
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Whiteboard state
  const [whiteboardOpen, setWhiteboardOpen] = useState(false);
  const [wbTool, setWbTool] = useState<"pen" | "eraser">("pen");
  const [wbColor, setWbColor] = useState<string>("#F6EFE6");
  const [strokesState, setStrokesState] = useState<{ cardId: string; strokes: Stroke[] }>({
    cardId: "",
    strokes: [],
  });
  const drawingRef = useRef<Stroke | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const canvasWrapRef = useRef<HTMLDivElement | null>(null);

  // Swipe gesture state
  const swipeStartRef = useRef<{ x: number; y: number } | null>(null);
  const [swipeDelta, setSwipeDelta] = useState<{ x: number; y: number }>({ x: 0, y: 0 });

  const cardStartRef = useRef<number>(0);
  const autoFlipFiredRef = useRef<string | null>(null);
  const autoRateFiredRef = useRef<string | null>(null);
  const typeInputRef = useRef<HTMLInputElement | null>(null);

  const noteMap = useMemo(() => new Map(notes.map((n) => [n.id, n] as const)), [notes]);
  const ntMap = useMemo(() => new Map(noteTypes.map((nt) => [nt.id, nt] as const)), [noteTypes]);
  const mediaLookup = useMemo(() => {
    const map = new Map<string, string>();
    for (const m of mediaItems) {
      map.set(m.filename, m.dataUrl);
      map.set(m.id, m.dataUrl);
    }
    return (filename: string) => map.get(filename);
  }, [mediaItems]);

  const cramDeckCards = useMemo(() => {
    if (!deck) return [];
    return allCards.filter((c) => c.deckId === deck.id && c.queue !== "suspended");
  }, [allCards, deck]);

  const currentCard: Card | null =
    studyMode === "quiz"
      ? cramDeckCards.length > 0
        ? cramDeckCards[quizIndex % cramDeckCards.length]
        : null
      : queue[0] ?? null;

  const currentCardId = currentCard?.id ?? "";
  const showAnswer = Boolean(currentCard && revealedCardId === currentCard.id);
  const typedAnswer = typedState.cardId === currentCardId ? typedState.text : "";
  const showFlagMenu = Boolean(currentCard && flagMenuCardId === currentCard.id);
  const peekAllOcclusion = Boolean(currentCard && peekCardId === currentCard.id);
  const quizChoice = quizState.cardId === currentCardId ? quizState.choice : null;
  const strokes = useMemo(
    () => (strokesState.cardId === currentCardId ? strokesState.strokes : []),
    [strokesState, currentCardId]
  );

  const setShowAnswer = useCallback(
    (next: boolean) => {
      setRevealedCardId(next && currentCardId ? currentCardId : null);
    },
    [currentCardId]
  );

  const setTypedAnswer = useCallback(
    (text: string) => {
      setTypedState({ cardId: currentCardId, text });
    },
    [currentCardId]
  );

  const setShowFlagMenu = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      setFlagMenuCardId((prev) => {
        const cur = Boolean(currentCardId && prev === currentCardId);
        const next = typeof updater === "function" ? updater(cur) : updater;
        return next && currentCardId ? currentCardId : null;
      });
    },
    [currentCardId]
  );

  const setPeekAllOcclusion = useCallback(
    (updater: boolean | ((prev: boolean) => boolean)) => {
      setPeekCardId((prev) => {
        const cur = Boolean(currentCardId && prev === currentCardId);
        const next = typeof updater === "function" ? updater(cur) : updater;
        return next && currentCardId ? currentCardId : null;
      });
    },
    [currentCardId]
  );

  const setQuizChoice = useCallback(
    (choice: string | null) => {
      setQuizState({ cardId: currentCardId, choice });
    },
    [currentCardId]
  );

  const setStrokes = useCallback(
    (updater: Stroke[] | ((prev: Stroke[]) => Stroke[])) => {
      setStrokesState((prev) => {
        const cur = prev.cardId === currentCardId ? prev.strokes : [];
        const next = typeof updater === "function" ? updater(cur) : updater;
        return { cardId: currentCardId, strokes: next };
      });
    },
    [currentCardId]
  );

  const currentNote = currentCard ? noteMap.get(currentCard.noteId) ?? null : null;
  const currentNoteType = currentNote ? ntMap.get(currentNote.noteTypeId) ?? null : null;
  const activeTemplate = useMemo(() => {
    if (!currentCard || !currentNoteType) return null;
    return (
      currentNoteType.templates.find((t) => t.id === currentCard.templateId) ??
      currentNoteType.templates[0] ??
      null
    );
  }, [currentCard, currentNoteType]);

  const isTypeAnswer = useMemo(() => {
    if (!activeTemplate) return false;
    return /\{\{type:[^}]+\}\}/.test(activeTemplate.qfmt) || currentNoteType?.kind === "type_answer";
  }, [activeTemplate, currentNoteType]);

  const typeFieldName = useMemo(() => {
    if (!activeTemplate) return "Back";
    const m = /\{\{type:([^}]+)\}\}/.exec(activeTemplate.qfmt);
    if (m) return m[1].trim();
    return currentNoteType?.fields[1]?.name ?? "Back";
  }, [activeTemplate, currentNoteType]);

  const expectedTypeText = useMemo(() => {
    if (!isTypeAnswer || !currentNote) return "";
    return stripHtml(currentNote.fields[typeFieldName] ?? "").trim();
  }, [isTypeAnswer, currentNote, typeFieldName]);

  const typeDiff = useMemo(() => {
    if (!isTypeAnswer || !showAnswer || !expectedTypeText) return null;
    return computeAnswerDiff(expectedTypeText, typedAnswer);
  }, [isTypeAnswer, showAnswer, expectedTypeText, typedAnswer]);

  const renderedFront = useMemo(() => {
    if (!activeTemplate || !currentNote) return "";
    const clozeOrd = activeTemplate.isCloze ? Math.max(1, currentCard?.ord ?? 1) : undefined;
    return renderTemplate(activeTemplate.qfmt, currentNote.fields, {
      side: "front",
      clozeOrd,
      mediaLookup,
    });
  }, [activeTemplate, currentNote, currentCard, mediaLookup]);

  const renderedBack = useMemo(() => {
    if (!activeTemplate || !currentNote) return "";
    const clozeOrd = activeTemplate.isCloze ? Math.max(1, currentCard?.ord ?? 1) : undefined;
    return renderTemplate(activeTemplate.afmt, currentNote.fields, {
      side: "back",
      clozeOrd,
      frontSideHtml: renderedFront,
      mediaLookup,
    });
  }, [activeTemplate, currentNote, currentCard, renderedFront, mediaLookup]);

  const previews = useMemo(() => {
    if (!currentCard) return null;
    return previewCardIntervals(currentCard, preset, nowMs);
  }, [currentCard, preset, nowMs]);

  const quizOptions = useMemo(() => {
    if (studyMode !== "quiz" || !currentCard || !currentNote || !currentNoteType) return [];
    const answerField =
      currentNoteType.fields[1]?.name ?? currentNoteType.fields[0]?.name ?? "Back";
    const correctRaw =
      currentNoteType.kind === "image_occlusion"
        ? currentNote.occlusion?.rects[currentCard.ord]?.label ||
          currentNote.fields[answerField] ||
          "Target"
        : currentNote.fields[answerField] ?? currentNote.fields[currentNoteType.fields[0]?.name ?? ""] ?? "";
    const correctText = stripHtml(correctRaw).trim() || "Answer";

    const pool: string[] = [];
    for (const c of cramDeckCards) {
      if (c.id === currentCard.id) continue;
      const n = noteMap.get(c.noteId);
      if (!n) continue;
      const nt = ntMap.get(n.noteTypeId);
      const fld = nt?.fields[1]?.name ?? nt?.fields[0]?.name ?? "Back";
      const val =
        nt?.kind === "image_occlusion"
          ? n.occlusion?.rects[c.ord]?.label || n.fields[fld] || ""
          : n.fields[fld] ?? "";
      const clean = stripHtml(val).trim();
      if (clean && clean !== correctText && !pool.includes(clean)) {
        pool.push(clean);
      }
    }
    // Fall back to global notes if deck is small
    if (pool.length < 3) {
      for (const n of notes) {
        if (n.id === currentNote.id) continue;
        const vals = Object.values(n.fields);
        const clean = stripHtml(vals[1] ?? vals[0] ?? "").trim();
        if (clean && clean !== correctText && !pool.includes(clean)) {
          pool.push(clean);
        }
        if (pool.length >= 6) break;
      }
    }
    // Deterministic shuffle per card
    const hash = (s: string) => {
      let h = 2166136261;
      for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
      }
      return h >>> 0;
    };
    const distractors = pool
      .sort((a, b) => hash(currentCard.id + a) - hash(currentCard.id + b))
      .slice(0, 3);
    const items = [correctText, ...distractors].map((text) => ({
      text,
      correct: text === correctText,
    }));
    return items.sort((a, b) => hash(b.text + currentCard.id) - hash(a.text + currentCard.id));
  }, [studyMode, currentCard, currentNote, currentNoteType, cramDeckCards, noteMap, ntMap, notes]);

  // Reset per-card non-state refs & focus when card changes
  useEffect(() => {
    cardStartRef.current = Date.now();
    autoFlipFiredRef.current = null;
    autoRateFiredRef.current = null;
    if (isTypeAnswer && studyMode === "review") {
      requestAnimationFrame(() => typeInputRef.current?.focus());
    }
  }, [currentCard?.id, isTypeAnswer, studyMode]);

  const speakCurrent = useCallback(() => {
    if (typeof window === "undefined" || !("speechSynthesis" in window) || !currentNote) return;
    window.speechSynthesis.cancel();
    const raw = showAnswer ? renderedBack : renderedFront;
    const text = stripHtml(raw).replace(/\s+/g, " ").trim();
    if (!text) return;
    const utt = new SpeechSynthesisUtterance(text);
    utt.lang = settings.ttsLang || "en-US";
    utt.rate = settings.ttsRate || 1.0;
    window.speechSynthesis.speak(utt);
  }, [currentNote, showAnswer, renderedBack, renderedFront, settings.ttsLang, settings.ttsRate]);

  // Auto-play audio
  useEffect(() => {
    if (preset.autoPlayAudio && currentCard) {
      speakCurrent();
    }
  }, [currentCard, preset.autoPlayAudio, speakCurrent]);

  const handleRate = useCallback(
    (rating: Rating) => {
      if (!currentCard) return;
      const now = Date.now();
      const durationMs = Math.max(0, now - (cardStartRef.current || now));
      setNowMs(now);
      setElapsedSec(0);
      if (studyMode === "quiz") {
        onRate(currentCard, rating, durationMs, true);
        setQuizIndex((i) => i + 1);
      } else {
        onRate(currentCard, rating, durationMs, false);
      }
      setRevealedCardId(null);
    },
    [currentCard, studyMode, onRate]
  );

  // Elapsed timer + Speed Focus auto-flip / auto-rate
  useEffect(() => {
    if (!currentCard || studyMode !== "review") return;
    const id = window.setInterval(() => {
      const now = Date.now();
      if (!cardStartRef.current) cardStartRef.current = now;
      const sec = Math.floor((now - cardStartRef.current) / 1000);
      setElapsedSec(sec);
      setNowMs(now);
      if (
        preset.speedFocusFlipSec > 0 &&
        !showAnswer &&
        sec >= preset.speedFocusFlipSec &&
        autoFlipFiredRef.current !== currentCard.id
      ) {
        autoFlipFiredRef.current = currentCard.id;
        setShowAnswer(true);
      }
      if (
        preset.speedFocusAutoRate &&
        preset.speedFocusFlipSec > 0 &&
        showAnswer &&
        sec >= preset.speedFocusFlipSec + 8 &&
        autoRateFiredRef.current !== currentCard.id
      ) {
        autoRateFiredRef.current = currentCard.id;
        handleRate(1);
      }
    }, 500);
    return () => window.clearInterval(id);
  }, [
    currentCard,
    studyMode,
    showAnswer,
    preset.speedFocusFlipSec,
    preset.speedFocusAutoRate,
    handleRate,
    setShowAnswer,
  ]);

  // Redraw whiteboard strokes
  const redrawWhiteboard = useCallback(() => {
    const canvas = canvasRef.current;
    const wrap = canvasWrapRef.current;
    if (!canvas || !wrap) return;
    const rect = wrap.getBoundingClientRect();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.max(1, Math.round(rect.width * dpr));
    const targetH = Math.max(1, Math.round(rect.height * dpr));
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    for (const s of strokes) {
      if (s.points.length === 0) continue;
      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.lineWidth = s.size;
      if (s.erase) {
        ctx.globalCompositeOperation = "destination-out";
        ctx.strokeStyle = "rgba(0,0,0,1)";
      } else {
        ctx.globalCompositeOperation = "source-over";
        ctx.strokeStyle = s.color;
      }
      ctx.beginPath();
      ctx.moveTo(s.points[0].x, s.points[0].y);
      for (let i = 1; i < s.points.length; i++) {
        ctx.lineTo(s.points[i].x, s.points[i].y);
      }
      if (s.points.length === 1) {
        ctx.lineTo(s.points[0].x + 0.1, s.points[0].y + 0.1);
      }
      ctx.stroke();
      ctx.restore();
    }
  }, [strokes]);

  useEffect(() => {
    if (!whiteboardOpen) return;
    redrawWhiteboard();
    const onResize = () => redrawWhiteboard();
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [whiteboardOpen, redrawWhiteboard]);

  // Keyboard shortcuts
  useEffect(() => {
    if (!settings.enableShortcuts) return;
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const inInput =
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        if (inInput) return;
        e.preventDefault();
        if (e.shiftKey) onRedo();
        else onUndo();
        return;
      }
      if (inInput) {
        if (e.key === "Enter" && !showAnswer && isTypeAnswer) {
          e.preventDefault();
          setShowAnswer(true);
        }
        return;
      }
      if (showInfo) {
        if (e.key === "Escape") setShowInfo(false);
        return;
      }
      if (!currentCard) return;

      if (studyMode === "quiz") {
        if (["1", "2", "3", "4"].includes(e.key) && !quizChoice) {
          const opt = quizOptions[Number(e.key) - 1];
          if (opt) {
            e.preventDefault();
            setQuizChoice(opt.text);
          }
        } else if ((e.key === " " || e.key === "Enter") && quizChoice) {
          e.preventDefault();
          const chosen = quizOptions.find((o) => o.text === quizChoice);
          handleRate(chosen?.correct ? 3 : 1);
        }
        return;
      }

      if ((e.key === " " || e.key === "Enter") && !showAnswer) {
        e.preventDefault();
        setShowAnswer(true);
      } else if (showAnswer && ["1", "2", "3", "4"].includes(e.key)) {
        e.preventDefault();
        handleRate(Number(e.key) as Rating);
      } else if (e.key === "e" && currentNote) {
        e.preventDefault();
        onEditNote(currentNote, currentCard.deckId);
      } else if (e.key === "s") {
        e.preventDefault();
        onUpdateCard({ ...currentCard, queue: "suspended" }, "Suspend");
        onNotify?.("Card suspended.", "info");
      } else if (e.key === "@") {
        e.preventDefault();
        onUpdateCard({ ...currentCard, queue: "buried_user" }, "Bury card");
        onNotify?.("Card buried until tomorrow.", "info");
      } else if (e.key === "b") {
        e.preventDefault();
        onBurySiblings(currentCard);
        onNotify?.("Siblings buried.", "info");
      } else if (e.key === "i") {
        e.preventDefault();
        setShowInfo((v) => !v);
      } else if (e.key === "r") {
        e.preventDefault();
        speakCurrent();
      } else if (e.key === "m") {
        e.preventDefault();
        onUpdateCard({ ...currentCard, marked: !currentCard.marked }, "Mark");
      } else if (e.key === "w") {
        e.preventDefault();
        setWhiteboardOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [
    settings.enableShortcuts,
    showAnswer,
    showInfo,
    currentCard,
    currentNote,
    studyMode,
    quizChoice,
    quizOptions,
    isTypeAnswer,
    handleRate,
    onUndo,
    onRedo,
    onEditNote,
    onUpdateCard,
    onBurySiblings,
    onNotify,
    speakCurrent,
    setShowAnswer,
  ]);

  // Whiteboard pointer handlers
  const handleWbDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    e.currentTarget.setPointerCapture(e.pointerId);
    const stroke: Stroke = {
      color: wbColor,
      size: wbTool === "eraser" ? 20 : 2.5,
      erase: wbTool === "eraser",
      points: [{ x: e.clientX - rect.left, y: e.clientY - rect.top }],
    };
    drawingRef.current = stroke;
    setStrokes((prev) => [...prev, stroke]);
  };

  const handleWbMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!drawingRef.current) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const pt = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    drawingRef.current.points.push(pt);
    redrawWhiteboard();
  };

  const handleWbUp = () => {
    drawingRef.current = null;
  };

  // Swipe handlers for mobile rating
  const handleCardTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!settings.swipeMode || whiteboardOpen || !showAnswer || studyMode !== "review") return;
    const t = e.touches[0];
    swipeStartRef.current = { x: t.clientX, y: t.clientY };
  };

  const handleCardTouchMove = (e: React.TouchEvent<HTMLDivElement>) => {
    if (!swipeStartRef.current) return;
    const t = e.touches[0];
    setSwipeDelta({
      x: t.clientX - swipeStartRef.current.x,
      y: t.clientY - swipeStartRef.current.y,
    });
  };

  const handleCardTouchEnd = () => {
    if (!swipeStartRef.current) return;
    const { x, y } = swipeDelta;
    const thresh = 72;
    if (Math.abs(x) > Math.abs(y)) {
      if (x < -thresh) handleRate(1);
      else if (x > thresh) handleRate(3);
    } else {
      if (y < -thresh) handleRate(4);
      else if (y > thresh) handleRate(2);
    }
    swipeStartRef.current = null;
    setSwipeDelta({ x: 0, y: 0 });
  };

  const speedAlertActive =
    preset.speedFocusAlertSec > 0 && elapsedSec >= preset.speedFocusAlertSec && !showAnswer;

  const isOcclusionCard =
    currentNoteType?.kind === "image_occlusion" && Boolean(currentNote?.occlusion?.imageDataUrl);

  const retrievabilityNow = useMemo(() => {
    if (!currentCard || currentCard.state === "new") return null;
    const s = currentCard.fsrs.stability || currentCard.interval || 1;
    const elapsed = currentCard.fsrs.lastReview
      ? Math.max(0, (nowMs - currentCard.fsrs.lastReview) / 86_400_000)
      : currentCard.fsrs.elapsedDays;
    return fsrsRetrievability(elapsed, s);
  }, [currentCard, nowMs]);

  return (
    <div className="space-y-4 max-w-3xl mx-auto">
      {/* Study Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#171233] border border-white/[0.08] px-3.5 py-2.5">
        <div className="flex items-center gap-2 min-w-0">
          <button
            type="button"
            onClick={onBackToDecks}
            className="inline-flex items-center gap-1 rounded-xl border border-white/[0.08] px-2.5 py-1.5 text-xs text-[#F6EFE6]/80 hover:bg-white/[0.06]"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Decks
          </button>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#F6EFE6] truncate max-w-[160px] sm:max-w-[240px]">
              {deck?.name ?? "Study"}
            </div>
            {settings.showRemaining && studyMode === "review" && (
              <div className="flex items-center gap-2 text-[11px] font-medium tabular-nums">
                <span className="text-[#7BB3E8]">{counts.newCount}</span>
                <span className="text-[#C4786A]">{counts.learningCount}</span>
                <span className="text-[#8CC8A2]">{counts.reviewCount}</span>
              </div>
            )}
          </div>
        </div>

        <div className="flex items-center gap-1">
          {settings.showTimer && currentCard && (
            <span
              className={`inline-flex items-center gap-1 rounded-lg px-2 py-1 text-[11px] tabular-nums mr-1 ${
                speedAlertActive
                  ? "bg-[#C4786A]/25 text-[#C4786A] font-semibold"
                  : "text-[#F6EFE6]/55"
              }`}
            >
              <Clock className="w-3 h-3" />
              {elapsedSec}s
            </span>
          )}

          {/* Review vs Quiz Cram */}
          <button
            type="button"
            onClick={() => setStudyMode((m) => (m === "review" ? "quiz" : "review"))}
            className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-medium border transition-[background-color,border-color,color] ${
              studyMode === "quiz"
                ? "bg-[#3A2148] border-[#E7A0B6]/50 text-[#F3D7A1]"
                : "bg-white/[0.03] border-white/[0.08] text-[#F6EFE6]/70 hover:text-[#F6EFE6]"
            }`}
            title="Toggle Quiz Multiple-Choice Cram Mode"
          >
            <HelpCircle className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">{studyMode === "quiz" ? "Quiz" : "Cram"}</span>
          </button>

          <button
            type="button"
            onClick={() => setWhiteboardOpen((v) => !v)}
            title="Toggle whiteboard (w)"
            className={`p-1.5 rounded-xl border ${
              whiteboardOpen
                ? "bg-[#3A2148] border-[#E7A0B6]/50 text-[#F3D7A1]"
                : "border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
            }`}
          >
            <PenTool className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={speakCurrent}
            title="Read aloud (r)"
            className="p-1.5 rounded-xl border border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
          >
            <Volume2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onUndo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            className="p-1.5 rounded-xl border border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6] disabled:opacity-35"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onRedo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            className="p-1.5 rounded-xl border border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6] disabled:opacity-35"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onOpenOptions}
            title="Deck options"
            className="p-1.5 rounded-xl border border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Empty / Caught Up State */}
      {!currentCard || !currentNote || !currentNoteType ? (
        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-[#3A2148] border border-white/[0.08] mx-auto flex items-center justify-center">
            <Sparkles className="w-5 h-5 text-[#F3D7A1]" />
          </div>
          <div>
            <h3 className="text-lg font-semibold text-[#F6EFE6]">
              All caught up for today
            </h3>
            <p className="text-sm text-[#F6EFE6]/55 mt-1 max-w-sm mx-auto">
              Every due card in {deck?.name ?? "this deck"} is complete. Rest lets consolidation lock it in.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={onBackToDecks}
              className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-2 text-xs font-semibold hover:opacity-90"
            >
              Back to Decks
            </button>
            {cramDeckCards.length > 0 && (
              <button
                type="button"
                onClick={() => setStudyMode("quiz")}
                className="rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 py-2 text-xs font-medium text-[#F3D7A1] hover:bg-[#3A2148]"
              >
                Practice Quiz Cram Mode
              </button>
            )}
          </div>
        </div>
      ) : (
        <>
          {/* Quick card metadata & action strip */}
          <div className="flex items-center justify-between gap-2 px-1">
            <div className="flex items-center gap-1.5 text-[11px] text-[#F6EFE6]/50">
              <span className="rounded-md bg-white/[0.05] px-2 py-0.5 text-[#F6EFE6]/70">
                {currentNoteType.name}
              </span>
              {currentCard.flag > 0 && (
                <span
                  className="w-2.5 h-2.5 rounded-full"
                  style={{ backgroundColor: FLAG_COLORS[currentCard.flag] }}
                />
              )}
              {currentCard.marked && (
                <Bookmark className="w-3.5 h-3.5 text-[#F3D7A1] fill-[#F3D7A1]" />
              )}
              {studyMode === "quiz" && (
                <span className="rounded-md bg-[#3A2148] px-2 py-0.5 text-[#F3D7A1]">
                  Cram Quiz (does not alter schedule)
                </span>
              )}
            </div>

            <div className="relative flex items-center gap-1">
              <button
                type="button"
                onClick={() => setShowFlagMenu((s) => !s)}
                title="Flag card"
                className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F6EFE6] hover:bg-white/[0.05]"
              >
                <Flag className="w-3.5 h-3.5" />
              </button>
              {showFlagMenu && (
                <div className="absolute right-0 top-8 z-20 flex items-center gap-1.5 rounded-xl bg-[#171233] border border-white/[0.12] px-2.5 py-2 shadow-xl">
                  {([0, 1, 2, 3, 4, 5, 6, 7] as const).map((f) => (
                    <button
                      key={f}
                      type="button"
                      onClick={() => {
                        onUpdateCard({ ...currentCard, flag: f }, `Flag ${f}`);
                        setShowFlagMenu(false);
                      }}
                      title={f === 0 ? "Clear flag" : `Flag ${f}`}
                      className={`w-4 h-4 rounded-full border ${
                        currentCard.flag === f ? "border-[#F6EFE6] scale-110" : "border-white/[0.25]"
                      }`}
                      style={{ backgroundColor: f === 0 ? "transparent" : FLAG_COLORS[f] }}
                    />
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() =>
                  onUpdateCard({ ...currentCard, marked: !currentCard.marked }, "Mark")
                }
                title="Mark (m)"
                className={`p-1.5 rounded-lg hover:bg-white/[0.05] ${
                  currentCard.marked ? "text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
                }`}
              >
                <Bookmark className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onEditNote(currentNote, currentCard.deckId)}
                title="Edit (e)"
                className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F6EFE6] hover:bg-white/[0.05]"
              >
                <Pencil className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateCard({ ...currentCard, queue: "buried_user" }, "Bury");
                  onNotify?.("Card buried until tomorrow.", "info");
                }}
                title="Bury card (@)"
                className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F6EFE6] hover:bg-white/[0.05]"
              >
                <EyeOff className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => {
                  onUpdateCard({ ...currentCard, queue: "suspended" }, "Suspend");
                  onNotify?.("Card suspended.", "info");
                }}
                title="Suspend card (s)"
                className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#C4786A] hover:bg-white/[0.05]"
              >
                <PauseCircle className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setShowInfo(true)}
                title="Card info (i)"
                className="p-1.5 rounded-lg text-[#F6EFE6]/55 hover:text-[#F3D7A1] hover:bg-white/[0.05]"
              >
                <Info className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Main Card Stage */}
          <div
            ref={canvasWrapRef}
            onTouchStart={handleCardTouchStart}
            onTouchMove={handleCardTouchMove}
            onTouchEnd={handleCardTouchEnd}
            onClick={() => {
              if (studyMode === "review" && !showAnswer && !whiteboardOpen && !isTypeAnswer) {
                setShowAnswer(true);
              }
            }}
            style={
              swipeDelta.x !== 0 || swipeDelta.y !== 0
                ? {
                    transform: `translate3d(${swipeDelta.x * 0.35}px, ${swipeDelta.y * 0.25}px, 0) rotate(${swipeDelta.x * 0.025}deg)`,
                  }
                : undefined
            }
            className={`relative min-h-[340px] rounded-2xl bg-[#171233] border p-6 sm:p-10 flex flex-col items-center justify-center text-center transition-[border-color,transform] duration-200 motion-reduce:transition-none select-text ${
              speedAlertActive
                ? "border-[#C4786A]/70"
                : "border-white/[0.08]"
            } ${studyMode === "review" && !showAnswer && !isTypeAnswer ? "cursor-pointer" : ""}`}
          >
            {/* Card HTML */}
            <div
              className="w-full max-w-xl text-base sm:text-xl text-[#F6EFE6] leading-relaxed break-words [&_hr]:my-6 [&_hr]:border-white/[0.12] [&_img]:max-h-72 [&_img]:mx-auto [&_img]:rounded-xl [&_.hd-cloze-blank]:rounded-md [&_.hd-cloze-blank]:bg-[#3A2148] [&_.hd-cloze-blank]:px-2.5 [&_.hd-cloze-blank]:py-0.5 [&_.hd-cloze-blank]:text-[#F3D7A1] [&_.hd-cloze-blank]:font-semibold [&_.hd-cloze-reveal]:rounded-md [&_.hd-cloze-reveal]:bg-[#E7A0B6]/20 [&_.hd-cloze-reveal]:px-2 [&_.hd-cloze-reveal]:text-[#E7A0B6] [&_.hd-cloze-reveal]:font-semibold [&_.hd-type-target]:hidden [&_.hd-type-expected]:hidden"
              dangerouslySetInnerHTML={{
                __html: showAnswer || studyMode === "quiz" ? (studyMode === "quiz" && !quizChoice ? renderedFront : renderedBack) : renderedFront,
              }}
            />

            {/* Image Occlusion Viewer */}
            {isOcclusionCard && currentNote.occlusion && (
              <div className="mt-6 w-full max-w-md space-y-2">
                <div className="relative rounded-xl overflow-hidden border border-white/[0.1] bg-[#0A0714]">
                  <img
                    src={currentNote.occlusion.imageDataUrl}
                    alt="Occlusion card"
                    className="w-full h-auto block"
                    draggable={false}
                  />
                  {currentNote.occlusion.rects.map((rect, idx) => {
                    const isTarget = idx === currentCard.ord;
                    const revealed = showAnswer || Boolean(quizChoice) || peekAllOcclusion;
                    const shouldCover =
                      !revealed &&
                      (currentNote.occlusion!.mode === "hide_all_guess_one" || isTarget);
                    if (!shouldCover) {
                      if (isTarget && revealed) {
                        return (
                          <div
                            key={rect.id}
                            style={{
                              left: `${rect.x * 100}%`,
                              top: `${rect.y * 100}%`,
                              width: `${rect.w * 100}%`,
                              height: `${rect.h * 100}%`,
                            }}
                            className="absolute rounded-md border-2 border-[#E7A0B6] pointer-events-none"
                          />
                        );
                      }
                      return null;
                    }
                    return (
                      <div
                        key={rect.id}
                        style={{
                          left: `${rect.x * 100}%`,
                          top: `${rect.y * 100}%`,
                          width: `${rect.w * 100}%`,
                          height: `${rect.h * 100}%`,
                        }}
                        className={`absolute rounded-md border-2 flex items-center justify-center text-xs font-bold ${
                          isTarget
                            ? "bg-[#E7A0B6] border-[#F6EFE6] text-[#0A0714]"
                            : "bg-[#3A2148] border-[#F3D7A1]/50 text-[#F3D7A1]/60"
                        }`}
                      >
                        {isTarget ? "?" : ""}
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setPeekAllOcclusion((p) => !p);
                  }}
                  className="inline-flex items-center gap-1 text-[11px] text-[#F6EFE6]/55 hover:text-[#F3D7A1]"
                >
                  <Eye className="w-3 h-3" />
                  {peekAllOcclusion ? "Re-hide masks" : "Peek all masks"}
                </button>
              </div>
            )}

            {/* Type-in-the-answer input & LCS Diff */}
            {studyMode === "review" && isTypeAnswer && !showAnswer && (
              <div
                className="mt-6 w-full max-w-sm"
                onClick={(e) => e.stopPropagation()}
              >
                <input
                  ref={typeInputRef}
                  type="text"
                  value={typedAnswer}
                  onChange={(e) => setTypedAnswer(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      setShowAnswer(true);
                    }
                  }}
                  placeholder="Type your answer..."
                  className="w-full rounded-xl bg-[#0A0714] border border-white/[0.14] px-4 py-2.5 text-center text-sm text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none focus:border-[#E7A0B6]"
                />
              </div>
            )}

            {studyMode === "review" && isTypeAnswer && showAnswer && typeDiff && (
              <div className="mt-5 w-full max-w-md rounded-xl bg-[#0A0714] border border-white/[0.08] p-4 space-y-2.5 text-sm font-mono">
                <div className="flex items-center justify-between font-sans text-xs">
                  <span className="text-[#F6EFE6]/55">Answer comparison</span>
                  <span
                    className={`font-semibold tabular-nums ${
                      typeDiff.exact
                        ? "text-[#8CC8A2]"
                        : typeDiff.accuracy >= 70
                          ? "text-[#F3D7A1]"
                          : "text-[#C4786A]"
                    }`}
                  >
                    {typeDiff.exact ? "Exact Match (100%)" : `${typeDiff.accuracy}% match`}
                  </span>
                </div>
                <div className="flex flex-wrap justify-center gap-0.5 leading-6">
                  {typeDiff.actualParts.length === 0 ? (
                    <span className="text-[#F6EFE6]/35 font-sans text-xs">(blank)</span>
                  ) : (
                    typeDiff.actualParts.map((p, idx) => (
                      <span
                        key={idx}
                        className={`px-0.5 rounded ${
                          p.status === "match"
                            ? "text-[#8CC8A2]"
                            : "bg-[#C4786A]/25 text-[#C4786A] line-through"
                        }`}
                      >
                        {p.ch === " " ? "\u00A0" : p.ch}
                      </span>
                    ))
                  )}
                </div>
                <div className="flex flex-wrap justify-center gap-0.5 leading-6 border-t border-white/[0.06] pt-2">
                  {typeDiff.expectedParts.map((p, idx) => (
                    <span
                      key={idx}
                      className={`px-0.5 rounded ${
                        p.status === "match"
                          ? "text-[#8CC8A2]"
                          : "bg-[#F3D7A1]/20 text-[#F3D7A1]"
                      }`}
                    >
                      {p.ch === " " ? "\u00A0" : p.ch}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Quiz Multiple-Choice Options */}
            {studyMode === "quiz" && (
              <div
                className="mt-6 w-full max-w-md grid grid-cols-1 gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {quizOptions.map((opt, idx) => {
                  const chosen = quizChoice === opt.text;
                  const revealed = Boolean(quizChoice);
                  let cls =
                    "bg-[#0A0714]/70 border-white/[0.1] text-[#F6EFE6] hover:border-[#E7A0B6]/50";
                  if (revealed) {
                    if (opt.correct) {
                      cls = "bg-[#8CC8A2]/20 border-[#8CC8A2]/70 text-[#8CC8A2]";
                    } else if (chosen) {
                      cls = "bg-[#C4786A]/20 border-[#C4786A]/70 text-[#C4786A]";
                    } else {
                      cls = "bg-[#0A0714]/40 border-white/[0.05] text-[#F6EFE6]/45";
                    }
                  }
                  return (
                    <button
                      key={opt.text}
                      type="button"
                      disabled={revealed}
                      onClick={() => setQuizChoice(opt.text)}
                      className={`w-full flex items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-left text-sm transition-[background-color,border-color,color] ${cls}`}
                    >
                      <span className="truncate">
                        <span className="text-[#F6EFE6]/40 mr-2 tabular-nums">
                          {idx + 1}.
                        </span>
                        {opt.text}
                      </span>
                      {revealed && opt.correct && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                      {revealed && chosen && !opt.correct && (
                        <XCircle className="w-4 h-4 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Whiteboard Overlay Canvas */}
            {whiteboardOpen && (
              <div
                className="absolute inset-0 z-10 rounded-2xl overflow-hidden"
                onClick={(e) => e.stopPropagation()}
              >
                <canvas
                  ref={canvasRef}
                  onPointerDown={handleWbDown}
                  onPointerMove={handleWbMove}
                  onPointerUp={handleWbUp}
                  onPointerCancel={handleWbUp}
                  className="w-full h-full touch-none cursor-crosshair bg-[#0A0714]/25"
                />
                <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-1.5 rounded-full bg-[#0A0714]/90 border border-white/[0.12] px-2.5 py-1.5 shadow-lg">
                  <button
                    type="button"
                    onClick={() => setWbTool("pen")}
                    className={`p-1.5 rounded-full ${
                      wbTool === "pen" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/65"
                    }`}
                    title="Pen"
                  >
                    <PenTool className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWbTool("eraser")}
                    className={`p-1.5 rounded-full ${
                      wbTool === "eraser" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/65"
                    }`}
                    title="Eraser"
                  >
                    <Eraser className="w-3.5 h-3.5" />
                  </button>
                  {["#F6EFE6", "#E7A0B6", "#F3D7A1"].map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => {
                        setWbColor(c);
                        setWbTool("pen");
                      }}
                      className={`w-4 h-4 rounded-full border ${
                        wbColor === c && wbTool === "pen"
                          ? "border-white scale-110"
                          : "border-white/[0.25]"
                      }`}
                      style={{ backgroundColor: c }}
                    />
                  ))}
                  <button
                    type="button"
                    onClick={() => setStrokes((prev) => prev.slice(0, -1))}
                    className="p-1.5 rounded-full text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
                    title="Undo stroke"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setStrokes([])}
                    className="p-1.5 rounded-full text-[#F6EFE6]/65 hover:text-[#C4786A]"
                    title="Clear board"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setWhiteboardOpen(false)}
                    className="p-1.5 rounded-full text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
                    title="Close whiteboard"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Bottom Controls */}
          {studyMode === "quiz" ? (
            <div className="flex justify-center">
              {quizChoice ? (
                <button
                  type="button"
                  onClick={() => {
                    const chosen = quizOptions.find((o) => o.text === quizChoice);
                    handleRate(chosen?.correct ? 3 : 1);
                  }}
                  className="w-full sm:w-auto min-w-[220px] rounded-xl bg-[#E7A0B6] text-[#0A0714] px-6 py-3 text-sm font-semibold hover:opacity-90 active:scale-[0.98] transition-[opacity,transform]"
                >
                  Next Question
                </button>
              ) : (
                <p className="text-xs text-[#F6EFE6]/50 py-2">
                  Pick an answer or press 1–4
                </p>
              )}
            </div>
          ) : !showAnswer ? (
            <div className="space-y-2">
              <button
                type="button"
                onClick={() => setShowAnswer(true)}
                className="w-full rounded-xl bg-[#E7A0B6] text-[#0A0714] py-3.5 text-sm font-semibold hover:opacity-92 active:scale-[0.99] transition-[opacity,transform] motion-reduce:transition-none"
              >
                Show Answer
              </button>
              {settings.enableShortcuts && (
                <p className="text-center text-[11px] text-[#F6EFE6]/40">
                  Space to reveal · 1–4 to rate · w whiteboard · r read · e edit · i info
                </p>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-4 gap-2">
              {RATING_META.map((m) => (
                <button
                  key={m.rating}
                  type="button"
                  onClick={() => handleRate(m.rating)}
                  className={`rounded-xl border py-3 px-2 flex flex-col items-center justify-center gap-0.5 transition-[background-color,transform] active:scale-[0.97] motion-reduce:transition-none ${m.bg}`}
                >
                  <span className="text-xs sm:text-sm font-semibold" style={{ color: m.color }}>
                    {m.label}
                  </span>
                  {settings.showNextIntervals && previews && (
                    <span className="text-[11px] text-[#F6EFE6]/65 tabular-nums">
                      {previews[m.rating].label}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}
        </>
      )}

      {/* Card Info Modal */}
      {showInfo && currentCard && currentNote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/80 backdrop-blur-md"
          role="dialog"
          aria-modal="true"
          aria-label="Card Info"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowInfo(false);
          }}
        >
          <div className="w-full max-w-md rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-semibold text-[#F6EFE6]">Card Info</h3>
              <button
                type="button"
                onClick={() => setShowInfo(false)}
                className="p-1.5 rounded-lg text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-2.5 text-xs tabular-nums">
              {[
                ["State", currentCard.state],
                ["Queue", currentCard.queue],
                ["Interval", currentCard.interval > 0 ? formatInterval(currentCard.interval) : "—"],
                ["Ease", `${Math.round((currentCard.ease || 2.5) * 100)}%`],
                ["Reviews", String(currentCard.reps)],
                ["Lapses", String(currentCard.lapses)],
                ["FSRS Stability", currentCard.fsrs.stability > 0 ? `${currentCard.fsrs.stability.toFixed(2)}d` : "—"],
                ["FSRS Difficulty", currentCard.fsrs.difficulty > 0 ? currentCard.fsrs.difficulty.toFixed(2) : "—"],
                ["Retrievability", retrievabilityNow !== null ? `${Math.round(retrievabilityNow * 100)}%` : "—"],
                ["Note Type", currentNoteType?.name ?? "—"],
              ].map(([k, v]) => (
                <div
                  key={k}
                  className="rounded-xl bg-[#0A0714]/60 border border-white/[0.06] px-3 py-2"
                >
                  <div className="text-[10px] text-[#F6EFE6]/45">{k}</div>
                  <div className="text-[#F6EFE6] font-medium mt-0.5 capitalize">{v}</div>
                </div>
              ))}
            </div>
            {currentNote.tags.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {currentNote.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-lg bg-[#3A2148] px-2 py-0.5 text-[11px] text-[#F3D7A1]"
                  >
                    {t}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
