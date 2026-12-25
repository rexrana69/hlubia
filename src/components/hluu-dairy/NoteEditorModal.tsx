"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  X,
  Plus,
  Sparkles,
  Image as ImageIcon,
  Trash2,
  Eye,
  EyeOff,
  RotateCcw,
  Tag,
  Check,
  FlipHorizontal,
  Braces,
  Upload,
} from "lucide-react";
import type {
  Deck,
  MediaItem,
  Note,
  NoteType,
  OcclusionData,
  OcclusionRect,
} from "@/lib/hluu-dairy/types";
import {
  generateCardsFromText,
  getClozeOrdinals,
  renderTemplate,
} from "@/lib/hluu-dairy/parsers";

export interface SaveNewNotePayload {
  noteTypeId: string;
  deckId: string;
  fields: Record<string, string>;
  tags: string[];
  occlusion?: OcclusionData;
  newMedia?: MediaItem;
}

export interface NoteEditorModalProps {
  isOpen: boolean;
  onClose: () => void;
  decks: Deck[];
  noteTypes: NoteType[];
  defaultDeckId: string;
  editingNote?: Note | null;
  editingDeckId?: string;
  mediaItems: MediaItem[];
  onSaveNotes: (payloads: SaveNewNotePayload[]) => void;
  onUpdateNote: (note: Note, targetDeckId?: string, newMedia?: MediaItem) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "warn") => void;
}

type EditorTab = "editor" | "smart";

interface GeneratedCandidate {
  id: string;
  selected: boolean;
  kind: "basic" | "cloze";
  front: string;
  back: string;
  tags: string[];
}

