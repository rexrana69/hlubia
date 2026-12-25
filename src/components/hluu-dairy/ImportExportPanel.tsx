"use client";

import React, { useMemo, useRef, useState } from "react";
import {
  Upload,
  Download,
  FileSpreadsheet,
  FileJson,
  Printer,
  Trash2,
  Package,
  AlertCircle,
  CheckCircle2,
} from "lucide-react";
import type {
  Card,
  CollectionBackup,
  Deck,
  Note,
  NoteType,
} from "@/lib/hluu-dairy/types";
import type { HluuCollectionState } from "@/lib/hluu-dairy/storage";
import { exportBackup, importBackup, clearAllHluuData } from "@/lib/hluu-dairy/storage";
import { exportCardsToCsv, parseDelimited, stripHtml } from "@/lib/hluu-dairy/parsers";

export interface ApkgMergePayload {
  decks: Deck[];
  noteTypes: NoteType[];
  notes: Note[];
  cards: Card[];
  media: HluuCollectionState["media"];
}

export interface ImportExportPanelProps {
  collection: HluuCollectionState;
  onReplaceCollection: (next: HluuCollectionState) => void;
  onImportApkgResult: (payload: ApkgMergePayload) => void;
  onImportDelimitedRows: (
    deckId: string,
    rows: { front: string; back: string; tags: string[] }[]
  ) => void;
  onNotify?: (message: string, tone?: "info" | "success" | "warn") => void;
}

