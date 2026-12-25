"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  Clock,
  Download,
  ExternalLink,
  Film,
  FolderPlus,
  HardDrive,
  Headphones,
  LayoutGrid,
  LayoutList,
  Link2,
  ListMusic,
  Loader2,
  Maximize2,
  Minimize2,
  Music,
  Pause,
  Play,
  Plus,
  Radio,
  RefreshCw,
  Repeat,
  Repeat1,
  Search,
  Server,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  SlidersHorizontal,
  Sparkles,
  Square,
  Trash2,
  Upload,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import {
  DEFAULT_SETTINGS,
  SUPPORTED_FILE_ACCEPT,
  addItemToPlaylist,
  buildCompanionFetchUrl,
  checkQuotaForSize,
  classifyUrlSupport,
  clearAllHluData,
  clearItems,
  createId,
  deleteItem,
  deletePlaylist,
  deriveTitleFromFileName,
  detectMediaFromInput,
  formatBytes,
  formatDuration,
  formatEta,
  formatSpeed,
  getAllItemsMeta,
  getAllPlaylists,
  getItemBlob,
  getSettings,
  getStorageUsage,
  normalizeCompanionEndpoint,
  parseContentDispositionFileName,
  putItem,
  putPlaylist,
  removeItemFromPlaylist,
  sanitizeFileName,
  saveSettings,
  updateItemMeta,
  type HluMediaItem,
  type HluMediaMeta,
  type HluPlaylist,
  type HluSettings,
  type MediaKind,
  type StorageUsage,
  type UrlClassification,
} from "@/lib/hluloader/db";

export interface HluLoaderProps {
  onBack?: () => void;
  onToast?: (message: string, tone?: "info" | "success" | "error") => void;
  className?: string;
}

type ActiveTab = "library" | "queue" | "playlists" | "settings";
type LibraryFilter = "all" | "audio" | "video" | "offline";
type QueueStatus =
  | "queued"
  | "downloading"
  | "paused"
  | "completed"
  | "cors-blocked"
  | "error"
  | "canceled";

interface QueueJob {
  id: string;
  itemId: string;
  url: string;
  fetchUrl: string;
  sourceType: "direct-url" | "companion";
  title: string;
  fileName: string;
  kind: MediaKind;
  mimeType: string;
  extension: string;
  host: string;
  status: QueueStatus;
  receivedBytes: number;
  totalBytes: number;
  speedBps: number;
  etaSec: number | null;
  errorMessage?: string;
  createdAt: number;
  supportsRange: boolean;
}

interface ProbeInfo {
  url: string;
  kind: MediaKind;
  mimeType: string;
  extension: string;
  fileName: string;
  sizeBytes: number | null;
  acceptRanges: boolean;
  corsReadable: boolean;
  note?: string;
}

interface AudioGraphBinding {
  ctx: AudioContext;
  source: MediaElementAudioSourceNode;
  analyser: AnalyserNode;
}

const SPEED_OPTIONS = [0.75, 1, 1.25, 1.5, 1.75, 2];
const SLEEP_OPTIONS = [0, 15, 30, 60];
const MAX_CONCURRENT_DOWNLOADS = 2;

const EMPTY_USAGE: StorageUsage = {
  usageBytes: 0,
  quotaBytes: 0,
  libraryBytes: 0,
  itemCount: 0,
  offlineCount: 0,
  percentUsed: 0,
  estimateSupported: false,
  persisted: false,
};

function createAmbientDemoWav(durationSec = 18): {
  blob: Blob;
  durationSec: number;
  title: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
} {
  const sampleRate = 22050;
  const numChannels = 2;
  const numSamples = Math.floor(sampleRate * durationSec);
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset: number, str: string) => {
    for (let i = 0; i < str.length; i += 1) {
      view.setUint8(offset + i, str.charCodeAt(i));
    }
  };

  // Standard RIFF/WAVE PCM header
  writeStr(0, "RIFF");
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, "WAVE");
  writeStr(12, "fmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, "data");
  view.setUint32(40, dataSize, true);

  // Warm D-major candlelight ambient chord + soft bell harmonics + subtle rain noise
  const chord = [146.83, 185.0, 220.0, 293.66]; // D3, F#3, A3, D4
  const bellHits = [
    { start: 0.6, freq: 587.33, amp: 0.14, decay: 3.4 },
    { start: 4.5, freq: 440.0, amp: 0.13, decay: 3.8 },
    { start: 8.6, freq: 659.25, amp: 0.11, decay: 4.0 },
    { start: 12.4, freq: 587.33, amp: 0.12, decay: 4.2 },
    { start: 15.2, freq: 739.99, amp: 0.08, decay: 2.6 },
  ];

  // Deterministic lightweight noise generator for calm texture
  let seed = 0x51a7c2;
  let lastNoiseL = 0;
  let lastNoiseR = 0;
  const nextRand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296 - 0.5;
  };

  let offset = 44;
  for (let i = 0; i < numSamples; i += 1) {
    const t = i / sampleRate;
    const fadeIn = Math.min(1, t / 1.4);
    const fadeOut = Math.min(1, (durationSec - t) / 1.8);
    const masterEnv = fadeIn * fadeOut;

    const swell = 0.72 + 0.28 * Math.sin(2 * Math.PI * (t / 9.0));
    let padL = 0;
    let padR = 0;
    for (let c = 0; c < chord.length; c += 1) {
      const f = chord[c];
      const detune = c % 2 === 0 ? 1.0018 : 0.9984;
      const w1 = Math.sin(2 * Math.PI * f * t + c * 0.8);
      const w2 = Math.sin(2 * Math.PI * f * detune * t + c * 1.4);
      const weight = c === 0 ? 0.2 : 0.14;
      padL += (w1 * 0.7 + w2 * 0.3) * weight;
      padR += (w1 * 0.3 + w2 * 0.7) * weight;
    }

    let bellL = 0;
    let bellR = 0;
    for (let b = 0; b < bellHits.length; b += 1) {
      const hit = bellHits[b];
      if (t >= hit.start) {
        const dt = t - hit.start;
        const atk = Math.min(1, dt / 0.03);
        const env = atk * Math.exp(-dt / hit.decay);
        const tone =
          Math.sin(2 * Math.PI * hit.freq * dt) +
          0.25 * Math.sin(2 * Math.PI * hit.freq * 2 * dt) * Math.exp(-dt * 1.4);
        const pan = b % 2 === 0 ? 0.62 : 0.38;
        bellL += tone * hit.amp * env * pan;
        bellR += tone * hit.amp * env * (1 - pan);
      }
    }

    // Soft filtered air noise
    lastNoiseL = lastNoiseL * 0.92 + nextRand() * 0.08;
    lastNoiseR = lastNoiseR * 0.92 + nextRand() * 0.08;

    const sampleL = Math.max(-1, Math.min(1, (padL * swell + bellL + lastNoiseL * 0.16) * masterEnv * 0.65));
    const sampleR = Math.max(-1, Math.min(1, (padR * swell + bellR + lastNoiseR * 0.16) * masterEnv * 0.65));

    view.setInt16(offset, Math.round(sampleL * 32767), true);
    view.setInt16(offset + 2, Math.round(sampleR * 32767), true);
    offset += 4;
  }

  const blob = new Blob([buffer], { type: "audio/wav" });
  return {
    blob,
    durationSec,
    title: "Candlelight Drift (Offline Demo)",
    fileName: "candlelight-drift-demo.wav",
    mimeType: "audio/wav",
    sizeBytes: blob.size,
  };
}

function triggerDeviceDownload(blob: Blob, fileName: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = sanitizeFileName(fileName);
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  window.setTimeout(() => URL.revokeObjectURL(url), 4000);
}

interface FrequencyVisualizerProps {
  analyser: AnalyserNode | null;
  isPlaying: boolean;
  enabled: boolean;
  reducedMotion: boolean;
  isRemote: boolean;
  height?: number;
  barCount?: number;
}