function makeGuid(): string {
  return `hd_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

export default function NoteEditorModal(props: NoteEditorModalProps) {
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
    <NoteEditorModalBody
      key={`${props.editingNote?.id ?? "new"}:${props.editingDeckId ?? props.defaultDeckId}`}
      {...props}
    />
  );
}

function NoteEditorModalBody({
  onClose,
  decks,
  noteTypes,
  defaultDeckId,
  editingNote,
  editingDeckId,
  mediaItems,
  onSaveNotes,
  onUpdateNote,
  onNotify,
}: NoteEditorModalProps) {
  const [tab, setTab] = useState<EditorTab>("editor");
  const [selectedNoteTypeId, setSelectedNoteTypeId] = useState<string>(
    () => editingNote?.noteTypeId ?? noteTypes[0]?.id ?? "nt_basic"
  );
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    () => editingDeckId ?? defaultDeckId ?? decks[0]?.id ?? ""
  );
  const [fields, setFields] = useState<Record<string, string>>(() =>
    editingNote ? { ...editingNote.fields } : {}
  );
  const [tagInput, setTagInput] = useState("");
  const [tags, setTags] = useState<string[]>(() =>
    editingNote ? [...editingNote.tags] : []
  );
  const [previewSide, setPreviewSide] = useState<"front" | "back">("front");
  const [previewClozeOrd, setPreviewClozeOrd] = useState<number>(1);
  const [previewTemplateIdx, setPreviewTemplateIdx] = useState<number>(0);

  // Image occlusion state
  const [occDataUrl, setOccDataUrl] = useState<string>(
    () => editingNote?.occlusion?.imageDataUrl ?? ""
  );
  const [occMedia, setOccMedia] = useState<MediaItem | undefined>(undefined);
  const [occMode, setOccMode] = useState<"hide_all_guess_one" | "hide_one_guess_one">(
    () => editingNote?.occlusion?.mode ?? "hide_all_guess_one"
  );
  const [occRects, setOccRects] = useState<OcclusionRect[]>(
    () => editingNote?.occlusion?.rects.map((r) => ({ ...r })) ?? []
  );
  const [selectedRectId, setSelectedRectId] = useState<string | null>(null);
  const [dragState, setDragState] = useState<{
    kind: "draw" | "move";
    rectId?: string;
    startX: number;
    startY: number;
    curX: number;
    curY: number;
    origRect?: OcclusionRect;
  } | null>(null);

  // Smart Card Generator state
  const [rawNotes, setRawNotes] = useState("");
  const [smartMax, setSmartMax] = useState(15);
  const [candidates, setCandidates] = useState<GeneratedCandidate[]>([]);

  const fieldRefs = useRef<Record<string, HTMLTextAreaElement | null>>({});
  const canvasBoxRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const activeNoteType = useMemo(
    () => noteTypes.find((nt) => nt.id === selectedNoteTypeId) ?? noteTypes[0],
    [noteTypes, selectedNoteTypeId]
  );

  const mediaMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const item of mediaItems) {
      m.set(item.filename, item.dataUrl);
      m.set(item.id, item.dataUrl);
    }
    if (occMedia) {
      m.set(occMedia.filename, occMedia.dataUrl);
      m.set(occMedia.id, occMedia.dataUrl);
    }
    return m;
  }, [mediaItems, occMedia]);

  const clozeOrdinals = useMemo(() => {
    if (activeNoteType?.kind !== "cloze") return [];
    const textField = activeNoteType.fields[0]?.name ?? "Text";
    return getClozeOrdinals(fields[textField] ?? "");
  }, [activeNoteType, fields]);

  const effectiveClozeOrd =
    clozeOrdinals.length > 0 && !clozeOrdinals.includes(previewClozeOrd)
      ? clozeOrdinals[0]
      : previewClozeOrd;

  const previewHtml = useMemo(() => {
    if (!activeNoteType) return { front: "", back: "" };
    const tpl = activeNoteType.templates[previewTemplateIdx] ?? activeNoteType.templates[0];
    if (!tpl) return { front: "", back: "" };
    const lookup = (fn: string) => mediaMap.get(fn);
    const clozeOrd = activeNoteType.kind === "cloze" ? (clozeOrdinals[0] ? effectiveClozeOrd : 1) : undefined;
    const front = renderTemplate(tpl.qfmt, fields, {
      side: "front",
      clozeOrd,
      mediaLookup: lookup,
    });
    const back = renderTemplate(tpl.afmt, fields, {
      side: "back",
      clozeOrd,
      frontSideHtml: front,
      mediaLookup: lookup,
    });
    return { front, back };
  }, [activeNoteType, previewTemplateIdx, fields, mediaMap, clozeOrdinals, effectiveClozeOrd]);

  const isOcclusion = activeNoteType?.kind === "image_occlusion";
  const isCloze = activeNoteType?.kind === "cloze";

  const addTagFromInput = () => {
    const parts = tagInput
      .split(/[\s,]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (parts.length === 0) return;
    setTags((prev) => [...new Set([...prev, ...parts])]);
    setTagInput("");
  };

  const removeTag = (t: string) => {
    setTags((prev) => prev.filter((x) => x !== t));
  };

  const wrapSelectionWithCloze = (fieldName: string, ord: number | "next", withHint = false) => {
    const el = fieldRefs.current[fieldName];
    const current = fields[fieldName] ?? "";
    const existing = getClozeOrdinals(current);
    const nextOrd = ord === "next" ? (existing.length > 0 ? Math.max(...existing) + 1 : 1) : ord;
    const start = el ? el.selectionStart : current.length;
    const end = el ? el.selectionEnd : current.length;
    const selected = current.slice(start, end) || "answer";
    const snippet = withHint
      ? `{{c${nextOrd}::${selected}::hint}}`
      : `{{c${nextOrd}::${selected}}}`;
    const updated = current.slice(0, start) + snippet + current.slice(end);
    setFields((prev) => ({ ...prev, [fieldName]: updated }));
    setPreviewClozeOrd(nextOrd);
    requestAnimationFrame(() => {
      if (el) {
        el.focus();
        el.setSelectionRange(start, start + snippet.length);
      }
    });
  };

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      onNotify?.("Please choose an image file.", "warn");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === "string" ? reader.result : "";
      if (!dataUrl) return;
      const now = Date.now();
      const mediaItem: MediaItem = {
        id: `media_${now}_${Math.random().toString(36).slice(2, 6)}`,
        filename: file.name,
        mime: file.type,
        dataUrl,
        sizeBytes: file.size,
        createdAt: now,
      };
      setOccDataUrl(dataUrl);
      setOccMedia(mediaItem);
      setOccRects([]);
      setSelectedRectId(null);
    };
    reader.readAsDataURL(file);
  };

  const pointerToNorm = (e: React.PointerEvent<HTMLDivElement>) => {
    const box = canvasBoxRef.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return { x: 0, y: 0 };
    return {
      x: clamp01((e.clientX - box.left) / box.width),
      y: clamp01((e.clientY - box.top) / box.height),
    };
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!occDataUrl) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    const pt = pointerToNorm(e);
    setSelectedRectId(null);
    setDragState({
      kind: "draw",
      startX: pt.x,
      startY: pt.y,
      curX: pt.x,
      curY: pt.y,
    });
  };

  const handleRectPointerDown = (e: React.PointerEvent<HTMLDivElement>, rect: OcclusionRect) => {
    e.stopPropagation();
    canvasBoxRef.current?.setPointerCapture(e.pointerId);
    const pt = pointerToNorm(e);
    setSelectedRectId(rect.id);
    setDragState({
      kind: "move",
      rectId: rect.id,
      startX: pt.x,
      startY: pt.y,
      curX: pt.x,
      curY: pt.y,
      origRect: { ...rect },
    });
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragState) return;
    const pt = pointerToNorm(e);
    if (dragState.kind === "draw") {
      setDragState((prev) => (prev ? { ...prev, curX: pt.x, curY: pt.y } : null));
    } else if (dragState.kind === "move" && dragState.rectId && dragState.origRect) {
      const dx = pt.x - dragState.startX;
      const dy = pt.y - dragState.startY;
      const orig = dragState.origRect;
      const nx = clamp01(Math.min(orig.x + dx, 1 - orig.w));
      const ny = clamp01(Math.min(orig.y + dy, 1 - orig.h));
      setOccRects((prev) =>
        prev.map((r) => (r.id === dragState.rectId ? { ...r, x: nx, y: ny } : r))
      );
    }
  };

  const handleCanvasPointerUp = () => {
    if (!dragState) return;
    if (dragState.kind === "draw") {
      const x = Math.min(dragState.startX, dragState.curX);
      const y = Math.min(dragState.startY, dragState.curY);
      const w = Math.abs(dragState.curX - dragState.startX);
      const h = Math.abs(dragState.curY - dragState.startY);
      if (w >= 0.03 && h >= 0.03) {
        const id = `occ_${Date.now().toString(36)}_${occRects.length + 1}`;
        setOccRects((prev) => [...prev, { id, x, y, w, h, label: `Mask ${prev.length + 1}` }]);
        setSelectedRectId(id);
      }
    }
    setDragState(null);
  };

  const handleSaveEditor = () => {
    if (!activeNoteType) return;
    const firstField = activeNoteType.fields[0]?.name ?? "Front";
    if (!isOcclusion && !(fields[firstField] ?? "").trim()) {
      onNotify?.(`Please fill in "${firstField}".`, "warn");
      return;
    }
    if (isOcclusion && (!occDataUrl || occRects.length === 0)) {
      onNotify?.("Upload an image and draw at least one occlusion mask.", "warn");
      return;
    }
    const cleanTags = tagInput.trim()
      ? [...new Set([...tags, ...tagInput.split(/[\s,]+/).filter(Boolean)])]
      : tags;

    const occlusion: OcclusionData | undefined = isOcclusion
      ? {
          imageMediaId: occMedia?.id ?? editingNote?.occlusion?.imageMediaId,
          imageDataUrl: occDataUrl,
          mode: occMode,
          rects: occRects,
        }
      : undefined;

    if (editingNote) {
      onUpdateNote(
        {
          ...editingNote,
          noteTypeId: activeNoteType.id,
          fields: { ...fields },
          tags: cleanTags,
          occlusion,
          mod: Date.now(),
        },
        selectedDeckId,
        occMedia
      );
      onNotify?.("Note updated.", "success");
      onClose();
      return;
    }

    onSaveNotes([
      {
        noteTypeId: activeNoteType.id,
        deckId: selectedDeckId,
        fields: { ...fields },
        tags: cleanTags,
        occlusion,
        newMedia: occMedia,
      },
    ]);
    onNotify?.("Card added to deck.", "success");
    onClose();
  };

  const handleGenerateSmart = () => {
    const out = generateCardsFromText(rawNotes, smartMax);
    if (out.length === 0) {
      onNotify?.(
        "No pairs found. Try 'Term: Definition', 'Term - Meaning', 'Q:/A:', or **bold terms**.",
        "warn"
      );
      setCandidates([]);
      return;
    }
    setCandidates(
      out.map((c, idx) => ({
        id: `${makeGuid()}_${idx}`,
        selected: true,
        kind: c.kind,
        front: c.front,
        back: c.back,
        tags: c.tags,
      }))
    );
  };

  const handleCommitSmart = () => {
    const picked = candidates.filter((c) => c.selected);
    if (picked.length === 0) {
      onNotify?.("Select at least one generated card.", "warn");
      return;
    }
    const basicType = noteTypes.find((nt) => nt.kind === "basic") ?? noteTypes[0];
    const clozeType = noteTypes.find((nt) => nt.kind === "cloze") ?? basicType;
    const payloads: SaveNewNotePayload[] = picked.map((c) => {
      if (c.kind === "cloze" && clozeType.kind === "cloze") {
        const clozeFields: Record<string, string> = { Text: c.front, Extra: c.back };
        return {
          noteTypeId: clozeType.id,
          deckId: selectedDeckId,
          fields: clozeFields,
          tags: c.tags,
        };
      }
      const basicFields: Record<string, string> = { Front: c.front, Back: c.back };
      return {
        noteTypeId: basicType.id,
        deckId: selectedDeckId,
        fields: basicFields,
        tags: c.tags,
      };
    });
    onSaveNotes(payloads);
    onNotify?.(`Added ${payloads.length} smart-generated notes.`, "success");
    onClose();
  };

  const selectedRect = occRects.find((r) => r.id === selectedRectId) ?? null;
  const activeDrawRect =
    dragState && dragState.kind === "draw"
      ? {
          x: Math.min(dragState.startX, dragState.curX),
          y: Math.min(dragState.startY, dragState.curY),
          w: Math.abs(dragState.curX - dragState.startX),
          h: Math.abs(dragState.curY - dragState.startY),
        }
      : null;

  const inputCls =
    "w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-sm text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none focus:border-[#E7A0B6]/60 transition-[border-color]";

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#0A0714]/80 backdrop-blur-md animate-fadeIn motion-reduce:animate-none"
      role="dialog"
      aria-modal="true"
      aria-label={editingNote ? "Edit Note" : "Add Note"}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl bg-[#171233] border border-white/[0.08] shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-white/[0.08]">
          <div className="flex items-center gap-3 min-w-0">
            <h2 className="text-base font-semibold text-[#F6EFE6] tracking-tight">
              {editingNote ? "Edit Note" : "Create Card"}
            </h2>
            {!editingNote && (
              <div className="flex items-center gap-1 rounded-xl bg-[#0A0714] p-0.5 border border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setTab("editor")}
                  className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-[background-color,color] ${
                    tab === "editor"
                      ? "bg-[#3A2148] text-[#F3D7A1]"
                      : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                  }`}
                >
                  Manual
                </button>
                <button
                  type="button"
                  onClick={() => setTab("smart")}
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-medium transition-[background-color,color] ${
                    tab === "smart"
                      ? "bg-[#3A2148] text-[#F3D7A1]"
                      : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                  }`}
                >
                  <Sparkles className="w-3 h-3" />
                  Smart Generate
                </button>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            className="p-2 rounded-xl text-[#F6EFE6]/65 hover:text-[#F6EFE6] hover:bg-white/[0.06]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5">
          {tab === "editor" ? (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Left form */}
              <div className="lg:col-span-7 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                      Note Type
                    </label>
                    <select
                      value={selectedNoteTypeId}
                      disabled={Boolean(editingNote)}
                      onChange={(e) => {
                        setSelectedNoteTypeId(e.target.value);
                        setPreviewTemplateIdx(0);
                      }}
                      className={`${inputCls} disabled:opacity-60`}
                    >
                      {noteTypes.map((nt) => (
                        <option key={nt.id} value={nt.id} className="bg-[#171233]">
                          {nt.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                      Deck
                    </label>
                    <select
                      value={selectedDeckId}
                      onChange={(e) => setSelectedDeckId(e.target.value)}
                      className={inputCls}
                    >
                      {decks
                        .filter((d) => !d.isFiltered)
                        .map((d) => (
                          <option key={d.id} value={d.id} className="bg-[#171233]">
                            {d.name}
                          </option>
                        ))}
                    </select>
                  </div>
                </div>

                {/* Fields */}
                {activeNoteType?.fields.map((f) => {
                  const isPrimaryCloze = isCloze && f.ord === 0;
                  return (
                    <div key={f.name}>
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <label className="text-xs font-medium text-[#F6EFE6]/75">
                          {f.name}
                        </label>
                        {isPrimaryCloze && (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => wrapSelectionWithCloze(f.name, 1)}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#3A2148] hover:bg-[#3A2148]/80 border border-white/[0.08] px-2 py-0.5 text-[11px] text-[#F3D7A1]"
                              title="Wrap selection in c1"
                            >
                              <Braces className="w-3 h-3" />
                              c1
                            </button>
                            <button
                              type="button"
                              onClick={() => wrapSelectionWithCloze(f.name, "next")}
                              className="rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-2 py-0.5 text-[11px] text-[#F6EFE6]/80"
                              title="Wrap selection in next cloze number"
                            >
                              +cN
                            </button>
                            <button
                              type="button"
                              onClick={() => wrapSelectionWithCloze(f.name, "next", true)}
                              className="rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.08] px-2 py-0.5 text-[11px] text-[#F6EFE6]/80"
                              title="Wrap selection with hint"
                            >
                              +Hint
                            </button>
                          </div>
                        )}
                      </div>
                      <textarea
                        ref={(el) => {
                          fieldRefs.current[f.name] = el;
                        }}
                        rows={f.ord === 0 ? 3 : 2}
                        dir={f.rtl ? "rtl" : "ltr"}
                        value={fields[f.name] ?? ""}
                        onChange={(e) =>
                          setFields((prev) => ({ ...prev, [f.name]: e.target.value }))
                        }
                        placeholder={
                          isPrimaryCloze
                            ? "The {{c1::hippocampus}} tags {{c2::episodic memories::kind}}."
                            : activeNoteType.kind === "basic_optional_reversed" &&
                                f.name.toLowerCase().includes("reverse")
                              ? "Leave blank to skip reverse, or type 'yes'."
                              : `Enter ${f.name.toLowerCase()}...`
                        }
                        className={`${inputCls} resize-y leading-relaxed`}
                      />
                    </div>
                  );
                })}

                {/* Image Occlusion Canvas */}
                {isOcclusion && (
                  <div className="rounded-xl bg-[#0A0714]/70 border border-white/[0.08] p-3.5 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#F6EFE6]">
                        <ImageIcon className="w-3.5 h-3.5 text-[#F3D7A1]" />
                        Occlusion Mask Canvas
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <input
                          ref={fileInputRef}
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handleImageUpload(e.target.files?.[0])}
                        />
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#E7A0B6] text-[#0A0714] px-2.5 py-1 text-[11px] font-semibold hover:opacity-90"
                        >
                          <Upload className="w-3 h-3" />
                          {occDataUrl ? "Replace Image" : "Upload Image"}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOccRects((prev) => prev.slice(0, -1))}
                          disabled={occRects.length === 0}
                          className="inline-flex items-center gap-1 rounded-lg border border-white/[0.08] px-2 py-1 text-[11px] text-[#F6EFE6]/75 hover:bg-white/[0.06] disabled:opacity-40"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Undo
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setOccMode("hide_all_guess_one")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium ${
                          occMode === "hide_all_guess_one"
                            ? "bg-[#3A2148] border-[#E7A0B6]/60 text-[#F3D7A1]"
                            : "bg-white/[0.03] border-white/[0.08] text-[#F6EFE6]/65"
                        }`}
                      >
                        <EyeOff className="w-3 h-3" />
                        Hide All, Guess One
                      </button>
                      <button
                        type="button"
                        onClick={() => setOccMode("hide_one_guess_one")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border py-1.5 text-[11px] font-medium ${
                          occMode === "hide_one_guess_one"
                            ? "bg-[#3A2148] border-[#E7A0B6]/60 text-[#F3D7A1]"
                            : "bg-white/[0.03] border-white/[0.08] text-[#F6EFE6]/65"
                        }`}
                      >
                        <Eye className="w-3 h-3" />
                        Hide One, Guess One
                      </button>
                    </div>

                    {occDataUrl ? (
                      <div
                        ref={canvasBoxRef}
                        onPointerDown={handleCanvasPointerDown}
                        onPointerMove={handleCanvasPointerMove}
                        onPointerUp={handleCanvasPointerUp}
                        className="relative w-full select-none touch-none rounded-xl overflow-hidden border border-white/[0.12] bg-[#0A0714] cursor-crosshair"
                      >
                        <img
                          src={occDataUrl}
                          alt="Occlusion source"
                          draggable={false}
                          className="w-full h-auto block max-h-72 object-contain mx-auto pointer-events-none"
                        />
                        {occRects.map((rect, idx) => {
                          const isSel = rect.id === selectedRectId;
                          return (
                            <div
                              key={rect.id}
                              onPointerDown={(e) => handleRectPointerDown(e, rect)}
                              style={{
                                left: `${rect.x * 100}%`,
                                top: `${rect.y * 100}%`,
                                width: `${rect.w * 100}%`,
                                height: `${rect.h * 100}%`,
                              }}
                              className={`absolute rounded-md border-2 cursor-move flex items-center justify-center text-xs font-semibold transition-[border-color] ${
                                isSel
                                  ? "bg-[#E7A0B6]/45 border-[#E7A0B6] text-[#0A0714]"
                                  : "bg-[#3A2148]/75 border-[#F3D7A1]/85 text-[#F3D7A1]"
                              }`}
                            >
                              {idx + 1}
                            </div>
                          );
                        })}
                        {activeDrawRect && activeDrawRect.w > 0.005 && (
                          <div
                            style={{
                              left: `${activeDrawRect.x * 100}%`,
                              top: `${activeDrawRect.y * 100}%`,
                              width: `${activeDrawRect.w * 100}%`,
                              height: `${activeDrawRect.h * 100}%`,
                            }}
                            className="absolute rounded-md border-2 border-dashed border-[#E7A0B6] bg-[#E7A0B6]/25 pointer-events-none"
                          />
                        )}
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => fileInputRef.current?.click()}
                        className="w-full h-36 rounded-xl border border-dashed border-white/[0.16] flex flex-col items-center justify-center gap-2 text-xs text-[#F6EFE6]/55 hover:border-[#E7A0B6]/50 hover:text-[#F6EFE6]/85 transition-[border-color,color]"
                      >
                        <Upload className="w-5 h-5 text-[#E7A0B6]" />
                        <span>Upload a diagram or photo, then drag to draw masks</span>
                      </button>
                    )}

                    {selectedRect && (
                      <div className="flex items-center gap-2 pt-1">
                        <input
                          type="text"
                          value={selectedRect.label ?? ""}
                          onChange={(e) =>
                            setOccRects((prev) =>
                              prev.map((r) =>
                                r.id === selectedRect.id ? { ...r, label: e.target.value } : r
                              )
                            )
                          }
                          placeholder="Mask label (optional)"
                          className="flex-1 rounded-lg bg-[#171233] border border-white/[0.08] px-2.5 py-1.5 text-xs text-[#F6EFE6]"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            setOccRects((prev) => prev.filter((r) => r.id !== selectedRect.id));
                            setSelectedRectId(null);
                          }}
                          className="inline-flex items-center gap-1 rounded-lg bg-[#C4786A]/20 border border-[#C4786A]/40 px-2.5 py-1.5 text-xs text-[#C4786A] hover:bg-[#C4786A]/30"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete
                        </button>
                      </div>
                    )}
                    <p className="text-[11px] text-[#F6EFE6]/45 tabular-nums">
                      {occRects.length} mask{occRects.length === 1 ? "" : "s"} drawn ·{" "}
                      Drag on image to add, drag a box to move.
                    </p>
                  </div>
                )}

                {/* Tags */}
                <div>
                  <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                    Tags
                  </label>
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl bg-[#0A0714] border border-white/[0.08] px-2.5 py-2">
                    <Tag className="w-3.5 h-3.5 text-[#F6EFE6]/40 shrink-0" />
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#3A2148] px-2 py-0.5 text-xs text-[#F3D7A1]"
                      >
                        {t}
                        <button
                          type="button"
                          onClick={() => removeTag(t)}
                          aria-label={`Remove tag ${t}`}
                          className="text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === ",") {
                          e.preventDefault();
                          addTagFromInput();
                        }
                      }}
                      onBlur={addTagFromInput}
                      placeholder={tags.length === 0 ? "Add tags (Enter)..." : "Add tag..."}
                      className="flex-1 min-w-[100px] bg-transparent border-0 text-xs text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none p-0"
                    />
                  </div>
                </div>
              </div>

              {/* Right live preview */}
              <div className="lg:col-span-5 flex flex-col gap-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-medium text-[#F6EFE6]/70">
                    Live Card Preview
                  </span>
                  <div className="flex items-center gap-1.5">
                    {activeNoteType && activeNoteType.templates.length > 1 && (
                      <select
                        value={previewTemplateIdx}
                        onChange={(e) => setPreviewTemplateIdx(Number(e.target.value))}
                        className="rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1 text-[11px] text-[#F6EFE6]"
                      >
                        {activeNoteType.templates.map((t, idx) => (
                          <option key={t.id} value={idx} className="bg-[#171233]">
                            {t.name}
                          </option>
                        ))}
                      </select>
                    )}
                    {isCloze && clozeOrdinals.length > 1 && (
                      <select
                        value={effectiveClozeOrd}
                        onChange={(e) => setPreviewClozeOrd(Number(e.target.value))}
                        className="rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1 text-[11px] text-[#F6EFE6]"
                      >
                        {clozeOrdinals.map((ord) => (
                          <option key={ord} value={ord} className="bg-[#171233]">
                            c{ord}
                          </option>
                        ))}
                      </select>
                    )}
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewSide((s) => (s === "front" ? "back" : "front"))
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-[#3A2148] border border-white/[0.08] px-2.5 py-1 text-[11px] text-[#F3D7A1]"
                    >
                      <FlipHorizontal className="w-3 h-3" />
                      {previewSide === "front" ? "Front" : "Back"}
                    </button>
                  </div>
                </div>

                <div className="flex-1 min-h-[240px] rounded-2xl bg-[#0A0714] border border-white/[0.08] p-6 flex flex-col justify-center items-center text-center">
                  <div
                    className="w-full text-sm sm:text-base text-[#F6EFE6] leading-relaxed break-words [&_hr]:my-4 [&_hr]:border-white/[0.1] [&_.hd-cloze-blank]:rounded-md [&_.hd-cloze-blank]:bg-[#3A2148] [&_.hd-cloze-blank]:px-2 [&_.hd-cloze-blank]:py-0.5 [&_.hd-cloze-blank]:text-[#F3D7A1] [&_.hd-cloze-blank]:font-semibold [&_.hd-cloze-reveal]:rounded-md [&_.hd-cloze-reveal]:bg-[#E7A0B6]/20 [&_.hd-cloze-reveal]:px-1.5 [&_.hd-cloze-reveal]:text-[#E7A0B6] [&_.hd-cloze-reveal]:font-semibold [&_.hd-type-target]:inline-block [&_.hd-type-target]:mt-3 [&_.hd-type-target]:w-44 [&_.hd-type-target]:h-8 [&_.hd-type-target]:rounded-lg [&_.hd-type-target]:border [&_.hd-type-target]:border-white/[0.14] [&_.hd-type-target]:bg-white/[0.03] [&_.hd-type-expected]:text-[#F3D7A1] [&_.hd-type-expected]:font-mono"
                    dangerouslySetInnerHTML={{
                      __html:
                        (previewSide === "front" ? previewHtml.front : previewHtml.back) ||
                        `<span class="text-[#F6EFE6]/30 text-xs">Preview appears as you type</span>`,
                    }}
                  />
                  {isOcclusion && occDataUrl && (
                    <div className="relative mt-4 w-full max-w-[280px] rounded-xl overflow-hidden border border-white/[0.08]">
                      <img src={occDataUrl} alt="Preview" className="w-full h-auto block" />
                      {occRects.map((rect, idx) => {
                        const isTarget = idx === 0;
                        const hidden =
                          previewSide === "front" &&
                          (occMode === "hide_all_guess_one" || isTarget);
                        if (!hidden) return null;
                        return (
                          <div
                            key={rect.id}
                            style={{
                              left: `${rect.x * 100}%`,
                              top: `${rect.y * 100}%`,
                              width: `${rect.w * 100}%`,
                              height: `${rect.h * 100}%`,
                            }}
                            className={`absolute rounded-sm border ${
                              isTarget
                                ? "bg-[#E7A0B6] border-[#F6EFE6]"
                                : "bg-[#3A2148] border-[#F3D7A1]/50"
                            }`}
                          />
                        );
                      })}
                    </div>
                  )}
                </div>
                <p className="text-[11px] text-[#F6EFE6]/45">
                  {activeNoteType?.kind === "basic_reversed"
                    ? "Creates 2 sibling cards (Forward & Reverse)."
                    : activeNoteType?.kind === "basic_optional_reversed"
                      ? "Creates a Reverse card only when 'Add Reverse' is non-empty."
                      : isCloze
                        ? `Generates ${Math.max(1, clozeOrdinals.length)} card${clozeOrdinals.length === 1 ? "" : "s"} from cloze markers.`
                        : isOcclusion
                          ? `Generates ${Math.max(1, occRects.length)} occlusion card${occRects.length === 1 ? "" : "s"}.`
                          : "Creates 1 card in the selected deck."}
                </p>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                    Target Deck
                  </label>
                  <select
                    value={selectedDeckId}
                    onChange={(e) => setSelectedDeckId(e.target.value)}
                    className={inputCls}
                  >
                    {decks
                      .filter((d) => !d.isFiltered)
                      .map((d) => (
                        <option key={d.id} value={d.id} className="bg-[#171233]">
                          {d.name}
                        </option>
                      ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                    Max cards
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={50}
                    value={smartMax}
                    onChange={(e) => setSmartMax(Number(e.target.value))}
                    className={`${inputCls} tabular-nums`}
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#F6EFE6]/70 mb-1.5">
                  Paste notes, glossary lines, Q&A, or **bold** highlights
                </label>
                <textarea
                  rows={6}
                  value={rawNotes}
                  onChange={(e) => setRawNotes(e.target.value)}
                  placeholder={`Hippocampus: Converts short-term traces into long-term memory.\nSpacing Effect - Reviewing over growing intervals boosts recall.\nQ: What is FSRS-5?\nA: A 19-weight DSR spaced repetition scheduler.\nActive recall relies on **retrieval practice** during study.`}
                  className={`${inputCls} resize-y leading-relaxed`}
                />
              </div>

              <button
                type="button"
                onClick={handleGenerateSmart}
                className="inline-flex items-center gap-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-2 text-xs font-semibold hover:opacity-90"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Generate Cards Locally
              </button>

              {candidates.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-white/[0.08]">
                  <div className="flex items-center justify-between text-xs text-[#F6EFE6]/70">
                    <span className="tabular-nums">
                      {candidates.filter((c) => c.selected).length} of {candidates.length} selected
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setCandidates((prev) => {
                          const allOn = prev.every((c) => c.selected);
                          return prev.map((c) => ({ ...c, selected: !allOn }));
                        })
                      }
                      className="text-[#F3D7A1] hover:underline"
                    >
                      Toggle all
                    </button>
                  </div>
                  <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
                    {candidates.map((c) => (
                      <div
                        key={c.id}
                        className={`rounded-xl border p-3 flex items-start gap-3 transition-[border-color,background-color] ${
                          c.selected
                            ? "bg-[#0A0714]/80 border-[#E7A0B6]/40"
                            : "bg-[#0A0714]/35 border-white/[0.06] opacity-60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setCandidates((prev) =>
                              prev.map((x) =>
                                x.id === c.id ? { ...x, selected: !x.selected } : x
                              )
                            )
                          }
                          aria-label="Toggle candidate"
                          className={`mt-0.5 w-5 h-5 shrink-0 rounded-md border flex items-center justify-center ${
                            c.selected
                              ? "bg-[#E7A0B6] border-[#E7A0B6] text-[#0A0714]"
                              : "border-white/[0.2] text-transparent"
                          }`}
                        >
                          <Check className="w-3.5 h-3.5" />
                        </button>
                        <div className="flex-1 min-w-0 space-y-1.5">
                          <span className="inline-block rounded-md bg-[#3A2148] px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-[#F3D7A1]">
                            {c.kind}
                          </span>
                          <input
                            type="text"
                            value={c.front}
                            onChange={(e) =>
                              setCandidates((prev) =>
                                prev.map((x) =>
                                  x.id === c.id ? { ...x, front: e.target.value } : x
                                )
                              )
                            }
                            className="w-full rounded-lg bg-[#171233] border border-white/[0.06] px-2.5 py-1 text-xs text-[#F6EFE6]"
                          />
                          <input
                            type="text"
                            value={c.back}
                            onChange={(e) =>
                              setCandidates((prev) =>
                                prev.map((x) =>
                                  x.id === c.id ? { ...x, back: e.target.value } : x
                                )
                              )
                            }
                            className="w-full rounded-lg bg-[#171233] border border-white/[0.06] px-2.5 py-1 text-xs text-[#F6EFE6]/75"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-end gap-2 px-5 py-3.5 border-t border-white/[0.08] bg-[#0A0714]/50">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-white/[0.08] px-4 py-2 text-xs font-medium text-[#F6EFE6]/75 hover:bg-white/[0.06]"
          >
            Cancel
          </button>
          {tab === "editor" ? (
            <button
              type="button"
              onClick={handleSaveEditor}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-2 text-xs font-semibold hover:opacity-90 active:scale-[0.98] transition-[opacity,transform]"
            >
              <Plus className="w-3.5 h-3.5" />
              {editingNote ? "Save Changes" : "Add Note"}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCommitSmart}
              disabled={candidates.filter((c) => c.selected).length === 0}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-2 text-xs font-semibold hover:opacity-90 disabled:opacity-40"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Add {candidates.filter((c) => c.selected).length} Selected Cards
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