export default function ImportExportPanel({
  collection,
  onReplaceCollection,
  onImportApkgResult,
  onImportDelimitedRows,
  onNotify,
}: ImportExportPanelProps) {
  const [apkgBusy, setApkgBusy] = useState(false);
  const [apkgStatus, setApkgStatus] = useState<{
    kind: "ok" | "err";
    text: string;
    warnings?: string[];
  } | null>(null);
  const [draggingApkg, setDraggingApkg] = useState(false);

  const [backupMode, setBackupMode] = useState<"merge" | "replace">("merge");
  const [clearConfirm, setClearConfirm] = useState(false);

  // CSV / TSV mapper state
  const [csvText, setCsvText] = useState("");
  const [csvDelimiter, setCsvDelimiter] = useState<"auto" | "\t" | "," | ";">("auto");
  const [csvHasHeader, setCsvHasHeader] = useState(false);
  const [csvFrontCol, setCsvFrontCol] = useState(0);
  const [csvBackCol, setCsvBackCol] = useState(1);
  const [csvTagCol, setCsvTagCol] = useState<number>(-1);
  const [csvTargetDeckId, setCsvTargetDeckId] = useState<string>(
    collection.decks.find((d) => !d.isFiltered)?.id ?? collection.decks[0]?.id ?? ""
  );

  const apkgInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const csvInputRef = useRef<HTMLInputElement | null>(null);

  const parsedCsv = useMemo(() => {
    if (!csvText.trim()) return { rows: [] as string[][], detectedDelimiter: "\t" };
    return parseDelimited(csvText, csvDelimiter);
  }, [csvText, csvDelimiter]);

  const dataRows = useMemo(() => {
    if (parsedCsv.rows.length === 0) return [];
    return csvHasHeader ? parsedCsv.rows.slice(1) : parsedCsv.rows;
  }, [parsedCsv.rows, csvHasHeader]);

  const maxCols = useMemo(
    () => Math.max(2, ...parsedCsv.rows.slice(0, 10).map((r) => r.length)),
    [parsedCsv.rows]
  );

  const handleApkgFile = async (file: File | undefined) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith(".apkg")) {
      setApkgStatus({ kind: "err", text: "Please select a .apkg Anki package file." });
      return;
    }
    setApkgBusy(true);
    setApkgStatus(null);
    try {
      const { importApkgFile } = await import("@/lib/hluu-dairy/apkg");
      const res = await importApkgFile(file, {
        defaultPresetId: collection.settings.activePresetId,
        rolloverHour: collection.settings.rolloverHour,
      });
      onImportApkgResult({
        decks: res.decks,
        noteTypes: res.noteTypes,
        notes: res.notes,
        cards: res.cards,
        media: res.media,
      });
      setApkgStatus({
        kind: "ok",
        text: `Imported ${res.summary.deckCount} decks, ${res.summary.noteCount} notes, ${res.summary.cardCount} cards, and ${res.summary.mediaCount} media files.`,
        warnings: res.warnings,
      });
      onNotify?.(`Imported ${res.summary.cardCount} cards from ${file.name}.`, "success");
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Failed to import .apkg file.";
      setApkgStatus({ kind: "err", text: msg });
      onNotify?.(msg, "warn");
    } finally {
      setApkgBusy(false);
    }
  };

  const handleDownloadJson = () => {
    const payload = exportBackup(collection);
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hluu-dairy-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.("JSON backup exported.", "success");
  };

  const handleImportJson = async (file: File | undefined) => {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as CollectionBackup;
      const next = await importBackup(parsed, backupMode);
      onReplaceCollection(next);
      onNotify?.(
        `Backup ${backupMode === "replace" ? "restored" : "merged"} (${next.cards.length} cards).`,
        "success"
      );
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Invalid JSON backup file.";
      onNotify?.(msg, "warn");
    }
  };

  const handleExportCsv = (delimiter: "\t" | ",") => {
    const deckMap = new Map(collection.decks.map((d) => [d.id, d.name] as const));
    const noteMap = new Map(collection.notes.map((n) => [n.id, n] as const));
    const ntMap = new Map(collection.noteTypes.map((nt) => [nt.id, nt] as const));
    const rows: {
      deck: string;
      noteType: string;
      front: string;
      back: string;
      tags: string[];
    }[] = [];
    const seenNotes = new Set<string>();
    for (const c of collection.cards) {
      const n = noteMap.get(c.noteId);
      if (!n || seenNotes.has(n.id)) continue;
      seenNotes.add(n.id);
      const nt = ntMap.get(n.noteTypeId);
      const f0 = nt?.fields[0]?.name ?? Object.keys(n.fields)[0] ?? "Front";
      const f1 = nt?.fields[1]?.name ?? Object.keys(n.fields)[1] ?? "Back";
      rows.push({
        deck: deckMap.get(c.deckId) ?? "Default",
        noteType: nt?.name ?? "Basic",
        front: stripHtml(n.fields[f0] ?? ""),
        back: stripHtml(n.fields[f1] ?? ""),
        tags: n.tags,
      });
    }
    const content = exportCardsToCsv(rows, delimiter);
    const blob = new Blob([content], {
      type: delimiter === "," ? "text/csv;charset=utf-8" : "text/tab-separated-values;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `hluu-dairy-cards.${delimiter === "," ? "csv" : "tsv"}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${rows.length} notes.`, "success");
  };

  const handleImportCsvRows = () => {
    if (dataRows.length === 0 || !csvTargetDeckId) return;
    const mapped = dataRows
      .map((r) => {
        const front = (r[csvFrontCol] ?? "").trim();
        const back = (r[csvBackCol] ?? "").trim();
        const rawTags = csvTagCol >= 0 ? (r[csvTagCol] ?? "") : "";
        const tags = rawTags
          .split(/[\s,]+/)
          .map((s) => s.trim())
          .filter(Boolean);
        return { front, back, tags };
      })
      .filter((r) => r.front.length > 0);
    if (mapped.length === 0) {
      onNotify?.("No non-empty rows found in mapped Front column.", "warn");
      return;
    }
    onImportDelimitedRows(csvTargetDeckId, mapped);
    setCsvText("");
    onNotify?.(`Imported ${mapped.length} cards from CSV/TSV.`, "success");
  };

  const handlePrintSheet = () => {
    const win = window.open("", "_blank", "noopener,noreferrer");
    if (!win) {
      onNotify?.("Pop-up blocked. Allow pop-ups to print study sheet.", "warn");
      return;
    }
    const deckMap = new Map(collection.decks.map((d) => [d.id, d.name] as const));
    const noteMap = new Map(collection.notes.map((n) => [n.id, n] as const));
    const seen = new Set<string>();
    const items: string[] = [];
    for (const c of collection.cards) {
      const n = noteMap.get(c.noteId);
      if (!n || seen.has(n.id)) continue;
      seen.add(n.id);
      const vals = Object.values(n.fields).map((v) => stripHtml(v).trim());
      const front = (vals[0] ?? "").replace(/</g, "&lt;");
      const back = (vals[1] ?? "").replace(/</g, "&lt;");
      const deckName = (deckMap.get(c.deckId) ?? "").replace(/</g, "&lt;");
      items.push(
        `<tr><td><strong>${front}</strong><div class="d">${deckName}</div></td><td>${back}</td></tr>`
      );
    }
    win.document.write(`<!doctype html><html><head><title>Hluu Dairy Study Sheet</title>
      <style>
        body{font-family:system-ui,sans-serif;padding:24px;color:#111}
        h1{font-size:18px;margin-bottom:12px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border:1px solid #ddd;padding:8px;vertical-align:top;text-align:left}
        th{background:#f5f5f5}
        .d{color:#666;font-size:10px;margin-top:4px}
      </style></head><body>
      <h1>Hluu Dairy Study Sheet (${items.length} notes)</h1>
      <table><thead><tr><th>Front / Prompt</th><th>Back / Answer</th></tr></thead><tbody>${items.join("")}</tbody></table>
      <script>window.print();</script></body></html>`);
    win.document.close();
  };

  const handleClearData = async () => {
    await clearAllHluuData();
    const { loadCollection } = await import("@/lib/hluu-dairy/storage");
    const fresh = await loadCollection();
    onReplaceCollection(fresh);
    setClearConfirm(false);
    onNotify?.("Local data cleared and starter collection restored.", "info");
  };

  return (
    <div className="space-y-4">
      {/* .apkg Dropzone */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#3A2148] border border-white/[0.08] flex items-center justify-center">
              <Package className="w-4 h-4 text-[#F3D7A1]" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-[#F6EFE6]">Import Anki Deck (.apkg)</h3>
              <p className="text-xs text-[#F6EFE6]/50">
                100% client-side SQLite & media extraction with zero uploads
              </p>
            </div>
          </div>
        </div>

        <input
          ref={apkgInputRef}
          type="file"
          accept=".apkg"
          className="hidden"
          onChange={(e) => handleApkgFile(e.target.files?.[0])}
        />
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDraggingApkg(true);
          }}
          onDragLeave={() => setDraggingApkg(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDraggingApkg(false);
            handleApkgFile(e.dataTransfer.files?.[0]);
          }}
          onClick={() => !apkgBusy && apkgInputRef.current?.click()}
          className={`rounded-2xl border-2 border-dashed p-8 text-center cursor-pointer transition-[border-color,background-color] ${
            draggingApkg
              ? "border-[#E7A0B6] bg-[#3A2148]/50"
              : "border-white/[0.12] bg-[#0A0714]/50 hover:border-[#E7A0B6]/50"
          }`}
        >
          <Upload className="w-6 h-6 text-[#E7A0B6] mx-auto mb-2" />
          <p className="text-sm font-medium text-[#F6EFE6]">
            {apkgBusy ? "Parsing Anki package..." : "Drop an .apkg file here or click to browse"}
          </p>
          <p className="text-xs text-[#F6EFE6]/45 mt-1">
            Supports Anki2 & Anki21 decks, cloze cards, tags, and embedded images/audio
          </p>
        </div>

        {apkgStatus && (
          <div
            className={`rounded-xl border px-3.5 py-2.5 text-xs space-y-1 ${
              apkgStatus.kind === "ok"
                ? "border-[#8CC8A2]/40 bg-[#8CC8A2]/10 text-[#8CC8A2]"
                : "border-[#C4786A]/45 bg-[#C4786A]/10 text-[#C4786A]"
            }`}
          >
            <div className="flex items-center gap-2 font-medium">
              {apkgStatus.kind === "ok" ? (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 shrink-0" />
              )}
              <span>{apkgStatus.text}</span>
            </div>
            {apkgStatus.warnings && apkgStatus.warnings.length > 0 && (
              <ul className="list-disc pl-5 text-[#F3D7A1]/85 space-y-0.5">
                {apkgStatus.warnings.slice(0, 4).map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>

      {/* JSON Backup & Print */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <FileJson className="w-4 h-4 text-[#E7A0B6]" />
            <h3 className="text-sm font-semibold text-[#F6EFE6]">JSON Collection Backup</h3>
          </div>
          <p className="text-xs text-[#F6EFE6]/55">
            Includes all decks, presets, FSRS-5 memory states, review logs, and media.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadJson}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] px-3.5 py-2 text-xs font-semibold hover:opacity-90"
            >
              <Download className="w-3.5 h-3.5" />
              Export Backup
            </button>
            <select
              value={backupMode}
              onChange={(e) => setBackupMode(e.target.value as "merge" | "replace")}
              aria-label="Backup import mode"
              className="rounded-xl bg-[#0A0714] border border-white/[0.08] px-2.5 py-2 text-xs text-[#F6EFE6]"
            >
              <option value="merge" className="bg-[#171233]">Merge with existing</option>
              <option value="replace" className="bg-[#171233]">Replace collection</option>
            </select>
            <input
              ref={jsonInputRef}
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={(e) => handleImportJson(e.target.files?.[0])}
            />
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3.5 py-2 text-xs text-[#F6EFE6] hover:bg-white/[0.08]"
            >
              <Upload className="w-3.5 h-3.5" />
              Import JSON
            </button>
          </div>
        </div>

        <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-3">
          <div className="flex items-center gap-2">
            <Printer className="w-4 h-4 text-[#F3D7A1]" />
            <h3 className="text-sm font-semibold text-[#F6EFE6]">Print & Spreadsheet Export</h3>
          </div>
          <p className="text-xs text-[#F6EFE6]/55">
            Export plain-text cards for spreadsheets or print a clean two-column study sheet.
          </p>
          <div className="flex flex-wrap items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => handleExportCsv("\t")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs text-[#F6EFE6] hover:bg-white/[0.08]"
            >
              <Download className="w-3.5 h-3.5" />
              Export TSV
            </button>
            <button
              type="button"
              onClick={() => handleExportCsv(",")}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-2 text-xs text-[#F6EFE6] hover:bg-white/[0.08]"
            >
              <Download className="w-3.5 h-3.5" />
              Export CSV
            </button>
            <button
              type="button"
              onClick={handlePrintSheet}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#3A2148] border border-white/[0.12] px-3.5 py-2 text-xs font-medium text-[#F3D7A1] hover:opacity-90"
            >
              <Printer className="w-3.5 h-3.5" />
              Print Study Sheet
            </button>
          </div>
        </div>
      </div>

      {/* CSV / TSV Mapper */}
      <div className="rounded-2xl bg-[#171233] border border-white/[0.08] p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#8CC8A2]" />
            <h3 className="text-sm font-semibold text-[#F6EFE6]">CSV / TSV Text Importer</h3>
          </div>
          <div className="flex items-center gap-2">
            <input
              ref={csvInputRef}
              type="file"
              accept=".csv,.tsv,.txt"
              className="hidden"
              onChange={async (e) => {
                const f = e.target.files?.[0];
                if (f) setCsvText(await f.text());
              }}
            />
            <button
              type="button"
              onClick={() => csvInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs text-[#F6EFE6]/85 hover:bg-white/[0.08]"
            >
              <Upload className="w-3.5 h-3.5" />
              Load .csv / .tsv
            </button>
          </div>
        </div>

        <textarea
          rows={4}
          value={csvText}
          onChange={(e) => setCsvText(e.target.value)}
          placeholder="Paste tab- or comma-separated lines: Front,Back,tags..."
          className="w-full rounded-xl bg-[#0A0714] border border-white/[0.08] px-3 py-2 text-xs text-[#F6EFE6] placeholder:text-[#F6EFE6]/35 focus:outline-none focus:border-[#E7A0B6]/60"
        />

        {parsedCsv.rows.length > 0 && (
          <div className="space-y-3 pt-1">
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
              <div>
                <label className="block text-[11px] text-[#F6EFE6]/50 mb-1">Delimiter</label>
                <select
                  value={csvDelimiter}
                  onChange={(e) =>
                    setCsvDelimiter(e.target.value as "auto" | "\t" | "," | ";")
                  }
                  className="w-full rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]"
                >
                  <option value="auto" className="bg-[#171233]">
                    Auto ({parsedCsv.detectedDelimiter === "\t" ? "Tab" : parsedCsv.detectedDelimiter})
                  </option>
                  <option value={"\t"} className="bg-[#171233]">Tab</option>
                  <option value="," className="bg-[#171233]">Comma</option>
                  <option value=";" className="bg-[#171233]">Semicolon</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#F6EFE6]/50 mb-1">Front Col</label>
                <select
                  value={csvFrontCol}
                  onChange={(e) => setCsvFrontCol(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]"
                >
                  {Array.from({ length: maxCols }, (_, i) => (
                    <option key={i} value={i} className="bg-[#171233]">Col {i + 1}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#F6EFE6]/50 mb-1">Back Col</label>
                <select
                  value={csvBackCol}
                  onChange={(e) => setCsvBackCol(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]"
                >
                  {Array.from({ length: maxCols }, (_, i) => (
                    <option key={i} value={i} className="bg-[#171233]">Col {i + 1}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#F6EFE6]/50 mb-1">Tags Col</label>
                <select
                  value={csvTagCol}
                  onChange={(e) => setCsvTagCol(Number(e.target.value))}
                  className="w-full rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]"
                >
                  <option value={-1} className="bg-[#171233]">None</option>
                  {Array.from({ length: maxCols }, (_, i) => (
                    <option key={i} value={i} className="bg-[#171233]">Col {i + 1}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] text-[#F6EFE6]/50 mb-1">Target Deck</label>
                <select
                  value={csvTargetDeckId}
                  onChange={(e) => setCsvTargetDeckId(e.target.value)}
                  className="w-full rounded-lg bg-[#0A0714] border border-white/[0.08] px-2 py-1.5 text-xs text-[#F6EFE6]"
                >
                  {collection.decks
                    .filter((d) => !d.isFiltered)
                    .map((d) => (
                      <option key={d.id} value={d.id} className="bg-[#171233]">
                        {d.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <label className="inline-flex items-center gap-1.5 text-[#F6EFE6]/70 cursor-pointer">
                <input
                  type="checkbox"
                  checked={csvHasHeader}
                  onChange={(e) => setCsvHasHeader(e.target.checked)}
                  className="accent-[#E7A0B6]"
                />
                Skip first row (header) · {dataRows.length} rows ready
              </label>
              <button
                type="button"
                onClick={handleImportCsvRows}
                className="rounded-xl bg-[#E7A0B6] text-[#0A0714] px-4 py-1.5 text-xs font-semibold hover:opacity-90"
              >
                Import {dataRows.length} Rows
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Danger zone */}
      <div className="rounded-2xl bg-[#171233] border border-[#C4786A]/30 p-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-xs font-semibold text-[#C4786A]">Reset Local Storage</h3>
          <p className="text-[11px] text-[#F6EFE6]/50">
            Clears IndexedDB cards, review logs, and media, then restores the starter deck.
          </p>
        </div>
        {!clearConfirm ? (
          <button
            type="button"
            onClick={() => setClearConfirm(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#C4786A]/15 border border-[#C4786A]/45 px-3 py-1.5 text-xs font-medium text-[#C4786A] hover:bg-[#C4786A]/25"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Clear All Data
          </button>
        ) : (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={handleClearData}
              className="rounded-xl bg-[#C4786A] text-[#0A0714] px-3 py-1.5 font-semibold hover:opacity-90"
            >
              Confirm Reset
            </button>
            <button
              type="button"
              onClick={() => setClearConfirm(false)}
              className="rounded-xl border border-white/[0.1] px-3 py-1.5 text-[#F6EFE6]/70"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