function FrequencyVisualizer({
  analyser,
  isPlaying,
  enabled,
  reducedMotion,
  isRemote,
  height = 88,
  barCount = 44,
}: FrequencyVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const peaksRef = useRef<Float32Array>(new Float32Array(barCount));
  const smoothRef = useRef<Float32Array>(new Float32Array(barCount));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const parent = canvas.parentElement;
      const cssW = Math.max(120, parent?.clientWidth ?? 320);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(cssW * dpr);
      canvas.height = Math.round(height * dpr);
      canvas.style.width = `${cssW}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return cssW;
    };

    let width = resize();
    const ro =
      typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => {
            width = resize();
          })
        : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    const drawBars = (levels: Float32Array, drawPeaks: boolean) => {
      ctx.clearRect(0, 0, width, height);
      const gap = 3;
      const totalGap = gap * (barCount - 1);
      const barW = Math.max(2, (width - totalGap) / barCount);
      const baseLine = height - 4;
      const maxBarH = Math.max(10, height - 12);

      const grad = ctx.createLinearGradient(0, baseLine, 0, 4);
      grad.addColorStop(0, "rgba(231, 160, 182, 0.35)");
      grad.addColorStop(0.58, "#E7A0B6");
      grad.addColorStop(1, "#F3D7A1");

      for (let i = 0; i < barCount; i += 1) {
        const val = Math.max(0.05, Math.min(1, levels[i] ?? 0.05));
        const barH = Math.max(3, val * maxBarH);
        const x = i * (barW + gap);
        const y = baseLine - barH;
        const radius = Math.min(3, barW / 2);

        ctx.fillStyle = grad;
        ctx.beginPath();
        if (typeof ctx.roundRect === "function") {
          ctx.roundRect(x, y, barW, barH, radius);
        } else {
          ctx.rect(x, y, barW, barH);
        }
        ctx.fill();

        if (drawPeaks) {
          const peak = Math.max(val, peaksRef.current[i] ?? val);
          const py = baseLine - Math.min(maxBarH, peak * maxBarH) - 2;
          ctx.fillStyle = "rgba(243, 215, 161, 0.85)";
          ctx.fillRect(x, Math.max(2, py), barW, 2);
        }
      }
    };

    const staticLevels = new Float32Array(barCount);
    for (let i = 0; i < barCount; i += 1) {
      const center = Math.sin((i / (barCount - 1)) * Math.PI);
      staticLevels[i] = 0.08 + center * (isPlaying ? 0.34 : 0.12) + ((i * 7) % 5) * 0.025;
    }

    if (!enabled || reducedMotion || !isPlaying || !analyser || isRemote) {
      drawBars(staticLevels, false);
      return () => {
        ro?.disconnect();
      };
    }

    const bins = new Uint8Array(analyser.frequencyBinCount);
    let rafId = 0;
    let active = true;

    const tick = () => {
      if (!active) return;
      if (document.hidden) {
        rafId = 0;
        return;
      }

      analyser.getByteFrequencyData(bins);
      const step = Math.max(1, Math.floor((bins.length * 0.82) / barCount));

      for (let i = 0; i < barCount; i += 1) {
        const start = Math.min(bins.length - 1, Math.floor((i * bins.length * 0.82) / barCount));
        let sum = 0;
        for (let k = 0; k < step; k += 1) {
          sum += bins[Math.min(bins.length - 1, start + k)] ?? 0;
        }
        const raw = sum / (step * 255);
        const shaped = Math.pow(raw, 0.88);
        const prev = smoothRef.current[i] ?? 0;
        const next = shaped > prev ? prev * 0.35 + shaped * 0.65 : prev * 0.86 + shaped * 0.14;
        smoothRef.current[i] = next;
        peaksRef.current[i] = Math.max(next, (peaksRef.current[i] ?? 0) - 0.012);
      }

      drawBars(smoothRef.current, true);
      rafId = window.requestAnimationFrame(tick);
    };

    const handleVisibility = () => {
      if (!active) return;
      if (document.hidden && rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      } else if (!document.hidden && !rafId) {
        rafId = window.requestAnimationFrame(tick);
      }
    };

    document.addEventListener("visibilitychange", handleVisibility);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      active = false;
      if (rafId) window.cancelAnimationFrame(rafId);
      document.removeEventListener("visibilitychange", handleVisibility);
      ro?.disconnect();
    };
  }, [analyser, barCount, enabled, height, isPlaying, isRemote, reducedMotion]);

  return (
    <div className="relative w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#0A0714]/80 px-3 py-2">
      <canvas
        ref={canvasRef}
        className="block w-full"
        aria-label={isRemote ? "Audio level indicator for remote stream" : "Live audio frequency visualizer"}
      />
      {isRemote && (
        <span className="pointer-events-none absolute right-2.5 top-2 text-[10px] tracking-wide text-[#F6EFE6]/45">
          Save offline for live spectrum
        </span>
      )}
    </div>
  );
}

interface LibraryItemActionsProps {
  item: HluMediaMeta;
  isOffline: boolean;
  confirmDeleteId: string | null;
  onSaveToDevice: (item: HluMediaMeta) => void;
  onRetry: (item: HluMediaMeta) => void;
  onTogglePicker: (itemId: string) => void;
  onRequestDelete: (itemId: string | null) => void;
  onConfirmDelete: (itemId: string) => void;
}

function LibraryItemActions({
  item,
  isOffline,
  confirmDeleteId,
  onSaveToDevice,
  onRetry,
  onTogglePicker,
  onRequestDelete,
  onConfirmDelete,
}: LibraryItemActionsProps) {
  return (
    <div className="flex shrink-0 items-center gap-1">
      {isOffline ? (
        <button
          type="button"
          onClick={() => onSaveToDevice(item)}
          className="rounded-lg p-1.5 text-[#F6EFE6]/55 transition-colors hover:bg-white/[0.06] hover:text-[#F3D7A1]"
          title="Save copy to device"
          aria-label="Save copy to device"
        >
          <Download className="h-3.5 w-3.5" />
        </button>
      ) : item.sourceUrl ? (
        <button
          type="button"
          onClick={() => onRetry(item)}
          className="rounded-lg p-1.5 text-[#F6EFE6]/55 transition-colors hover:bg-white/[0.06] hover:text-[#F3D7A1]"
          title="Retry offline save"
          aria-label="Retry offline save"
        >
          <RefreshCw className="h-3.5 w-3.5" />
        </button>
      ) : null}

      <button
        type="button"
        onClick={() => onTogglePicker(item.id)}
        className="rounded-lg p-1.5 text-[#F6EFE6]/55 transition-colors hover:bg-white/[0.06] hover:text-[#F3D7A1]"
        title="Add to playlist"
        aria-label="Add to playlist"
      >
        <FolderPlus className="h-3.5 w-3.5" />
      </button>

      {confirmDeleteId === item.id ? (
        <div className="flex items-center gap-1.5 rounded-lg border border-[#C4786A]/35 bg-[#C4786A]/15 px-2 py-0.5 text-[10px]">
          <button
            type="button"
            onClick={() => onConfirmDelete(item.id)}
            className="font-semibold text-[#C4786A] hover:underline"
          >
            Delete
          </button>
          <button
            type="button"
            onClick={() => onRequestDelete(null)}
            className="text-[#F6EFE6]/65"
          >
            Cancel
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onRequestDelete(item.id)}
          className="rounded-lg p-1.5 text-[#F6EFE6]/45 transition-colors hover:bg-[#C4786A]/15 hover:text-[#C4786A]"
          title="Delete"
          aria-label="Delete"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}

interface LibraryPlaylistPickerProps {
  itemId: string;
  playlists: HluPlaylist[];
  layout: "grid" | "list";
  onCreateFirst: () => void;
  onToggleItem: (playlistId: string, itemId: string) => void;
}

function LibraryPlaylistPicker({
  itemId,
  playlists,
  layout,
  onCreateFirst,
  onToggleItem,
}: LibraryPlaylistPickerProps) {
  const wrapperClass =
    layout === "grid"
      ? "mt-2.5 rounded-xl border border-white/[0.08] bg-[#0A0714]/85 p-2 text-xs"
      : "flex flex-wrap items-center gap-1.5 border-t border-white/[0.06] bg-[#0A0714]/65 px-4 py-2 text-xs";

  if (playlists.length === 0) {
    return (
      <div className={wrapperClass}>
        <button
          type="button"
          onClick={onCreateFirst}
          className="text-left text-[#F3D7A1] hover:underline"
        >
          Create your first playlist
        </button>
      </div>
    );
  }

  return (
    <div className={wrapperClass}>
      {layout === "list" && (
        <span className="mr-1 text-[11px] text-[#F6EFE6]/45">Playlists:</span>
      )}
      {playlists.map((pl) => {
        const inPl = pl.itemIds.includes(itemId);
        return (
          <button
            key={pl.id}
            type="button"
            onClick={() => onToggleItem(pl.id, itemId)}
            className={`flex items-center justify-between gap-1 rounded-lg px-2 py-1 text-[11px] transition-colors ${
              layout === "grid" ? "w-full text-left" : "border"
            } ${
              inPl
                ? "border-[#E7A0B6]/45 bg-[#3A2148] text-[#F3D7A1]"
                : "border-white/[0.08] text-[#F6EFE6]/70 hover:bg-[#3A2148]/50"
            }`}
          >
            <span className="truncate">{pl.name}</span>
            {inPl ? (
              <Check className="h-3 w-3 shrink-0 text-[#F3D7A1]" />
            ) : layout === "list" ? (
              <Plus className="h-3 w-3 shrink-0" />
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export default function HluLoader({ onBack, onToast, className = "" }: HluLoaderProps) {
  // Navigation & layout
  const [activeTab, setActiveTab] = useState<ActiveTab>("library");
  const [theaterOpen, setTheaterOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);

  // Storage & persisted data
  const [hydrated, setHydrated] = useState(false);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const [items, setItems] = useState<HluMediaMeta[]>([]);
  const [playlists, setPlaylists] = useState<HluPlaylist[]>([]);
  const [settings, setSettings] = useState<HluSettings>(DEFAULT_SETTINGS);
  const [usage, setUsage] = useState<StorageUsage>(EMPTY_USAGE);

  // Toast (internal minimal fallback if parent doesn't supply onToast)
  const [localToast, setLocalToast] = useState<{ msg: string; tone: "info" | "success" | "error" } | null>(null);

  // Importer state
  const [urlInput, setUrlInput] = useState("");
  const [probeBusy, setProbeBusy] = useState(false);
  const [probeInfo, setProbeInfo] = useState<ProbeInfo | null>(null);
  const [probeError, setProbeError] = useState<string | null>(null);
  const [isImportingFile, setIsImportingFile] = useState(false);

  // Library controls
  const [searchQuery, setSearchQuery] = useState("");
  const [filterKind, setFilterKind] = useState<LibraryFilter>("all");
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [playlistPickerItemId, setPlaylistPickerItemId] = useState<string | null>(null);

  // Queue state
  const [queueJobs, setQueueJobs] = useState<QueueJob[]>([]);

  // Playlist management
  const [selectedPlaylistId, setSelectedPlaylistId] = useState<string | null>(null);
  const [newPlaylistName, setNewPlaylistName] = useState("");
  const [newPlaylistDesc, setNewPlaylistDesc] = useState("");
  const [confirmDeletePlaylistId, setConfirmDeletePlaylistId] = useState<string | null>(null);

  // Settings drafts
  const [endpointDraft, setEndpointDraft] = useState("");
  const [endpointError, setEndpointError] = useState<string | null>(null);
  const [confirmClearMode, setConfirmClearMode] = useState<"none" | "library" | "all">("none");

  // Playback state
  const [playQueueIds, setPlayQueueIds] = useState<string[]>([]);
  const [activeItemId, setActiveItemId] = useState<string | null>(null);
  const [activeMediaUrl, setActiveMediaUrl] = useState<string | null>(null);
  const [activeMediaIsBlob, setActiveMediaIsBlob] = useState(false);
  const [mediaLoadError, setMediaLoadError] = useState<string | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(DEFAULT_SETTINGS.defaultVolume);
  const [muted, setMuted] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(DEFAULT_SETTINGS.defaultPlaybackRate);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [sleepRemainingSec, setSleepRemainingSec] = useState(0);
  const [showSleepMenu, setShowSleepMenu] = useState(false);
  const [analyserNode, setAnalyserNode] = useState<AnalyserNode | null>(null);

  // Stable refs
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const offlineAudioRef = useRef<HTMLAudioElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const offlineVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const audioBindingsRef = useRef<WeakMap<HTMLMediaElement, AudioGraphBinding>>(new WeakMap());
  const activeObjectUrlRef = useRef<string | null>(null);
  const activeControllersRef = useRef<Map<string, AbortController>>(new Map());
  const partialChunksRef = useRef<Map<string, Uint8Array[]>>(new Map());
  const queueJobsRef = useRef<QueueJob[]>([]);
  const toastTimerRef = useRef<number | null>(null);
  const sleepDeadlineRef = useRef<number | null>(null);
  const dragDepthRef = useRef(0);
  const playbackEndHandlerRef = useRef<() => void>(() => {});
  const mediaLoadSeqRef = useRef(0);

  useEffect(() => {
    queueJobsRef.current = queueJobs;
  }, [queueJobs]);

  const notify = useCallback(
    (msg: string, tone: "info" | "success" | "error" = "info") => {
      if (onToast) {
        onToast(msg, tone);
      } else {
        setLocalToast({ msg, tone });
        if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
        toastTimerRef.current = window.setTimeout(() => setLocalToast(null), 3600);
      }
    },
    [onToast]
  );

  // Respect prefers-reduced-motion
  useEffect(() => {
    if (typeof window === "undefined" || !window.matchMedia) return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const refreshStorageUsage = useCallback(async () => {
    const next = await getStorageUsage();
    setUsage(next);
  }, []);

  const reloadLibrary = useCallback(async () => {
    try {
      const [loadedItems, loadedPlaylists, loadedSettings] = await Promise.all([
        getAllItemsMeta(),
        getAllPlaylists(),
        getSettings(),
      ]);
      setItems(loadedItems);
      setPlaylists(loadedPlaylists);
      setSettings(loadedSettings);
      setEndpointDraft(loadedSettings.companionEndpoint);
      setVolume(loadedSettings.defaultVolume);
      setPlaybackRate(loadedSettings.defaultPlaybackRate);
      setSelectedPlaylistId((prev) =>
        prev && loadedPlaylists.some((p) => p.id === prev)
          ? prev
          : loadedPlaylists[0]?.id ?? null
      );
      const nextUsage = await getStorageUsage();
      setUsage(nextUsage);
      setStorageWarning(null);
    } catch (err) {
      setStorageWarning(
        err instanceof Error
          ? err.message
          : "Offline browser storage could not be initialized."
      );
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    void reloadLibrary();
  }, [reloadLibrary]);

  // Cleanup on unmount
  useEffect(() => {
    const controllers = activeControllersRef.current;
    const chunksMap = partialChunksRef.current;
    return () => {
      controllers.forEach((ctrl) => ctrl.abort());
      controllers.clear();
      chunksMap.clear();
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }
      if (toastTimerRef.current) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const urlClassification: UrlClassification = useMemo(
    () => classifyUrlSupport(urlInput),
    [urlInput]
  );

  // Clear stale probe info when URL changes
  useEffect(() => {
    setProbeInfo((prev) => (prev && prev.url === urlInput.trim() ? prev : null));
    setProbeError(null);
  }, [urlInput]);

  const activeItem = useMemo(
    () => items.find((i) => i.id === activeItemId) ?? null,
    [items, activeItemId]
  );

  const getActiveMediaElement = useCallback((): HTMLMediaElement | null => {
    if (!activeItem) return null;
    if (activeItem.kind === "video") {
      return activeMediaIsBlob ? offlineVideoRef.current : remoteVideoRef.current;
    }
    return activeMediaIsBlob ? offlineAudioRef.current : remoteAudioRef.current;
  }, [activeItem, activeMediaIsBlob]);

  const pauseAllMediaElements = useCallback(() => {
    [
      offlineAudioRef.current,
      remoteAudioRef.current,
      offlineVideoRef.current,
      remoteVideoRef.current,
    ].forEach((el) => {
      if (el && !el.paused) {
        el.pause();
      }
    });
  }, []);

  const ensureAnalyserForElement = useCallback(
    (el: HTMLMediaElement | null): AnalyserNode | null => {
      if (!el || typeof window === "undefined") return null;
      const existing = audioBindingsRef.current.get(el);
      if (existing) {
        if (existing.ctx.state === "suspended") {
          void existing.ctx.resume().catch(() => {});
        }
        return existing.analyser;
      }
      try {
        const AudioCtx =
          window.AudioContext ||
          (window as unknown as { webkitAudioContext: typeof AudioContext })
            .webkitAudioContext;
        if (!AudioCtx) return null;
        const ctx = new AudioCtx();
        const source = ctx.createMediaElementSource(el);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        analyser.smoothingTimeConstant = 0.82;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        audioBindingsRef.current.set(el, { ctx, source, analyser });
        if (ctx.state === "suspended") {
          void ctx.resume().catch(() => {});
        }
        return analyser;
      } catch {
        return null;
      }
    },
    []
  );

  // Sync volume/mute/rate across media elements
  useEffect(() => {
    [
      offlineAudioRef.current,
      remoteAudioRef.current,
      offlineVideoRef.current,
      remoteVideoRef.current,
    ].forEach((el) => {
      if (!el) return;
      el.volume = muted ? 0 : volume;
      el.muted = muted;
      el.playbackRate = playbackRate;
    });
  }, [volume, muted, playbackRate, activeItemId, activeMediaIsBlob]);

  // Play a media item cleanly (loads Blob from IndexedDB when saved offline)
  const playItemById = useCallback(
    async (itemId: string, queueContext?: string[]) => {
      const target = items.find((i) => i.id === itemId);
      if (!target) return;

      const seq = ++mediaLoadSeqRef.current;
      pauseAllMediaElements();
      setMediaLoadError(null);
      setCurrentTime(0);
      setDuration(target.durationSec ?? 0);

      if (queueContext && queueContext.length > 0) {
        setPlayQueueIds(queueContext);
      } else if (!playQueueIds.includes(itemId)) {
        setPlayQueueIds(items.map((i) => i.id));
      }

      setActiveItemId(itemId);

      // Revoke previous blob URL safely
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }

      let nextSrc = "";
      let isBlob = false;

      if (target.hasBlob || target.savedOffline) {
        try {
          const blob = await getItemBlob(itemId);
          if (seq !== mediaLoadSeqRef.current) return;
          if (blob && blob.size > 0) {
            nextSrc = URL.createObjectURL(blob);
            activeObjectUrlRef.current = nextSrc;
            isBlob = true;
          }
        } catch {
          // Fall through to remote URL if available
        }
      }

      if (!nextSrc && target.sourceUrl) {
        nextSrc = target.sourceUrl;
        isBlob = false;
      }

      if (!nextSrc) {
        setActiveMediaUrl(null);
        setActiveMediaIsBlob(false);
        setIsPlaying(false);
        setMediaLoadError("No offline file or remote stream URL is available for this item.");
        return;
      }

      setActiveMediaIsBlob(isBlob);
      setActiveMediaUrl(nextSrc);

      if (target.kind === "video") {
        setTheaterOpen(true);
      }

      // Increment play count quietly
      void updateItemMeta(itemId, {
        playCount: (target.playCount ?? 0) + 1,
        lastPlayedAt: Date.now(),
      }).then((updated) => {
        if (updated) {
          setItems((prev) => prev.map((it) => (it.id === itemId ? updated : it)));
        }
      });

      // Defer element load/play until React updates src on the proper element
      window.requestAnimationFrame(() => {
        if (seq !== mediaLoadSeqRef.current) return;
        const el =
          target.kind === "video"
            ? isBlob
              ? offlineVideoRef.current
              : remoteVideoRef.current
            : isBlob
              ? offlineAudioRef.current
              : remoteAudioRef.current;

        if (!el) return;
        if (el.src !== nextSrc) {
          el.src = nextSrc;
          el.load();
        }
        el.volume = muted ? 0 : volume;
        el.muted = muted;
        el.playbackRate = playbackRate;

        if (isBlob) {
          const node = ensureAnalyserForElement(el);
          setAnalyserNode(node);
        } else {
          setAnalyserNode(null);
        }

        el.play()
          .then(() => {
            if (seq === mediaLoadSeqRef.current) setIsPlaying(true);
          })
          .catch(() => {
            if (seq === mediaLoadSeqRef.current) {
              setIsPlaying(false);
            }
          });
      });
    },
    [
      ensureAnalyserForElement,
      items,
      muted,
      pauseAllMediaElements,
      playQueueIds,
      playbackRate,
      volume,
    ]
  );

  const togglePlayPause = useCallback(() => {
    if (!activeItem) {
      if (items.length > 0) void playItemById(items[0].id);
      return;
    }
    const el = getActiveMediaElement();
    if (!el || !activeMediaUrl) {
      void playItemById(activeItem.id);
      return;
    }
    if (el.paused) {
      if (activeMediaIsBlob) {
        const node = ensureAnalyserForElement(el);
        setAnalyserNode(node);
      }
      el.play()
        .then(() => setIsPlaying(true))
        .catch(() => setIsPlaying(false));
    } else {
      el.pause();
      setIsPlaying(false);
    }
  }, [
    activeItem,
    activeMediaIsBlob,
    activeMediaUrl,
    ensureAnalyserForElement,
    getActiveMediaElement,
    items,
    playItemById,
  ]);

  const handleTrackStep = useCallback(
    (direction: 1 | -1, fromEnd = false) => {
      const pool = playQueueIds.filter((id) => items.some((i) => i.id === id));
      const list = pool.length > 0 ? pool : items.map((i) => i.id);
      if (list.length === 0) return;

      if (fromEnd && settings.repeatMode === "one" && activeItemId) {
        const el = getActiveMediaElement();
        if (el) {
          el.currentTime = 0;
          void el.play().catch(() => {});
          setIsPlaying(true);
        }
        return;
      }

      if (settings.shuffle && list.length > 1) {
        const candidates = list.filter((id) => id !== activeItemId);
        const pick = candidates[Math.floor(Math.random() * candidates.length)];
        void playItemById(pick, list);
        return;
      }

      const currentIdx = activeItemId ? list.indexOf(activeItemId) : -1;
      let nextIdx = currentIdx + direction;

      if (nextIdx >= list.length) {
        if (fromEnd && settings.repeatMode === "off" && !settings.autoPlayNext) {
          setIsPlaying(false);
          return;
        }
        if (fromEnd && settings.repeatMode === "off") {
          setIsPlaying(false);
          return;
        }
        nextIdx = 0;
      } else if (nextIdx < 0) {
        nextIdx = list.length - 1;
      }

      void playItemById(list[nextIdx], list);
    },
    [
      activeItemId,
      getActiveMediaElement,
      items,
      playItemById,
      playQueueIds,
      settings.autoPlayNext,
      settings.repeatMode,
      settings.shuffle,
    ]
  );

  useEffect(() => {
    playbackEndHandlerRef.current = () => {
      if (settings.repeatMode === "one") {
        handleTrackStep(1, true);
      } else if (settings.autoPlayNext || settings.repeatMode === "all") {
        handleTrackStep(1, true);
      } else {
        setIsPlaying(false);
      }
    };
  }, [handleTrackStep, settings.autoPlayNext, settings.repeatMode]);

  // Sleep timer countdown
  useEffect(() => {
    if (sleepMinutes <= 0) {
      sleepDeadlineRef.current = null;
      setSleepRemainingSec(0);
      return;
    }
    const deadline = Date.now() + sleepMinutes * 60 * 1000;
    sleepDeadlineRef.current = deadline;
    setSleepRemainingSec(sleepMinutes * 60);

    const timer = window.setInterval(() => {
      if (!sleepDeadlineRef.current) return;
      const rem = Math.max(0, Math.ceil((sleepDeadlineRef.current - Date.now()) / 1000));
      setSleepRemainingSec(rem);
      if (rem <= 0) {
        pauseAllMediaElements();
        setIsPlaying(false);
        setSleepMinutes(0);
        sleepDeadlineRef.current = null;
        notify("Sleep timer paused playback.", "info");
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [notify, pauseAllMediaElements, sleepMinutes]);

  // Keyboard shortcuts when user isn't typing in a field
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      ) {
        return;
      }
      if (!activeItem) return;
      if (e.code === "Space") {
        e.preventDefault();
        togglePlayPause();
      } else if (e.code === "ArrowRight") {
        const el = getActiveMediaElement();
        if (el) el.currentTime = Math.min(el.duration || Infinity, el.currentTime + 5);
      } else if (e.code === "ArrowLeft") {
        const el = getActiveMediaElement();
        if (el) el.currentTime = Math.max(0, el.currentTime - 5);
      } else if (e.key.toLowerCase() === "m") {
        setMuted((prev) => !prev);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [activeItem, getActiveMediaElement, togglePlayPause]);

  // Settings updater
  const updateSettings = useCallback(async (patch: Partial<HluSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const next = await saveSettings(patch);
      setSettings(next);
    } catch {
      // Keep local UI responsive even if IDB fails
    }
  }, []);

  // Smart HEAD Probe
  const handleInspectUrl = useCallback(async () => {
    const cls = classifyUrlSupport(urlInput);
    if (!cls.supported || !cls.normalizedUrl) {
      setProbeError(cls.message ?? "Enter a valid direct media URL.");
      return;
    }

    setProbeBusy(true);
    setProbeError(null);
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5000);

    try {
      const res = await fetch(cls.normalizedUrl, {
        method: "HEAD",
        mode: "cors",
        signal: controller.signal,
      });
      const contentType = res.headers.get("content-type");
      const contentLength = Number(res.headers.get("content-length") ?? 0);
      const acceptRanges = (res.headers.get("accept-ranges") ?? "").toLowerCase().includes("bytes");
      const dispositionName = parseContentDispositionFileName(
        res.headers.get("content-disposition")
      );
      const detected = detectMediaFromInput(
        dispositionName || cls.fileName || cls.normalizedUrl,
        contentType
      );

      setProbeInfo({
        url: cls.normalizedUrl,
        kind: detected.kind,
        mimeType: detected.mimeType,
        extension: detected.extension,
        fileName: sanitizeFileName(
          dispositionName || cls.fileName || `media.${detected.extension}`,
          detected.extension
        ),
        sizeBytes: Number.isFinite(contentLength) && contentLength > 0 ? contentLength : null,
        acceptRanges,
        corsReadable: true,
        note: res.ok
          ? undefined
          : `Server responded with HTTP ${res.status}. Download may fail unless authorized.`,
      });
    } catch {
      const fallbackDetected = detectMediaFromInput(cls.fileName || cls.normalizedUrl);
      setProbeInfo({
        url: cls.normalizedUrl,
        kind: cls.kind ?? fallbackDetected.kind,
        mimeType: cls.mimeType ?? fallbackDetected.mimeType,
        extension: cls.extension ?? fallbackDetected.extension,
        fileName: cls.fileName ?? "media",
        sizeBytes: null,
        acceptRanges: false,
        corsReadable: false,
        note: "HEAD probe was blocked by CORS or server policy. You can still try saving offline or streaming directly.",
      });
    } finally {
      window.clearTimeout(timeout);
      setProbeBusy(false);
    }
  }, [urlInput]);

  // Streaming download engine
  const executeJob = useCallback(
    async (job: QueueJob) => {
      const existingCtrl = activeControllersRef.current.get(job.id);
      if (existingCtrl) existingCtrl.abort();

      const controller = new AbortController();
      activeControllersRef.current.set(job.id, controller);

      const priorChunks = partialChunksRef.current.get(job.id) ?? [];
      const priorBytes = priorChunks.reduce((acc, c) => acc + c.byteLength, 0);

      setQueueJobs((prev) =>
        prev.map((j) =>
          j.id === job.id
            ? { ...j, status: "downloading", errorMessage: undefined, speedBps: 0, etaSec: null }
            : j
        )
      );

      try {
        const headers: HeadersInit = {};
        if (priorBytes > 0) {
          headers["Range"] = `bytes=${priorBytes}-`;
        }

        const res = await fetch(job.fetchUrl, {
          method: "GET",
          mode: "cors",
          headers,
          signal: controller.signal,
        });

        if (res.type === "opaque") {
          throw new TypeError("Opaque CORS response cannot be read offline.");
        }

        if (!res.ok) {
          throw new Error(`Server returned HTTP ${res.status} (${res.statusText || "error"}).`);
        }

        const isPartial = res.status === 206 && priorBytes > 0;
        const chunks: Uint8Array[] = isPartial ? [...priorChunks] : [];
        let received = isPartial ? priorBytes : 0;

        const contentLength = Number(res.headers.get("content-length") ?? 0);
        const contentRange = res.headers.get("content-range");
        let total = 0;
        if (contentRange) {
          const match = contentRange.match(/\/(\d+)$/);
          if (match) total = Number(match[1]);
        }
        if (total <= 0 && contentLength > 0) {
          total = isPartial ? priorBytes + contentLength : contentLength;
        }

        const acceptRanges =
          (res.headers.get("accept-ranges") ?? "").toLowerCase().includes("bytes") || isPartial;
        const contentType = res.headers.get("content-type");
        const dispName = parseContentDispositionFileName(res.headers.get("content-disposition"));
        const detected = detectMediaFromInput(dispName || job.fileName || job.url, contentType);
        const finalFileName = sanitizeFileName(
          dispName || job.fileName || `media.${detected.extension}`,
          detected.extension
        );
        const finalTitle = deriveTitleFromFileName(finalFileName);

        if (total > 0) {
          const quotaCheck = await checkQuotaForSize(total);
          if (!quotaCheck.ok) {
            throw new Error(quotaCheck.warning ?? "Insufficient offline browser storage.");
          }
          if (quotaCheck.warning) {
            notify(quotaCheck.warning, "info");
          }
        }

        let smoothedBps = 0;
        let lastTickTime = performance.now();
        let lastTickBytes = received;

        if (res.body && typeof res.body.getReader === "function") {
          const reader = res.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value && value.byteLength > 0) {
              chunks.push(value);
              received += value.byteLength;
              partialChunksRef.current.set(job.id, chunks);

              const now = performance.now();
              const elapsedMs = now - lastTickTime;
              if (elapsedMs >= 160) {
                const instBps = ((received - lastTickBytes) / elapsedMs) * 1000;
                smoothedBps = smoothedBps === 0 ? instBps : smoothedBps * 0.65 + instBps * 0.35;
                lastTickTime = now;
                lastTickBytes = received;
                const etaSec =
                  total > received && smoothedBps > 0
                    ? Math.ceil((total - received) / smoothedBps)
                    : null;

                const snapReceived = received;
                const snapTotal = total;
                const snapSpeed = smoothedBps;
                setQueueJobs((prev) =>
                  prev.map((j) =>
                    j.id === job.id
                      ? {
                          ...j,
                          receivedBytes: snapReceived,
                          totalBytes: snapTotal,
                          speedBps: snapSpeed,
                          etaSec,
                          supportsRange: acceptRanges,
                          fileName: finalFileName,
                          title: finalTitle,
                          kind: detected.kind,
                          mimeType: detected.mimeType,
                          extension: detected.extension,
                        }
                      : j
                  )
                );
              }
            }
          }
        } else {
          const blob = await res.blob();
          const buf = new Uint8Array(await blob.arrayBuffer());
          chunks.push(buf);
          received = buf.byteLength;
          total = received;
        }

        const blobParts: BlobPart[] = chunks.map(
          (chunk) => new Uint8Array(chunk)
        );
        const finalBlob = new Blob(blobParts, {
          type: detected.mimeType || job.mimeType || "application/octet-stream",
        });

        const finalQuota = await checkQuotaForSize(finalBlob.size);
        if (!finalQuota.ok) {
          throw new Error(finalQuota.warning ?? "Insufficient browser storage to save this file.");
        }

        const now = Date.now();
        const mediaItem: HluMediaItem = {
          id: job.itemId,
          title: finalTitle,
          artist: job.sourceType === "companion" ? "Authorized Server" : job.host,
          kind: detected.kind,
          mimeType: finalBlob.type || detected.mimeType,
          extension: detected.extension,
          sourceUrl: job.url,
          sourceType: job.sourceType,
          fileName: finalFileName,
          sizeBytes: finalBlob.size,
          savedOffline: true,
          blob: finalBlob,
          createdAt: now,
          updatedAt: now,
          playCount: 0,
          status: "saved",
        };

        await putItem(mediaItem);
        partialChunksRef.current.delete(job.id);
        activeControllersRef.current.delete(job.id);

        setQueueJobs((prev) =>
          prev.map((j) =>
            j.id === job.id
              ? {
                  ...j,
                  status: "completed",
                  receivedBytes: finalBlob.size,
                  totalBytes: finalBlob.size,
                  speedBps: 0,
                  etaSec: 0,
                  fileName: finalFileName,
                  title: finalTitle,
                }
              : j
          )
        );

        const refreshed = await getAllItemsMeta();
        setItems(refreshed);
        void refreshStorageUsage();
        notify(`Saved "${finalTitle}" offline.`, "success");
      } catch (err) {
        activeControllersRef.current.delete(job.id);

        if (controller.signal.aborted) {
          return;
        }

        const isCorsOrNetwork =
          err instanceof TypeError ||
          (err instanceof Error && /cors|opaque|failed to fetch|networkerror/i.test(err.message));

        if (isCorsOrNetwork) {
          partialChunksRef.current.delete(job.id);
          setQueueJobs((prev) =>
            prev.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: "cors-blocked",
                    speedBps: 0,
                    etaSec: null,
                    errorMessage:
                      "This server blocked browser cross-origin reads (CORS). You can stream it directly, open it in a new tab to save via your browser, or use your own authorized local server.",
                  }
                : j
            )
          );
          notify("Browser CORS blocked direct download. Check Queue for options.", "error");
        } else {
          setQueueJobs((prev) =>
            prev.map((j) =>
              j.id === job.id
                ? {
                    ...j,
                    status: "error",
                    speedBps: 0,
                    etaSec: null,
                    errorMessage: err instanceof Error ? err.message : "Download failed.",
                  }
                : j
            )
          );
          notify(err instanceof Error ? err.message : "Download failed.", "error");
        }
      }
    },
    [notify, refreshStorageUsage]
  );

  // Concurrency scheduler for queued downloads
  useEffect(() => {
    const activeCount = queueJobs.filter((j) => j.status === "downloading").length;
    if (activeCount >= MAX_CONCURRENT_DOWNLOADS) return;

    const slots = MAX_CONCURRENT_DOWNLOADS - activeCount;
    const nextJobs = queueJobs.filter((j) => j.status === "queued").slice(0, slots);
    nextJobs.forEach((job) => {
      if (!activeControllersRef.current.has(job.id)) {
        void executeJob(job);
      }
    });
  }, [executeJob, queueJobs]);

  const enqueueUrl = useCallback(
    (useCompanion = false) => {
      const cls = classifyUrlSupport(urlInput);
      if (!cls.normalizedUrl) {
        setProbeError(cls.message ?? "Enter a direct media URL.");
        return;
      }

      if (!useCompanion && !cls.supported) {
        setProbeError(cls.message ?? "This URL is not supported.");
        return;
      }

      let fetchUrl = cls.normalizedUrl;
      let sourceType: "direct-url" | "companion" = "direct-url";

      if (useCompanion) {
        if (!settings.companionEnabled || !settings.companionEndpoint.trim()) {
          setActiveTab("settings");
          notify("Configure your authorized server endpoint first.", "info");
          return;
        }
        const endpointCheck = normalizeCompanionEndpoint(settings.companionEndpoint);
        if (!endpointCheck.valid || !endpointCheck.normalized) {
          setActiveTab("settings");
          setEndpointError(endpointCheck.error ?? "Invalid server URL.");
          return;
        }
        fetchUrl = buildCompanionFetchUrl(endpointCheck.normalized, cls.normalizedUrl);
        sourceType = "companion";
      }

      const info = probeInfo && probeInfo.url === cls.normalizedUrl ? probeInfo : null;
      const ext = info?.extension ?? cls.extension ?? "mp3";
      const fileName = sanitizeFileName(info?.fileName ?? cls.fileName ?? `media.${ext}`, ext);
      const job: QueueJob = {
        id: createId("job"),
        itemId: createId("hl"),
        url: cls.normalizedUrl,
        fetchUrl,
        sourceType,
        title: deriveTitleFromFileName(fileName),
        fileName,
        kind: info?.kind ?? cls.kind ?? "audio",
        mimeType: info?.mimeType ?? cls.mimeType ?? "application/octet-stream",
        extension: ext,
        host: cls.host ?? "remote",
        status: "queued",
        receivedBytes: 0,
        totalBytes: info?.sizeBytes ?? 0,
        speedBps: 0,
        etaSec: null,
        createdAt: Date.now(),
        supportsRange: info?.acceptRanges ?? false,
      };

      setQueueJobs((prev) => [job, ...prev]);
      setUrlInput("");
      setProbeInfo(null);
      setProbeError(null);
      setActiveTab("queue");
      notify(`Queued "${job.title}".`, "info");
    },
    [notify, probeInfo, settings.companionEnabled, settings.companionEndpoint, urlInput]
  );

  const handlePauseJob = useCallback((jobId: string) => {
    const ctrl = activeControllersRef.current.get(jobId);
    if (ctrl) {
      ctrl.abort();
      activeControllersRef.current.delete(jobId);
    }
    setQueueJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, status: "paused", speedBps: 0, etaSec: null } : j
      )
    );
  }, []);

  const handleResumeOrRetryJob = useCallback((jobId: string) => {
    const job = queueJobsRef.current.find((j) => j.id === jobId);
    if (!job) return;
    if (job.status === "error" || job.status === "cors-blocked" || job.status === "canceled") {
      partialChunksRef.current.delete(jobId);
      setQueueJobs((prev) =>
        prev.map((j) =>
          j.id === jobId
            ? {
                ...j,
                status: "queued",
                receivedBytes: 0,
                speedBps: 0,
                etaSec: null,
                errorMessage: undefined,
              }
            : j
        )
      );
    } else {
      setQueueJobs((prev) =>
        prev.map((j) =>
          j.id === jobId ? { ...j, status: "queued", errorMessage: undefined } : j
        )
      );
    }
  }, []);

  const handleCancelJob = useCallback((jobId: string) => {
    const ctrl = activeControllersRef.current.get(jobId);
    if (ctrl) {
      ctrl.abort();
      activeControllersRef.current.delete(jobId);
    }
    partialChunksRef.current.delete(jobId);
    setQueueJobs((prev) =>
      prev.map((j) =>
        j.id === jobId ? { ...j, status: "canceled", speedBps: 0, etaSec: null } : j
      )
    );
  }, []);

  const handleRemoveJob = useCallback((jobId: string) => {
    const ctrl = activeControllersRef.current.get(jobId);
    if (ctrl) {
      ctrl.abort();
      activeControllersRef.current.delete(jobId);
    }
    partialChunksRef.current.delete(jobId);
    setQueueJobs((prev) => prev.filter((j) => j.id !== jobId));
  }, []);

  const handleSaveRemotePointer = useCallback(
    async (job: QueueJob) => {
      const now = Date.now();
      const item: HluMediaItem = {
        id: job.itemId,
        title: job.title,
        artist: job.host,
        kind: job.kind,
        mimeType: job.mimeType,
        extension: job.extension,
        sourceUrl: job.url,
        sourceType: job.sourceType,
        fileName: job.fileName,
        sizeBytes: job.totalBytes || 0,
        savedOffline: false,
        createdAt: now,
        updatedAt: now,
        playCount: 0,
        status: "remote",
        isCorsBlocked: true,
        notes: "Remote direct stream (not cached offline due to CORS).",
      };
      try {
        await putItem(item);
        const refreshed = await getAllItemsMeta();
        setItems(refreshed);
        void refreshStorageUsage();
        setQueueJobs((prev) => prev.filter((j) => j.id !== job.id));
        setActiveTab("library");
        notify(`Added "${job.title}" as a remote stream.`, "success");
      } catch {
        notify("Could not save remote item metadata.", "error");
      }
    },
    [notify, refreshStorageUsage]
  );

  // Local file import
  const importLocalFiles = useCallback(
    async (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      if (files.length === 0) return;

      setIsImportingFile(true);
      let importedCount = 0;

      for (const file of files) {
        const detected = detectMediaFromInput(file.name, file.type);
        const isMedia =
          file.type.startsWith("audio/") ||
          file.type.startsWith("video/") ||
          detected.recognized;

        if (!isMedia) {
          notify(`Skipped "${file.name}" (unsupported file format).`, "error");
          continue;
        }

        const quota = await checkQuotaForSize(file.size);
        if (!quota.ok) {
          notify(quota.warning ?? `Not enough storage for "${file.name}".`, "error");
          continue;
        }
        if (quota.warning) {
          notify(quota.warning, "info");
        }

        const now = Date.now();
        const item: HluMediaItem = {
          id: createId("hl"),
          title: deriveTitleFromFileName(file.name),
          artist: "Local Import",
          kind: detected.kind,
          mimeType: file.type || detected.mimeType,
          extension: detected.extension,
          sourceType: "local-file",
          fileName: sanitizeFileName(file.name, detected.extension),
          sizeBytes: file.size,
          savedOffline: true,
          blob: file,
          createdAt: now,
          updatedAt: now,
          playCount: 0,
          status: "saved",
        };

        try {
          await putItem(item);
          importedCount += 1;
        } catch (err) {
          notify(
            err instanceof Error ? err.message : `Could not save "${file.name}".`,
            "error"
          );
        }
      }

      setIsImportingFile(false);
      if (importedCount > 0) {
        const refreshed = await getAllItemsMeta();
        setItems(refreshed);
        void refreshStorageUsage();
        notify(
          `Saved ${importedCount} ${importedCount === 1 ? "file" : "files"} offline.`,
          "success"
        );
      }
    },
    [notify, refreshStorageUsage]
  );

  // Offline synthesized demo track (zero network dependency)
  const handleGenerateDemoTrack = useCallback(async () => {
    try {
      const demo = createAmbientDemoWav(18);
      const now = Date.now();
      const id = createId("hl");
      const item: HluMediaItem = {
        id,
        title: demo.title,
        artist: "HluLoader Synth",
        kind: "audio",
        mimeType: demo.mimeType,
        extension: "wav",
        sourceType: "generated-demo",
        fileName: demo.fileName,
        sizeBytes: demo.sizeBytes,
        durationSec: demo.durationSec,
        savedOffline: true,
        blob: demo.blob,
        createdAt: now,
        updatedAt: now,
        playCount: 0,
        status: "saved",
        notes: "Synthesized 100% offline in-browser using warm D-major PCM audio.",
      };
      await putItem(item);
      const refreshed = await getAllItemsMeta();
      setItems(refreshed);
      void refreshStorageUsage();
      notify("Offline demo track created.", "success");

      // Load and play immediately using the saved blob
      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
      }
      const objectUrl = URL.createObjectURL(demo.blob);
      activeObjectUrlRef.current = objectUrl;
      pauseAllMediaElements();
      setActiveItemId(id);
      setActiveMediaIsBlob(true);
      setActiveMediaUrl(objectUrl);
      setMediaLoadError(null);
      setPlayQueueIds([id, ...refreshed.filter((x) => x.id !== id).map((x) => x.id)]);

      window.requestAnimationFrame(() => {
        const el = offlineAudioRef.current;
        if (!el) return;
        el.src = objectUrl;
        el.load();
        el.volume = muted ? 0 : volume;
        el.playbackRate = playbackRate;
        const node = ensureAnalyserForElement(el);
        setAnalyserNode(node);
        el.play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      });
    } catch {
      notify("Could not create offline demo track.", "error");
    }
  }, [ensureAnalyserForElement, muted, notify, pauseAllMediaElements, playbackRate, refreshStorageUsage, volume]);

  const handleSaveToDevice = useCallback(
    async (item: HluMediaMeta) => {
      try {
        const blob = await getItemBlob(item.id);
        if (!blob) {
          notify("Offline file not found. Stream or re-download from source.", "error");
          return;
        }
        triggerDeviceDownload(blob, item.fileName);
        notify(`Saving "${item.fileName}" to device.`, "success");
      } catch {
        notify("Could not read offline file.", "error");
      }
    },
    [notify]
  );

  const handleDeleteItem = useCallback(
    async (id: string) => {
      try {
        await deleteItem(id);
        if (activeItemId === id) {
          pauseAllMediaElements();
          if (activeObjectUrlRef.current) {
            URL.revokeObjectURL(activeObjectUrlRef.current);
            activeObjectUrlRef.current = null;
          }
          setActiveItemId(null);
          setActiveMediaUrl(null);
          setIsPlaying(false);
          setTheaterOpen(false);
        }
        const [refreshedItems, refreshedPlaylists] = await Promise.all([
          getAllItemsMeta(),
          getAllPlaylists(),
        ]);
        setItems(refreshedItems);
        setPlaylists(refreshedPlaylists);
        setConfirmDeleteId(null);
        void refreshStorageUsage();
        notify("Removed from library.", "info");
      } catch {
        notify("Failed to delete item.", "error");
      }
    },
    [activeItemId, notify, pauseAllMediaElements, refreshStorageUsage]
  );

  const handleRetryItemFromLibrary = useCallback(
    (item: HluMediaMeta) => {
      if (!item.sourceUrl) return;
      const job: QueueJob = {
        id: createId("job"),
        itemId: item.id,
        url: item.sourceUrl,
        fetchUrl: item.sourceUrl,
        sourceType: "direct-url",
        title: item.title,
        fileName: item.fileName,
        kind: item.kind,
        mimeType: item.mimeType,
        extension: item.extension,
        host: item.artist,
        status: "queued",
        receivedBytes: 0,
        totalBytes: item.sizeBytes || 0,
        speedBps: 0,
        etaSec: null,
        createdAt: Date.now(),
        supportsRange: false,
      };
      setQueueJobs((prev) => [job, ...prev]);
      setActiveTab("queue");
    },
    []
  );

  // Playlists
  const handleCreatePlaylist = useCallback(async () => {
    const name = newPlaylistName.trim();
    if (!name) return;
    const now = Date.now();
    const pl: HluPlaylist = {
      id: createId("pl"),
      name: name.slice(0, 60),
      description: newPlaylistDesc.trim().slice(0, 140),
      itemIds: [],
      createdAt: now,
      updatedAt: now,
    };
    try {
      await putPlaylist(pl);
      const next = await getAllPlaylists();
      setPlaylists(next);
      setSelectedPlaylistId(pl.id);
      setNewPlaylistName("");
      setNewPlaylistDesc("");
      notify(`Created playlist "${pl.name}".`, "success");
    } catch {
      notify("Could not create playlist.", "error");
    }
  }, [newPlaylistDesc, newPlaylistName, notify]);

  const handleDeletePlaylist = useCallback(
    async (id: string) => {
      try {
        await deletePlaylist(id);
        const next = await getAllPlaylists();
        setPlaylists(next);
        setSelectedPlaylistId((prev) => (prev === id ? next[0]?.id ?? null : prev));
        setConfirmDeletePlaylistId(null);
        notify("Playlist deleted.", "info");
      } catch {
        notify("Could not delete playlist.", "error");
      }
    },
    [notify]
  );

  const handleToggleItemInPlaylist = useCallback(
    async (playlistId: string, itemId: string) => {
      const pl = playlists.find((p) => p.id === playlistId);
      if (!pl) return;
      try {
        const updated = pl.itemIds.includes(itemId)
          ? await removeItemFromPlaylist(playlistId, itemId)
          : await addItemToPlaylist(playlistId, itemId);
        if (updated) {
          setPlaylists((prev) => prev.map((p) => (p.id === playlistId ? updated : p)));
          notify(
            pl.itemIds.includes(itemId)
              ? `Removed from "${pl.name}".`
              : `Added to "${pl.name}".`,
            "success"
          );
        }
      } catch {
        notify("Could not update playlist.", "error");
      }
    },
    [notify, playlists]
  );

  const handleSaveEndpoint = useCallback(async () => {
    const check = normalizeCompanionEndpoint(endpointDraft);
    if (!check.valid) {
      setEndpointError(check.error ?? "Invalid server URL.");
      return;
    }
    setEndpointError(null);
    await updateSettings({
      companionEndpoint: check.normalized ?? "",
      companionEnabled: Boolean(check.normalized) ? settings.companionEnabled : false,
    });
    notify("Authorized endpoint preference saved.", "success");
  }, [endpointDraft, notify, settings.companionEnabled, updateSettings]);

  const handleClearStorage = useCallback(
    async (mode: "library" | "all") => {
      try {
        pauseAllMediaElements();
        if (activeObjectUrlRef.current) {
          URL.revokeObjectURL(activeObjectUrlRef.current);
          activeObjectUrlRef.current = null;
        }
        setActiveItemId(null);
        setActiveMediaUrl(null);
        setIsPlaying(false);
        setTheaterOpen(false);

        if (mode === "library") {
          await clearItems();
          notify("Offline media library cleared.", "info");
        } else {
          await clearAllHluData();
          notify("All HluLoader data cleared.", "info");
        }
        setConfirmClearMode("none");
        await reloadLibrary();
      } catch {
        notify("Could not clear storage.", "error");
      }
    },
    [notify, pauseAllMediaElements, reloadLibrary]
  );

  // Filtered library list
  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((item) => {
      if (filterKind === "audio" && item.kind !== "audio") return false;
      if (filterKind === "video" && item.kind !== "video") return false;
      if (filterKind === "offline" && !item.savedOffline && !item.hasBlob) return false;
      if (!q) return true;
      return (
        item.title.toLowerCase().includes(q) ||
        item.artist.toLowerCase().includes(q) ||
        item.extension.toLowerCase().includes(q) ||
        (item.notes ?? "").toLowerCase().includes(q)
      );
    });
  }, [filterKind, items, searchQuery]);

  const activeDownloadCount = useMemo(
    () => queueJobs.filter((j) => j.status === "downloading" || j.status === "queued").length,
    [queueJobs]
  );

  const selectedPlaylist = useMemo(
    () => playlists.find((p) => p.id === selectedPlaylistId) ?? null,
    [playlists, selectedPlaylistId]
  );

  const selectedPlaylistItems = useMemo(() => {
    if (!selectedPlaylist) return [];
    const map = new Map(items.map((i) => [i.id, i]));
    return selectedPlaylist.itemIds
      .map((id) => map.get(id))
      .filter((x): x is HluMediaMeta => Boolean(x));
  }, [items, selectedPlaylist]);

  // Drag & Drop handlers on root container
  const onDragEnter = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current += 1;
    setIsDragging(true);
  };
  const onDragOver = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
  };
  const onDragLeave = (e: React.DragEvent) => {
    if (!e.dataTransfer.types.includes("Files")) return;
    e.preventDefault();
    dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
    if (dragDepthRef.current === 0) setIsDragging(false);
  };
  const onDrop = (e: React.DragEvent) => {
    e.preventDefault();
    dragDepthRef.current = 0;
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void importLocalFiles(e.dataTransfer.files);
    }
  };

  // Shared media event handlers
  const onMediaTimeUpdate = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    const el = e.currentTarget;
    if (el !== getActiveMediaElement()) return;
    setCurrentTime(el.currentTime);
  };
  const onMediaLoadedMeta = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    const el = e.currentTarget;
    if (el !== getActiveMediaElement()) return;
    const dur = Number.isFinite(el.duration) ? el.duration : 0;
    setDuration(dur);
    if (activeItemId && dur > 0 && (!activeItem?.durationSec || activeItem.durationSec <= 0)) {
      void updateItemMeta(activeItemId, { durationSec: dur }).then((updated) => {
        if (updated) {
          setItems((prev) => prev.map((it) => (it.id === activeItemId ? updated : it)));
        }
      });
    }
  };
  const onMediaEnded = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    if (e.currentTarget !== getActiveMediaElement()) return;
    playbackEndHandlerRef.current();
  };
  const onMediaError = (e: React.SyntheticEvent<HTMLMediaElement>) => {
    if (e.currentTarget !== getActiveMediaElement()) return;
    if (!activeMediaUrl) return;
    setIsPlaying(false);
    setMediaLoadError(
      activeMediaIsBlob
        ? "This browser could not decode the saved media format."
        : "Remote stream failed to load. The server may require authorization or block hotlinking."
    );
  };

  const handleSeek = (nextSec: number) => {
    const el = getActiveMediaElement();
    if (!el) return;
    el.currentTime = nextSec;
    setCurrentTime(nextSec);
  };

  const cyclePlaybackRate = () => {
    const idx = SPEED_OPTIONS.indexOf(playbackRate);
    const next = SPEED_OPTIONS[(idx + 1) % SPEED_OPTIONS.length];
    setPlaybackRate(next);
    void updateSettings({ defaultPlaybackRate: next });
  };

  const cycleRepeatMode = () => {
    const next: HluSettings["repeatMode"] =
      settings.repeatMode === "off"
        ? "all"
        : settings.repeatMode === "all"
          ? "one"
          : "off";
    void updateSettings({ repeatMode: next });
  };

  const detectedInputBadge = useMemo(() => {
    if (!urlInput.trim()) return null;
    if (!urlClassification.supported) {
      if (urlClassification.reason === "unsupported-platform") return "Unsupported Host";
      if (urlClassification.reason === "adaptive-manifest") return "Manifest";
      return null;
    }
    const ext = (probeInfo?.extension ?? urlClassification.extension ?? "").toUpperCase();
    const kind = probeInfo?.kind ?? urlClassification.kind ?? "audio";
    if (!ext || ext === "BIN") return kind === "video" ? "VIDEO" : "AUDIO";
    return `${kind.toUpperCase()} · ${ext}`;
  }, [probeInfo, urlClassification, urlInput]);

  return (
    <section
      className={`relative flex min-h-[540px] flex-col overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0A0714] text-[#F6EFE6] ${className}`}
      onDragEnter={onDragEnter}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
    >
      {/* Hidden audio elements: isolated so remote streams never get silenced by createMediaElementSource */}
      <audio
        ref={offlineAudioRef}
        preload="metadata"
        onTimeUpdate={onMediaTimeUpdate}
        onLoadedMetadata={onMediaLoadedMeta}
        onPlay={() => {
          if (activeItem?.kind === "audio" && activeMediaIsBlob) setIsPlaying(true);
        }}
        onPause={() => {
          if (activeItem?.kind === "audio" && activeMediaIsBlob) setIsPlaying(false);
        }}
        onEnded={onMediaEnded}
        onError={onMediaError}
        className="hidden"
      />
      <audio
        ref={remoteAudioRef}
        preload="metadata"
        onTimeUpdate={onMediaTimeUpdate}
        onLoadedMetadata={onMediaLoadedMeta}
        onPlay={() => {
          if (activeItem?.kind === "audio" && !activeMediaIsBlob) setIsPlaying(true);
        }}
        onPause={() => {
          if (activeItem?.kind === "audio" && !activeMediaIsBlob) setIsPlaying(false);
        }}
        onEnded={onMediaEnded}
        onError={onMediaError}
        className="hidden"
      />

      <input
        ref={fileInputRef}
        type="file"
        accept={SUPPORTED_FILE_ACCEPT}
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) void importLocalFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {/* Drag & drop overlay */}
      {isDragging && (
        <div className="pointer-events-none absolute inset-0 z-40 flex items-center justify-center bg-[#0A0714]/85 backdrop-blur-sm transition-opacity">
          <div className="flex flex-col items-center gap-3 rounded-2xl border border-dashed border-[#E7A0B6]/70 bg-[#171233]/90 px-10 py-8 text-center">
            <Upload className="h-7 w-7 text-[#F3D7A1]" />
            <p className="font-serif text-xl text-[#F3D7A1]">Drop audio or video files</p>
            <p className="text-xs text-[#F6EFE6]/65">
              Saved straight into offline browser storage (IndexedDB)
            </p>
          </div>
        </div>
      )}

      {/* Header bar (constant height, zero wrap clutter) */}
      <header className="flex h-16 shrink-0 items-center justify-between gap-3 border-b border-white/[0.08] bg-[#171233]/75 px-4 backdrop-blur-md sm:px-5">
        <div className="flex min-w-0 items-center gap-3">
          {onBack && (
            <button
              type="button"
              onClick={onBack}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#F6EFE6]/80 transition-colors hover:bg-[#3A2148]/60 hover:text-[#F6EFE6]"
              aria-label="Back"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
          )}
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F3D7A1]/20 bg-[#3A2148]/70 text-[#F3D7A1]">
            <Download className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <h2 className="truncate font-serif text-xl font-medium leading-tight tracking-tight text-[#F3D7A1]">
              HluLoader
            </h2>
            <p className="truncate text-[11px] text-[#F6EFE6]/55">
              Offline media saver &amp; player
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <div
            className="hidden items-center gap-2 rounded-xl border border-white/[0.08] bg-[#0A0714]/55 px-3 py-1.5 text-[11px] text-[#F6EFE6]/75 tabular-nums sm:flex"
            title="Offline library size stored locally in IndexedDB"
          >
            <HardDrive className="h-3.5 w-3.5 text-[#F3D7A1]" />
            <span>{formatBytes(usage.libraryBytes)}</span>
            <span className="text-[#F6EFE6]/35">/</span>
            <span>{usage.offlineCount} saved</span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab("queue")}
            className={`relative flex h-9 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition-colors ${
              activeTab === "queue"
                ? "border-[#E7A0B6]/45 bg-[#3A2148] text-[#F3D7A1]"
                : "border-white/[0.08] bg-white/[0.03] text-[#F6EFE6]/75 hover:bg-[#3A2148]/40 hover:text-[#F6EFE6]"
            }`}
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Queue</span>
            {activeDownloadCount > 0 && (
              <span className="ml-0.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#E7A0B6] px-1 text-[10px] font-semibold text-[#0A0714] tabular-nums">
                {activeDownloadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("settings")}
            className={`flex h-9 w-9 items-center justify-center rounded-xl border transition-colors ${
              activeTab === "settings"
                ? "border-[#E7A0B6]/45 bg-[#3A2148] text-[#F3D7A1]"
                : "border-white/[0.08] bg-white/[0.03] text-[#F6EFE6]/75 hover:bg-[#3A2148]/40 hover:text-[#F6EFE6]"
            }`}
            aria-label="Settings"
          >
            <SlidersHorizontal className="h-4 w-4" />
          </button>
        </div>
      </header>

      {/* Primary tab strip */}
      <nav
        className="flex shrink-0 items-center justify-between gap-2 overflow-x-auto border-b border-white/[0.08] bg-[#0A0714]/90 px-4 py-2 no-scrollbar sm:px-5"
        aria-label="HluLoader sections"
      >
        <div className="flex items-center gap-1.5">
          {(
            [
              { id: "library", label: "Library", icon: ListMusic },
              { id: "queue", label: "Queue", icon: Download, badge: activeDownloadCount },
              { id: "playlists", label: "Playlists", icon: FolderPlus, badge: playlists.length || 0 },
              { id: "settings", label: "Settings", icon: SlidersHorizontal },
            ] as const
          ).map((tab) => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? "border-[#E7A0B6]/40 bg-[#3A2148] text-[#F3D7A1]"
                    : "border-transparent text-[#F6EFE6]/60 hover:bg-[#3A2148]/35 hover:text-[#F6EFE6]"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {"badge" in tab && tab.badge > 0 && (
                  <span className="rounded-full bg-white/[0.08] px-1.5 py-0.5 text-[10px] leading-none text-[#F6EFE6]/80 tabular-nums">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          disabled={isImportingFile}
          className="flex shrink-0 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs font-medium text-[#F6EFE6]/85 transition-colors hover:bg-[#3A2148]/60 disabled:opacity-50"
        >
          {isImportingFile ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
          ) : (
            <Upload className="h-3.5 w-3.5 text-[#F3D7A1]" />
          )}
          <span>Import File</span>
        </button>
      </nav>

      {/* Main scrollable body */}
      <div className="flex-1 overflow-y-auto px-4 py-4 sm:px-5">
        {storageWarning && (
          <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-[#C4786A]/35 bg-[#C4786A]/10 px-3.5 py-2.5 text-xs text-[#F6EFE6]/90">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C4786A]" />
            <span>{storageWarning}</span>
          </div>
        )}

        {/* Inline toast fallback */}
        {localToast && (
          <div
            role="status"
            className={`mb-3 flex items-center justify-between gap-2 rounded-xl border px-3.5 py-2 text-xs transition-opacity ${
              localToast.tone === "error"
                ? "border-[#C4786A]/45 bg-[#C4786A]/15 text-[#F6EFE6]"
                : localToast.tone === "success"
                  ? "border-[#F3D7A1]/35 bg-[#3A2148]/80 text-[#F3D7A1]"
                  : "border-white/[0.08] bg-[#171233] text-[#F6EFE6]/85"
            }`}
          >
            <span>{localToast.msg}</span>
            <button
              type="button"
              onClick={() => setLocalToast(null)}
              className="text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              aria-label="Dismiss notification"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {/* ---------------- LIBRARY TAB ---------------- */}
        {activeTab === "library" && (
          <div className="space-y-4">
            {/* Smart direct-URL importer */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-3.5 sm:p-4">
              <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-medium text-[#F3D7A1]">
                  <Link2 className="h-3.5 w-3.5" />
                  <span>Direct media URL or local file</span>
                </div>
                <span className="text-[11px] text-[#F6EFE6]/50">
                  User-owned, public-domain &amp; Creative Commons links
                </span>
              </div>

              <form
                className="flex flex-col gap-2 sm:flex-row"
                onSubmit={(e) => {
                  e.preventDefault();
                  enqueueUrl(false);
                }}
              >
                <div className="relative flex-1">
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder="https://example.org/track.mp3 or video.mp4"
                    className="h-10 w-full rounded-xl border border-white/[0.08] bg-[#0A0714]/80 pl-3.5 pr-28 text-sm text-[#F6EFE6] placeholder-[#F6EFE6]/35 outline-none transition-colors focus:border-[#E7A0B6]/60"
                    aria-label="Direct media URL"
                  />
                  {detectedInputBadge && (
                    <span
                      className={`pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 rounded-lg border px-2 py-0.5 text-[10px] font-medium tracking-wide ${
                        urlClassification.supported
                          ? "border-[#F3D7A1]/25 bg-[#3A2148]/70 text-[#F3D7A1]"
                          : "border-[#C4786A]/40 bg-[#C4786A]/15 text-[#C4786A]"
                      }`}
                    >
                      {detectedInputBadge}
                    </span>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleInspectUrl()}
                    disabled={!urlInput.trim() || probeBusy || !urlClassification.supported}
                    className="flex h-10 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-3.5 text-xs font-medium text-[#F6EFE6]/85 transition-colors hover:bg-[#3A2148]/60 disabled:opacity-40"
                  >
                    {probeBusy ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin motion-reduce:animate-none" />
                    ) : (
                      <Search className="h-3.5 w-3.5" />
                    )}
                    <span>Inspect</span>
                  </button>

                  {settings.companionEnabled && settings.companionEndpoint.trim() && (
                    <button
                      type="button"
                      onClick={() => enqueueUrl(true)}
                      disabled={!urlInput.trim()}
                      className="flex h-10 items-center gap-1.5 rounded-xl border border-[#F3D7A1]/25 bg-[#3A2148]/70 px-3 text-xs font-medium text-[#F3D7A1] transition-colors hover:bg-[#3A2148] disabled:opacity-40"
                      title="Route explicitly through your configured authorized server"
                    >
                      <Server className="h-3.5 w-3.5" />
                      <span>Via Server</span>
                    </button>
                  )}

                  <button
                    type="submit"
                    disabled={!urlInput.trim() || !urlClassification.supported}
                    className="flex h-10 items-center gap-1.5 rounded-xl bg-[#E7A0B6] px-4 text-xs font-semibold text-[#0A0714] transition-opacity hover:opacity-90 disabled:opacity-35"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Save Offline</span>
                  </button>
                </div>
              </form>

              {/* Unsupported host / manifest honest notice */}
              {urlInput.trim() && !urlClassification.supported && urlClassification.message && (
                <div className="mt-3 flex flex-col justify-between gap-2.5 rounded-xl border border-[#C4786A]/35 bg-[#C4786A]/10 px-3.5 py-2.5 text-xs text-[#F6EFE6]/90 sm:flex-row sm:items-center">
                  <div className="flex items-start gap-2">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#C4786A]" />
                    <p className="leading-relaxed">{urlClassification.message}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("settings")}
                    className="shrink-0 rounded-lg border border-white/[0.12] bg-[#0A0714]/50 px-2.5 py-1 text-[11px] font-medium text-[#F3D7A1] hover:bg-[#3A2148]/60"
                  >
                    Server Setting
                  </button>
                </div>
              )}

              {probeError && urlClassification.supported && (
                <div className="mt-3 flex items-center gap-2 rounded-xl border border-[#C4786A]/35 bg-[#C4786A]/10 px-3 py-2 text-xs text-[#F6EFE6]/90">
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#C4786A]" />
                  <span>{probeError}</span>
                </div>
              )}

              {/* HEAD probe summary */}
              {probeInfo && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-white/[0.08] bg-[#0A0714]/65 px-3.5 py-2 text-xs">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md bg-[#3A2148] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-[#F3D7A1]">
                      {probeInfo.kind} · {probeInfo.extension}
                    </span>
                    <span className="max-w-[260px] truncate text-[#F6EFE6]/90">
                      {probeInfo.fileName}
                    </span>
                    {probeInfo.sizeBytes !== null && (
                      <span className="text-[#F6EFE6]/60 tabular-nums">
                        {formatBytes(probeInfo.sizeBytes)}
                      </span>
                    )}
                    {probeInfo.acceptRanges && (
                      <span className="rounded-md border border-white/[0.08] px-1.5 py-0.5 text-[10px] text-[#F6EFE6]/65">
                        Resumable
                      </span>
                    )}
                  </div>
                  <span
                    className={`text-[11px] ${
                      probeInfo.corsReadable ? "text-[#F3D7A1]" : "text-[#C4786A]"
                    }`}
                  >
                    {probeInfo.note ?? "CORS ready for offline save"}
                  </span>
                </div>
              )}
            </div>

            {/* Filter & Search bar */}
            {items.length > 0 && (
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
                  {(
                    [
                      { id: "all", label: "All" },
                      { id: "audio", label: "Music" },
                      { id: "video", label: "Video" },
                      { id: "offline", label: "Saved Offline" },
                    ] as const
                  ).map((chip) => (
                    <button
                      key={chip.id}
                      type="button"
                      onClick={() => setFilterKind(chip.id)}
                      className={`shrink-0 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors ${
                        filterKind === chip.id
                          ? "border-[#E7A0B6]/45 bg-[#3A2148] text-[#F3D7A1]"
                          : "border-white/[0.08] bg-white/[0.03] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
                      }`}
                    >
                      {chip.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1 sm:w-52 sm:flex-none">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#F6EFE6]/40" />
                    <input
                      type="text"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Filter library..."
                      className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#171233]/70 pl-8 pr-3 text-xs text-[#F6EFE6] placeholder-[#F6EFE6]/35 outline-none focus:border-[#E7A0B6]/50"
                      aria-label="Filter library"
                    />
                  </div>
                  <div className="flex shrink-0 rounded-xl border border-white/[0.08] bg-[#171233]/70 p-0.5">
                    <button
                      type="button"
                      onClick={() => void updateSettings({ viewMode: "list" })}
                      className={`rounded-lg p-1.5 transition-colors ${
                        settings.viewMode === "list"
                          ? "bg-[#3A2148] text-[#F3D7A1]"
                          : "text-[#F6EFE6]/50 hover:text-[#F6EFE6]"
                      }`}
                      aria-label="List view"
                    >
                      <LayoutList className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void updateSettings({ viewMode: "grid" })}
                      className={`rounded-lg p-1.5 transition-colors ${
                        settings.viewMode === "grid"
                          ? "bg-[#3A2148] text-[#F3D7A1]"
                          : "text-[#F6EFE6]/50 hover:text-[#F6EFE6]"
                      }`}
                      aria-label="Grid view"
                    >
                      <LayoutGrid className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Empty state */}
            {!hydrated ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171233]/40 py-16 text-xs text-[#F6EFE6]/55">
                <Loader2 className="mb-2 h-5 w-5 animate-spin text-[#F3D7A1] motion-reduce:animate-none" />
                <span>Loading offline vault...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171233]/45 px-6 py-12 text-center">
                <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-[#F3D7A1]/20 bg-[#3A2148]/60 text-[#F3D7A1]">
                  <Headphones className="h-6 w-6" />
                </div>
                <h3 className="font-serif text-2xl font-medium text-[#F3D7A1]">
                  Your offline vault is empty
                </h3>
                <p className="mt-2 max-w-md text-xs leading-relaxed text-[#F6EFE6]/60">
                  Save direct public-domain or Creative Commons links, drop local audio/video
                  files anywhere here, or generate a warm ambient demo track 100% offline.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => void handleGenerateDemoTrack()}
                    className="flex h-10 items-center gap-2 rounded-xl bg-[#E7A0B6] px-4 text-xs font-semibold text-[#0A0714] transition-opacity hover:opacity-90"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>Try Offline Demo Track</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="flex h-10 items-center gap-2 rounded-xl border border-white/[0.12] bg-white/[0.04] px-4 text-xs font-medium text-[#F6EFE6] transition-colors hover:bg-[#3A2148]/60"
                  >
                    <Upload className="h-3.5 w-3.5 text-[#F3D7A1]" />
                    <span>Import Local Files</span>
                  </button>
                </div>
              </div>
            ) : filteredItems.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/35 px-6 py-10 text-center text-xs text-[#F6EFE6]/55">
                No media matches your current filter.
              </div>
            ) : settings.viewMode === "grid" ? (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {filteredItems.map((item) => {
                  const isCurrent = activeItemId === item.id;
                  const isOffline = item.savedOffline || item.hasBlob;
                  return (
                    <article
                      key={item.id}
                      className={`group flex flex-col justify-between rounded-2xl border p-4 transition-colors ${
                        isCurrent
                          ? "border-[#E7A0B6]/45 bg-[#3A2148]/45"
                          : "border-white/[0.08] bg-[#171233]/65 hover:border-white/[0.16]"
                      }`}
                    >
                      <div>
                        <div className="mb-3 flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              isCurrent
                                ? togglePlayPause()
                                : void playItemById(
                                    item.id,
                                    filteredItems.map((x) => x.id)
                                  )
                            }
                            className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                              isCurrent && isPlaying
                                ? "border-[#E7A0B6]/60 bg-[#E7A0B6] text-[#0A0714]"
                                : "border-white/[0.08] bg-[#0A0714]/70 text-[#F3D7A1] hover:bg-[#3A2148]"
                            }`}
                            aria-label={isCurrent && isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                          >
                            {isCurrent && isPlaying ? (
                              <Pause className="h-4 w-4" />
                            ) : item.kind === "video" ? (
                              <Film className="h-4 w-4" />
                            ) : (
                              <Music className="h-4 w-4" />
                            )}
                          </button>

                          <div className="flex items-center gap-1">
                            <span
                              className={`rounded-md border px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                                isOffline
                                  ? "border-[#F3D7A1]/25 bg-[#0A0714]/60 text-[#F3D7A1]"
                                  : "border-[#C4786A]/35 bg-[#C4786A]/10 text-[#C4786A]"
                              }`}
                            >
                              {isOffline ? "Offline" : "Remote"}
                            </span>
                            <span className="rounded-md border border-white/[0.08] px-1.5 py-0.5 text-[10px] uppercase text-[#F6EFE6]/55">
                              {item.extension}
                            </span>
                          </div>
                        </div>

                        <h4 className="line-clamp-2 text-sm font-medium text-[#F6EFE6]">
                          {item.title}
                        </h4>
                        <p className="mt-1 truncate text-xs text-[#F6EFE6]/50">
                          {item.artist}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-2 border-t border-white/[0.06] pt-3">
                        <span className="text-[11px] text-[#F6EFE6]/50 tabular-nums">
                          {isOffline ? formatBytes(item.sizeBytes) : "Stream"} ·{" "}
                          {formatDuration(item.durationSec)}
                        </span>

                        <LibraryItemActions
                          item={item}
                          isOffline={isOffline}
                          confirmDeleteId={confirmDeleteId}
                          onSaveToDevice={(it) => void handleSaveToDevice(it)}
                          onRetry={handleRetryItemFromLibrary}
                          onTogglePicker={(id) =>
                            setPlaylistPickerItemId((prev) => (prev === id ? null : id))
                          }
                          onRequestDelete={setConfirmDeleteId}
                          onConfirmDelete={(id) => void handleDeleteItem(id)}
                        />
                      </div>

                      {playlistPickerItemId === item.id && (
                        <LibraryPlaylistPicker
                          itemId={item.id}
                          playlists={playlists}
                          layout="grid"
                          onCreateFirst={() => {
                            setPlaylistPickerItemId(null);
                            setActiveTab("playlists");
                          }}
                          onToggleItem={(plId, id) => void handleToggleItemInPlaylist(plId, id)}
                        />
                      )}
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="divide-y divide-white/[0.06] overflow-hidden rounded-2xl border border-white/[0.08] bg-[#171233]/55">
                {filteredItems.map((item) => {
                  const isCurrent = activeItemId === item.id;
                  const isOffline = item.savedOffline || item.hasBlob;
                  return (
                    <div
                      key={item.id}
                      className={`transition-colors ${
                        isCurrent ? "bg-[#3A2148]/45" : "hover:bg-white/[0.025]"
                      }`}
                    >
                      <div className="flex items-center gap-3 px-3.5 py-2.5 sm:px-4">
                        <button
                          type="button"
                          onClick={() =>
                            isCurrent
                              ? togglePlayPause()
                              : void playItemById(
                                  item.id,
                                  filteredItems.map((x) => x.id)
                                )
                          }
                          className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition-colors ${
                            isCurrent && isPlaying
                              ? "border-[#E7A0B6]/60 bg-[#E7A0B6] text-[#0A0714]"
                              : "border-white/[0.08] bg-[#0A0714]/70 text-[#F3D7A1] hover:bg-[#3A2148]"
                          }`}
                          aria-label={isCurrent && isPlaying ? `Pause ${item.title}` : `Play ${item.title}`}
                        >
                          {isCurrent && isPlaying ? (
                            <Pause className="h-3.5 w-3.5" />
                          ) : item.kind === "video" ? (
                            <Film className="h-3.5 w-3.5" />
                          ) : (
                            <Play className="h-3.5 w-3.5 translate-x-[0.5px]" />
                          )}
                        </button>

                        <div
                          className="min-w-0 flex-1 cursor-pointer"
                          onClick={() =>
                            isCurrent
                              ? togglePlayPause()
                              : void playItemById(
                                  item.id,
                                  filteredItems.map((x) => x.id)
                                )
                          }
                        >
                          <div className="flex items-center gap-2">
                            <p
                              className={`truncate text-sm font-medium ${
                                isCurrent ? "text-[#F3D7A1]" : "text-[#F6EFE6]"
                              }`}
                            >
                              {item.title}
                            </p>
                            <span
                              className={`hidden shrink-0 rounded px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide sm:inline ${
                                isOffline
                                  ? "bg-[#3A2148] text-[#F3D7A1]"
                                  : "bg-[#C4786A]/15 text-[#C4786A]"
                              }`}
                            >
                              {isOffline ? "Offline" : "Remote"}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-[#F6EFE6]/50">
                            {item.artist} · {item.extension.toUpperCase()} ·{" "}
                            <span className="tabular-nums">
                              {isOffline ? formatBytes(item.sizeBytes) : "Stream only"}
                            </span>
                          </p>
                        </div>

                        <span className="hidden shrink-0 text-xs text-[#F6EFE6]/45 tabular-nums md:inline">
                          {formatDuration(item.durationSec)}
                        </span>

                        <LibraryItemActions
                          item={item}
                          isOffline={isOffline}
                          confirmDeleteId={confirmDeleteId}
                          onSaveToDevice={(it) => void handleSaveToDevice(it)}
                          onRetry={handleRetryItemFromLibrary}
                          onTogglePicker={(id) =>
                            setPlaylistPickerItemId((prev) => (prev === id ? null : id))
                          }
                          onRequestDelete={setConfirmDeleteId}
                          onConfirmDelete={(id) => void handleDeleteItem(id)}
                        />
                      </div>

                      {playlistPickerItemId === item.id && (
                        <LibraryPlaylistPicker
                          itemId={item.id}
                          playlists={playlists}
                          layout="list"
                          onCreateFirst={() => {
                            setPlaylistPickerItemId(null);
                            setActiveTab("playlists");
                          }}
                          onToggleItem={(plId, id) => void handleToggleItemInPlaylist(plId, id)}
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------------- QUEUE TAB ---------------- */}
        {activeTab === "queue" && (
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="font-serif text-xl font-medium text-[#F3D7A1]">
                  Download Queue
                </h3>
                <p className="text-xs text-[#F6EFE6]/55">
                  Streaming chunked saves with pause, resume, retry, and honest CORS fallback
                </p>
              </div>
              {queueJobs.some((j) =>
                ["completed", "canceled"].includes(j.status)
              ) && (
                <button
                  type="button"
                  onClick={() =>
                    setQueueJobs((prev) =>
                      prev.filter((j) => !["completed", "canceled"].includes(j.status))
                    )
                  }
                  className="rounded-xl border border-white/[0.08] bg-white/[0.04] px-3 py-1.5 text-xs text-[#F6EFE6]/75 hover:text-[#F6EFE6]"
                >
                  Clear finished
                </button>
              )}
            </div>

            {queueJobs.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#171233]/40 px-6 py-12 text-center">
                <Download className="mb-3 h-6 w-6 text-[#F3D7A1]/70" />
                <p className="text-sm text-[#F6EFE6]/80">No active or recent downloads</p>
                <p className="mt-1 text-xs text-[#F6EFE6]/50">
                  Paste a direct authorized media link in Library to start saving offline.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {queueJobs.map((job) => {
                  const pct =
                    job.totalBytes > 0
                      ? Math.min(100, Math.round((job.receivedBytes / job.totalBytes) * 100))
                      : job.status === "completed"
                        ? 100
                        : 0;
                  const scaleX = job.totalBytes > 0 ? Math.min(1, job.receivedBytes / job.totalBytes) : job.status === "completed" ? 1 : 0.08;

                  return (
                    <div
                      key={job.id}
                      className="rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-3.5"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-2">
                            {job.kind === "video" ? (
                              <Film className="h-3.5 w-3.5 shrink-0 text-[#F3D7A1]" />
                            ) : (
                              <Music className="h-3.5 w-3.5 shrink-0 text-[#F3D7A1]" />
                            )}
                            <p className="truncate text-sm font-medium text-[#F6EFE6]">
                              {job.title}
                            </p>
                            <span
                              className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide ${
                                job.status === "completed"
                                  ? "bg-[#3A2148] text-[#F3D7A1]"
                                  : job.status === "cors-blocked" || job.status === "error"
                                    ? "bg-[#C4786A]/15 text-[#C4786A]"
                                    : "bg-white/[0.06] text-[#F6EFE6]/70"
                              }`}
                            >
                              {job.status === "cors-blocked" ? "CORS Blocked" : job.status}
                            </span>
                          </div>
                          <p className="mt-1 truncate text-[11px] text-[#F6EFE6]/45">
                            {job.host} · {job.extension.toUpperCase()}
                            {job.sourceType === "companion" ? " · Authorized server" : ""}
                          </p>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5">
                          {job.status === "downloading" && (
                            <button
                              type="button"
                              onClick={() => handlePauseJob(job.id)}
                              className="flex h-8 items-center gap-1 rounded-lg border border-white/[0.1] bg-white/[0.04] px-2.5 text-xs text-[#F6EFE6]/85 hover:bg-[#3A2148]"
                            >
                              <Pause className="h-3 w-3" />
                              <span>Pause</span>
                            </button>
                          )}

                          {(job.status === "paused" ||
                            job.status === "error" ||
                            job.status === "cors-blocked" ||
                            job.status === "canceled") && (
                            <button
                              type="button"
                              onClick={() => handleResumeOrRetryJob(job.id)}
                              className="flex h-8 items-center gap-1 rounded-lg border border-[#E7A0B6]/40 bg-[#3A2148]/70 px-2.5 text-xs text-[#F3D7A1] hover:bg-[#3A2148]"
                            >
                              <RefreshCw className="h-3 w-3" />
                              <span>{job.status === "paused" ? "Resume" : "Retry"}</span>
                            </button>
                          )}

                          {(job.status === "downloading" ||
                            job.status === "queued" ||
                            job.status === "paused") && (
                            <button
                              type="button"
                              onClick={() => handleCancelJob(job.id)}
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] text-[#F6EFE6]/60 hover:border-[#C4786A]/40 hover:text-[#C4786A]"
                              aria-label="Cancel download"
                            >
                              <Square className="h-3 w-3" />
                            </button>
                          )}

                          {job.status === "completed" && (
                            <button
                              type="button"
                              onClick={() => {
                                setActiveTab("library");
                                void playItemById(job.itemId);
                              }}
                              className="flex h-8 items-center gap-1 rounded-lg bg-[#E7A0B6] px-2.5 text-xs font-semibold text-[#0A0714]"
                            >
                              <Play className="h-3 w-3" />
                              <span>Play</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => handleRemoveJob(job.id)}
                            className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F6EFE6]/45 hover:bg-white/[0.06] hover:text-[#F6EFE6]"
                            aria-label="Remove queue entry"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>

                      {/* 60fps transform progress bar */}
                      <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                        <div
                          className={`h-full origin-left rounded-full transition-transform duration-150 ${
                            job.status === "cors-blocked" || job.status === "error"
                              ? "bg-[#C4786A]"
                              : job.status === "completed"
                                ? "bg-[#F3D7A1]"
                                : "bg-[#E7A0B6]"
                          }`}
                          style={{ transform: `scaleX(${scaleX})` }}
                        />
                      </div>

                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#F6EFE6]/55 tabular-nums">
                        <span>
                          {formatBytes(job.receivedBytes)}
                          {job.totalBytes > 0 ? ` / ${formatBytes(job.totalBytes)} (${pct}%)` : ""}
                        </span>
                        {job.status === "downloading" && (
                          <span>
                            {formatSpeed(job.speedBps)} · ETA{" "}
                            {job.etaSec !== null
                              ? formatEta(
                                  Math.max(0, job.totalBytes - job.receivedBytes),
                                  job.speedBps
                                )
                              : "--"}
                          </span>
                        )}
                      </div>

                      {job.errorMessage && (
                        <div className="mt-3 rounded-xl border border-[#C4786A]/35 bg-[#C4786A]/10 p-3 text-xs text-[#F6EFE6]/90">
                          <p className="leading-relaxed">{job.errorMessage}</p>
                          {job.status === "cors-blocked" && (
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() => void handleSaveRemotePointer(job)}
                                className="flex items-center gap-1.5 rounded-lg bg-[#E7A0B6] px-2.5 py-1 text-[11px] font-semibold text-[#0A0714]"
                              >
                                <Radio className="h-3 w-3" />
                                <span>Stream Directly</span>
                              </button>
                              <a
                                href={job.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="flex items-center gap-1.5 rounded-lg border border-white/[0.12] bg-[#0A0714]/50 px-2.5 py-1 text-[11px] text-[#F3D7A1]"
                              >
                                <ExternalLink className="h-3 w-3" />
                                <span>Open in New Tab</span>
                              </a>
                              <button
                                type="button"
                                onClick={() => setActiveTab("settings")}
                                className="rounded-lg border border-white/[0.12] px-2.5 py-1 text-[11px] text-[#F6EFE6]/75 hover:text-[#F6EFE6]"
                              >
                                Server Setting
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ---------------- PLAYLISTS TAB ---------------- */}
        {activeTab === "playlists" && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[270px_1fr]">
            <div className="space-y-3">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleCreatePlaylist();
                }}
                className="space-y-2 rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-3.5"
              >
                <p className="text-xs font-medium text-[#F3D7A1]">New Playlist</p>
                <input
                  type="text"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  placeholder="Playlist name"
                  className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#0A0714]/80 px-3 text-xs text-[#F6EFE6] placeholder-[#F6EFE6]/35 outline-none focus:border-[#E7A0B6]/55"
                />
                <input
                  type="text"
                  value={newPlaylistDesc}
                  onChange={(e) => setNewPlaylistDesc(e.target.value)}
                  placeholder="Short note (optional)"
                  className="h-9 w-full rounded-xl border border-white/[0.08] bg-[#0A0714]/80 px-3 text-xs text-[#F6EFE6] placeholder-[#F6EFE6]/35 outline-none focus:border-[#E7A0B6]/55"
                />
                <button
                  type="submit"
                  disabled={!newPlaylistName.trim()}
                  className="flex h-9 w-full items-center justify-center gap-1.5 rounded-xl bg-[#E7A0B6] text-xs font-semibold text-[#0A0714] transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Create</span>
                </button>
              </form>

              <div className="space-y-1.5">
                {playlists.map((pl) => {
                  const selected = pl.id === selectedPlaylistId;
                  return (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => setSelectedPlaylistId(pl.id)}
                      className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                        selected
                          ? "border-[#E7A0B6]/45 bg-[#3A2148]/60 text-[#F3D7A1]"
                          : "border-white/[0.08] bg-[#171233]/50 text-[#F6EFE6]/80 hover:bg-[#3A2148]/30"
                      }`}
                    >
                      <div className="min-w-0">
                        <p className="truncate text-xs font-medium">{pl.name}</p>
                        <p className="text-[10px] text-[#F6EFE6]/45 tabular-nums">
                          {pl.itemIds.length} {pl.itemIds.length === 1 ? "item" : "items"}
                        </p>
                      </div>
                      <ListMusic className="h-3.5 w-3.5 shrink-0 opacity-70" />
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/55 p-4">
              {!selectedPlaylist ? (
                <div className="flex h-full min-h-[200px] flex-col items-center justify-center text-center text-xs text-[#F6EFE6]/55">
                  <FolderPlus className="mb-2 h-6 w-6 text-[#F3D7A1]/60" />
                  <span>Select or create a playlist to organize saved media.</span>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-white/[0.06] pb-3">
                    <div>
                      <h3 className="font-serif text-2xl font-medium text-[#F3D7A1]">
                        {selectedPlaylist.name}
                      </h3>
                      {selectedPlaylist.description && (
                        <p className="mt-0.5 text-xs text-[#F6EFE6]/55">
                          {selectedPlaylist.description}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      {selectedPlaylistItems.length > 0 && (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              void updateSettings({ shuffle: false });
                              void playItemById(
                                selectedPlaylistItems[0].id,
                                selectedPlaylistItems.map((x) => x.id)
                              );
                            }}
                            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#E7A0B6] px-3.5 text-xs font-semibold text-[#0A0714]"
                          >
                            <Play className="h-3.5 w-3.5" />
                            <span>Play All</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              const ids = selectedPlaylistItems.map((x) => x.id);
                              const pick = ids[Math.floor(Math.random() * ids.length)];
                              void updateSettings({ shuffle: true });
                              void playItemById(pick, ids);
                            }}
                            className="flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 text-xs text-[#F6EFE6]/85 hover:bg-[#3A2148]"
                          >
                            <Shuffle className="h-3.5 w-3.5" />
                            <span>Shuffle</span>
                          </button>
                        </>
                      )}

                      {confirmDeletePlaylistId === selectedPlaylist.id ? (
                        <div className="flex items-center gap-1.5 rounded-xl border border-[#C4786A]/40 bg-[#C4786A]/15 px-2.5 py-1.5 text-xs">
                          <button
                            type="button"
                            onClick={() => void handleDeletePlaylist(selectedPlaylist.id)}
                            className="font-semibold text-[#C4786A]"
                          >
                            Delete
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeletePlaylistId(null)}
                            className="text-[#F6EFE6]/70"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePlaylistId(selectedPlaylist.id)}
                          className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/[0.08] text-[#F6EFE6]/50 hover:border-[#C4786A]/40 hover:text-[#C4786A]"
                          aria-label="Delete playlist"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  {selectedPlaylistItems.length === 0 ? (
                    <p className="py-6 text-center text-xs text-[#F6EFE6]/50">
                      This playlist is empty. Pick items below or add from Library.
                    </p>
                  ) : (
                    <div className="divide-y divide-white/[0.06]">
                      {selectedPlaylistItems.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between gap-3 py-2"
                        >
                          <button
                            type="button"
                            onClick={() =>
                              void playItemById(
                                item.id,
                                selectedPlaylistItems.map((x) => x.id)
                              )
                            }
                            className="flex min-w-0 flex-1 items-center gap-2.5 text-left"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#0A0714]/70 text-[#F3D7A1]">
                              {item.kind === "video" ? (
                                <Film className="h-3.5 w-3.5" />
                              ) : (
                                <Music className="h-3.5 w-3.5" />
                              )}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-medium text-[#F6EFE6]">
                                {item.title}
                              </span>
                              <span className="block truncate text-[11px] text-[#F6EFE6]/45">
                                {item.artist} · {formatDuration(item.durationSec)}
                              </span>
                            </span>
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              void handleToggleItemInPlaylist(selectedPlaylist.id, item.id)
                            }
                            className="rounded-lg p-1.5 text-[#F6EFE6]/45 hover:bg-white/[0.06] hover:text-[#C4786A]"
                            aria-label="Remove from playlist"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick add from library */}
                  {items.some((i) => !selectedPlaylist.itemIds.includes(i.id)) && (
                    <div className="border-t border-white/[0.06] pt-3">
                      <p className="mb-2 text-[11px] font-medium text-[#F6EFE6]/50">
                        Add from library
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {items
                          .filter((i) => !selectedPlaylist.itemIds.includes(i.id))
                          .slice(0, 12)
                          .map((item) => (
                            <button
                              key={item.id}
                              type="button"
                              onClick={() =>
                                void handleToggleItemInPlaylist(selectedPlaylist.id, item.id)
                              }
                              className="flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0A0714]/65 px-2.5 py-1 text-[11px] text-[#F6EFE6]/75 hover:border-[#F3D7A1]/35 hover:text-[#F3D7A1]"
                            >
                              <Plus className="h-3 w-3" />
                              <span className="max-w-[160px] truncate">{item.title}</span>
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ---------------- SETTINGS TAB ---------------- */}
        {activeTab === "settings" && (
          <div className="mx-auto max-w-2xl space-y-4">
            {/* Storage usage */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-medium text-[#F3D7A1]">
                  <HardDrive className="h-4 w-4" />
                  <span>Offline Storage</span>
                </div>
                <span className="text-xs text-[#F6EFE6]/60 tabular-nums">
                  {usage.offlineCount} offline / {usage.itemCount} total
                </span>
              </div>

              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/[0.08]">
                <div
                  className="h-full origin-left rounded-full bg-[#E7A0B6] transition-transform duration-300"
                  style={{ transform: `scaleX(${Math.max(0.01, usage.percentUsed / 100)})` }}
                />
              </div>

              <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#F6EFE6]/55 tabular-nums">
                <span>Library: {formatBytes(usage.libraryBytes)}</span>
                {usage.estimateSupported && usage.quotaBytes > 0 ? (
                  <span>
                    Browser total: {formatBytes(usage.usageBytes)} /{" "}
                    {formatBytes(usage.quotaBytes)} ({usage.percentUsed}%)
                  </span>
                ) : (
                  <span>Browser quota estimate unavailable</span>
                )}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-white/[0.06] pt-3">
                {confirmClearMode === "library" ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#C4786A]/40 bg-[#C4786A]/15 px-3 py-1.5 text-xs">
                    <span>Delete all saved media?</span>
                    <button
                      type="button"
                      onClick={() => void handleClearStorage("library")}
                      className="font-semibold text-[#C4786A]"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearMode("none")}
                      className="text-[#F6EFE6]/70"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearMode("library")}
                    className="rounded-xl border border-white/[0.1] bg-white/[0.04] px-3 py-1.5 text-xs text-[#F6EFE6]/80 hover:border-[#C4786A]/40 hover:text-[#C4786A]"
                  >
                    Clear Media Library
                  </button>
                )}

                {confirmClearMode === "all" ? (
                  <div className="flex items-center gap-2 rounded-xl border border-[#C4786A]/40 bg-[#C4786A]/15 px-3 py-1.5 text-xs">
                    <span>Wipe library, playlists &amp; settings?</span>
                    <button
                      type="button"
                      onClick={() => void handleClearStorage("all")}
                      className="font-semibold text-[#C4786A]"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearMode("none")}
                      className="text-[#F6EFE6]/70"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearMode("all")}
                    className="rounded-xl border border-[#C4786A]/25 px-3 py-1.5 text-xs text-[#C4786A] hover:bg-[#C4786A]/10"
                  >
                    Reset All HluLoader Data
                  </button>
                )}
              </div>
            </div>

            {/* Playback preferences */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-4">
              <p className="mb-3 text-sm font-medium text-[#F3D7A1]">Playback</p>
              <div className="space-y-3 text-xs">
                <label className="flex items-center justify-between gap-3">
                  <span className="text-[#F6EFE6]/80">Auto-play next item in queue</span>
                  <input
                    type="checkbox"
                    checked={settings.autoPlayNext}
                    onChange={(e) => void updateSettings({ autoPlayNext: e.target.checked })}
                    className="h-4 w-4 accent-[#E7A0B6]"
                  />
                </label>
                <label className="flex items-center justify-between gap-3">
                  <span className="text-[#F6EFE6]/80">Live 60fps audio visualizer</span>
                  <input
                    type="checkbox"
                    checked={settings.visualizerEnabled}
                    onChange={(e) =>
                      void updateSettings({ visualizerEnabled: e.target.checked })
                    }
                    className="h-4 w-4 accent-[#E7A0B6]"
                  />
                </label>
              </div>
            </div>

            {/* Optional companion endpoint (OFF by default) */}
            <div className="rounded-2xl border border-white/[0.08] bg-[#171233]/70 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2 text-sm font-medium text-[#F3D7A1]">
                    <Server className="h-4 w-4" />
                    <span>Authorized Companion Endpoint</span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-[#F6EFE6]/55">
                    Optional and off by default. Point to your own self-hosted or local media
                    server that returns CORS-enabled direct files you own or have permission to
                    save. Use <code className="text-[#F3D7A1]">{"{url}"}</code> as a placeholder
                    if needed.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={settings.companionEnabled}
                  onChange={(e) =>
                    void updateSettings({ companionEnabled: e.target.checked })
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-[#E7A0B6]"
                  aria-label="Enable authorized companion endpoint"
                />
              </div>

              <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                <input
                  type="url"
                  value={endpointDraft}
                  onChange={(e) => setEndpointDraft(e.target.value)}
                  placeholder="http://localhost:8787/media?url={url}"
                  className="h-9 flex-1 rounded-xl border border-white/[0.08] bg-[#0A0714]/80 px-3 text-xs text-[#F6EFE6] placeholder-[#F6EFE6]/35 outline-none focus:border-[#E7A0B6]/55"
                />
                <button
                  type="button"
                  onClick={() => void handleSaveEndpoint()}
                  className="h-9 rounded-xl bg-[#E7A0B6] px-4 text-xs font-semibold text-[#0A0714]"
                >
                  Save URL
                </button>
              </div>
              {endpointError && (
                <p className="mt-2 text-xs text-[#C4786A]">{endpointError}</p>
              )}

              <div className="mt-3 flex items-start gap-2 rounded-xl border border-white/[0.08] bg-[#0A0714]/60 px-3 py-2 text-[11px] text-[#F6EFE6]/60">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#F3D7A1]" />
                <span>
                  HluLoader never scrapes streaming platforms, circumvents DRM, or sends URLs
                  anywhere unless you explicitly click Via Server.
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ---------------- BUILT-IN PLAYER (THEATER + MINI DOCK) ---------------- */}
      {activeItem && (
        <div className="shrink-0 border-t border-white/[0.08] bg-[#171233]/92 backdrop-blur-xl">
          {/* Expandable Theater View (video element stays mounted inside while activeItem is video) */}
          <div
            className={`overflow-hidden transition-[opacity,transform] duration-200 ${
              theaterOpen
                ? "block opacity-100 translate-y-0 px-4 pb-3 pt-4 sm:px-5"
                : "hidden opacity-0 translate-y-2"
            }`}
          >
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="min-w-0">
                <h3 className="truncate font-serif text-xl font-medium text-[#F3D7A1]">
                  {activeItem.title}
                </h3>
                <p className="truncate text-xs text-[#F6EFE6]/55">
                  {activeItem.artist} · {activeMediaIsBlob ? "Saved offline" : "Remote stream"}
                </p>
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {activeMediaIsBlob && (
                  <button
                    type="button"
                    onClick={() => void handleSaveToDevice(activeItem)}
                    className="flex h-8 items-center gap-1.5 rounded-xl border border-white/[0.08] bg-white/[0.04] px-2.5 text-xs text-[#F6EFE6]/85 hover:bg-[#3A2148]"
                  >
                    <Download className="h-3.5 w-3.5 text-[#F3D7A1]" />
                    <span className="hidden sm:inline">Save Copy</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setTheaterOpen(false)}
                  className="flex h-8 w-8 items-center justify-center rounded-xl border border-white/[0.08] bg-white/[0.04] text-[#F6EFE6]/75 hover:bg-[#3A2148]"
                  aria-label="Collapse theater view"
                >
                  <Minimize2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {activeItem.kind === "video" ? (
              <div className="relative mx-auto max-h-[360px] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#0A0714]">
                <video
                  ref={offlineVideoRef}
                  playsInline
                  controls
                  preload="metadata"
                  onTimeUpdate={onMediaTimeUpdate}
                  onLoadedMetadata={onMediaLoadedMeta}
                  onPlay={() => {
                    if (activeMediaIsBlob) setIsPlaying(true);
                  }}
                  onPause={() => {
                    if (activeMediaIsBlob) setIsPlaying(false);
                  }}
                  onEnded={onMediaEnded}
                  onError={onMediaError}
                  className={`mx-auto max-h-[360px] w-full object-contain ${
                    activeMediaIsBlob ? "block" : "hidden"
                  }`}
                />
                <video
                  ref={remoteVideoRef}
                  playsInline
                  controls
                  preload="metadata"
                  onTimeUpdate={onMediaTimeUpdate}
                  onLoadedMetadata={onMediaLoadedMeta}
                  onPlay={() => {
                    if (!activeMediaIsBlob) setIsPlaying(true);
                  }}
                  onPause={() => {
                    if (!activeMediaIsBlob) setIsPlaying(false);
                  }}
                  onEnded={onMediaEnded}
                  onError={onMediaError}
                  className={`mx-auto max-h-[360px] w-full object-contain ${
                    !activeMediaIsBlob ? "block" : "hidden"
                  }`}
                />
              </div>
            ) : (
              <FrequencyVisualizer
                analyser={analyserNode}
                isPlaying={isPlaying && theaterOpen}
                enabled={settings.visualizerEnabled}
                reducedMotion={reducedMotion}
                isRemote={!activeMediaIsBlob}
                height={108}
                barCount={52}
              />
            )}

            {mediaLoadError && (
              <p className="mt-2 text-xs text-[#C4786A]">{mediaLoadError}</p>
            )}
          </div>

          {/* Mini-docked control bar */}
          <div className="px-4 py-2.5 sm:px-5">
            {/* Seek bar */}
            <div className="mb-2 flex items-center gap-2.5">
              <span className="w-10 text-right text-[10px] text-[#F6EFE6]/50 tabular-nums">
                {formatDuration(currentTime)}
              </span>
              <input
                type="range"
                min={0}
                max={duration > 0 ? duration : 1}
                step={0.1}
                value={Math.min(currentTime, duration > 0 ? duration : 1)}
                onChange={(e) => handleSeek(Number(e.target.value))}
                className="h-1 flex-1 cursor-pointer appearance-none rounded-full bg-white/[0.12] accent-[#E7A0B6]"
                aria-label="Seek timeline"
              />
              <span className="w-10 text-[10px] text-[#F6EFE6]/50 tabular-nums">
                {formatDuration(duration)}
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Track info */}
              <div className="flex min-w-0 flex-1 items-center gap-2.5 sm:flex-initial sm:max-w-[230px]">
                <button
                  type="button"
                  onClick={() => setTheaterOpen((prev) => !prev)}
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#F3D7A1]/20 bg-[#3A2148]/70 text-[#F3D7A1]"
                  aria-label="Toggle player theater view"
                >
                  {activeItem.kind === "video" ? (
                    <Film className="h-4 w-4" />
                  ) : (
                    <Music className="h-4 w-4" />
                  )}
                </button>
                <div className="min-w-0">
                  <p className="truncate text-xs font-medium text-[#F6EFE6]">
                    {activeItem.title}
                  </p>
                  <p className="truncate text-[10px] text-[#F6EFE6]/50">
                    {activeMediaIsBlob ? "Offline" : "Remote"} · {activeItem.artist}
                  </p>
                </div>
              </div>

              {/* Core transport */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void updateSettings({ shuffle: !settings.shuffle })}
                  className={`hidden h-8 w-8 items-center justify-center rounded-lg transition-colors sm:flex ${
                    settings.shuffle
                      ? "bg-[#3A2148] text-[#F3D7A1]"
                      : "text-[#F6EFE6]/50 hover:text-[#F6EFE6]"
                  }`}
                  aria-label="Toggle shuffle"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleTrackStep(-1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F6EFE6]/75 hover:bg-white/[0.06] hover:text-[#F6EFE6]"
                  aria-label="Previous track"
                >
                  <SkipBack className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={togglePlayPause}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E7A0B6] text-[#0A0714] transition-opacity hover:opacity-90"
                  aria-label={isPlaying ? "Pause" : "Play"}
                >
                  {isPlaying ? (
                    <Pause className="h-4 w-4" />
                  ) : (
                    <Play className="h-4 w-4 translate-x-[0.5px]" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => handleTrackStep(1)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg text-[#F6EFE6]/75 hover:bg-white/[0.06] hover:text-[#F6EFE6]"
                  aria-label="Next track"
                >
                  <SkipForward className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={cycleRepeatMode}
                  className={`hidden h-8 w-8 items-center justify-center rounded-lg transition-colors sm:flex ${
                    settings.repeatMode !== "off"
                      ? "bg-[#3A2148] text-[#F3D7A1]"
                      : "text-[#F6EFE6]/50 hover:text-[#F6EFE6]"
                  }`}
                  aria-label={`Repeat mode: ${settings.repeatMode}`}
                >
                  {settings.repeatMode === "one" ? (
                    <Repeat1 className="h-3.5 w-3.5" />
                  ) : (
                    <Repeat className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>

              {/* Utilities */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={cyclePlaybackRate}
                  className="h-8 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2 text-[11px] font-medium text-[#F3D7A1] tabular-nums hover:bg-[#3A2148]"
                  title="Playback speed"
                >
                  {playbackRate}x
                </button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowSleepMenu((prev) => !prev)}
                    className={`flex h-8 items-center gap-1 rounded-lg border px-2 text-[11px] tabular-nums ${
                      sleepMinutes > 0
                        ? "border-[#E7A0B6]/45 bg-[#3A2148] text-[#F3D7A1]"
                        : "border-white/[0.08] bg-white/[0.03] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
                    }`}
                    aria-label="Sleep timer"
                  >
                    <Clock className="h-3.5 w-3.5" />
                    {sleepRemainingSec > 0 && (
                      <span>{Math.ceil(sleepRemainingSec / 60)}m</span>
                    )}
                  </button>
                  {showSleepMenu && (
                    <div className="absolute bottom-10 right-0 z-30 flex min-w-[110px] flex-col rounded-xl border border-white/[0.1] bg-[#171233] p-1 shadow-2xl">
                      {SLEEP_OPTIONS.map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => {
                            setSleepMinutes(m);
                            setShowSleepMenu(false);
                          }}
                          className={`rounded-lg px-2.5 py-1.5 text-left text-xs ${
                            sleepMinutes === m
                              ? "bg-[#3A2148] text-[#F3D7A1]"
                              : "text-[#F6EFE6]/75 hover:bg-white/[0.05]"
                          }`}
                        >
                          {m === 0 ? "Timer off" : `${m} min`}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => setMuted((prev) => !prev)}
                  className="hidden h-8 w-8 items-center justify-center rounded-lg text-[#F6EFE6]/70 hover:bg-white/[0.06] sm:flex"
                  aria-label={muted ? "Unmute" : "Mute"}
                >
                  {muted || volume === 0 ? (
                    <VolumeX className="h-3.5 w-3.5" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" />
                  )}
                </button>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.02}
                  value={muted ? 0 : volume}
                  onChange={(e) => {
                    const nextVol = Number(e.target.value);
                    setMuted(false);
                    setVolume(nextVol);
                    void updateSettings({ defaultVolume: nextVol });
                  }}
                  className="hidden h-1 w-16 cursor-pointer appearance-none rounded-full bg-white/[0.14] accent-[#F3D7A1] md:block"
                  aria-label="Volume"
                />

                <button
                  type="button"
                  onClick={() => setTheaterOpen((prev) => !prev)}
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/[0.08] bg-white/[0.03] text-[#F6EFE6]/75 hover:bg-[#3A2148]"
                  aria-label={theaterOpen ? "Minimize player" : "Expand player"}
                >
                  {theaterOpen ? (
                    <Minimize2 className="h-3.5 w-3.5" />
                  ) : (
                    <Maximize2 className="h-3.5 w-3.5" />
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
