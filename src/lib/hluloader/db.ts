export type MediaKind = "audio" | "video";

export type MediaStatus =
  | "saved"
  | "queued"
  | "downloading"
  | "paused"
  | "error"
  | "remote";

export type SourceType =
  | "direct-url"
  | "local-file"
  | "generated-demo"
  | "companion";

export interface HluMediaItem {
  id: string;
  title: string;
  artist: string;
  kind: MediaKind;
  mimeType: string;
  extension: string;
  sourceUrl?: string;
  sourceType: SourceType;
  fileName: string;
  sizeBytes: number;
  durationSec?: number;
  savedOffline: boolean;
  blob?: Blob;
  createdAt: number;
  updatedAt: number;
  lastPlayedAt?: number;
  playCount: number;
  status: MediaStatus;
  errorMessage?: string;
  isCorsBlocked?: boolean;
  notes?: string;
}

export interface HluMediaMeta extends Omit<HluMediaItem, "blob"> {
  hasBlob: boolean;
}

export interface HluPlaylist {
  id: string;
  name: string;
  description: string;
  itemIds: string[];
  createdAt: number;
  updatedAt: number;
}

export interface HluSettings {
  companionEnabled: boolean;
  companionEndpoint: string;
  defaultVolume: number;
  defaultPlaybackRate: number;
  viewMode: "list" | "grid";
  autoPlayNext: boolean;
  shuffle: boolean;
  repeatMode: "off" | "all" | "one";
  visualizerEnabled: boolean;
}

export interface StorageUsage {
  usageBytes: number;
  quotaBytes: number;
  libraryBytes: number;
  itemCount: number;
  offlineCount: number;
  percentUsed: number;
  estimateSupported: boolean;
  persisted: boolean;
}

export interface UrlClassification {
  supported: boolean;
  reason?:
    | "empty"
    | "invalid"
    | "protocol"
    | "unsupported-platform"
    | "adaptive-manifest"
    | "unknown-extension";
  normalizedUrl?: string;
  host?: string;
  extension?: string;
  fileName?: string;
  kind?: MediaKind;
  mimeType?: string;
  message?: string;
}

export const DB_NAME = "hluloader-db-v1";
export const DB_VERSION = 1;

export const STORES = {
  items: "items",
  playlists: "playlists",
  settings: "settings",
} as const;

const SETTINGS_RECORD_KEY = "app-settings";

export const DEFAULT_SETTINGS: HluSettings = {
  companionEnabled: false,
  companionEndpoint: "",
  defaultVolume: 0.75,
  defaultPlaybackRate: 1,
  viewMode: "list",
  autoPlayNext: true,
  shuffle: false,
  repeatMode: "off",
  visualizerEnabled: true,
};

export const MAX_RECOMMENDED_SINGLE_BLOB_BYTES = 250 * 1024 * 1024; // 250 MB

const AUDIO_EXT_MIME: Record<string, string> = {
  mp3: "audio/mpeg",
  m4a: "audio/mp4",
  wav: "audio/wav",
  ogg: "audio/ogg",
  oga: "audio/ogg",
  opus: "audio/opus",
  aac: "audio/aac",
  flac: "audio/flac",
  weba: "audio/webm",
};

const VIDEO_EXT_MIME: Record<string, string> = {
  mp4: "video/mp4",
  m4v: "video/mp4",
  webm: "video/webm",
  ogv: "video/ogg",
  mov: "video/quicktime",
};

const UNSUPPORTED_STREAMING_HOSTS = [
  "youtube.com",
  "youtu.be",
  "music.youtube.com",
  "tiktok.com",
  "instagram.com",
  "facebook.com",
  "fb.watch",
  "twitter.com",
  "x.com",
  "spotify.com",
  "open.spotify.com",
  "soundcloud.com",
  "vimeo.com",
  "twitch.tv",
  "netflix.com",
  "disneyplus.com",
  "hulu.com",
  "music.apple.com",
  "podcasts.apple.com",
  "dailymotion.com",
  "bilibili.com",
  "reddit.com",
  "pinterest.com",
];

const ADAPTIVE_MANIFEST_EXTENSIONS = new Set(["m3u8", "mpd", "ism", "f4m"]);

const MIME_TO_EXT: Record<string, string> = {
  "audio/mpeg": "mp3",
  "audio/mp3": "mp3",
  "audio/mp4": "m4a",
  "audio/x-m4a": "m4a",
  "audio/wav": "wav",
  "audio/x-wav": "wav",
  "audio/wave": "wav",
  "audio/ogg": "ogg",
  "audio/opus": "opus",
  "audio/aac": "aac",
  "audio/flac": "flac",
  "audio/webm": "weba",
  "video/mp4": "mp4",
  "video/webm": "webm",
  "video/ogg": "ogv",
  "video/quicktime": "mov",
};

export const SUPPORTED_FILE_ACCEPT =
  "audio/*,video/*,.mp3,.m4a,.wav,.ogg,.oga,.opus,.aac,.flac,.weba,.mp4,.m4v,.webm,.ogv,.mov";

let dbPromise: Promise<IDBDatabase> | null = null;

export function isIndexedDbAvailable(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.indexedDB !== "undefined" &&
    window.indexedDB !== null
  );
}

export function createId(prefix = "hl"): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}

export function openHluDb(): Promise<IDBDatabase> {
  if (!isIndexedDbAvailable()) {
    return Promise.reject(
      new Error("IndexedDB is unavailable in this browser environment.")
    );
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = window.indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORES.items)) {
        const itemsStore = db.createObjectStore(STORES.items, { keyPath: "id" });
        itemsStore.createIndex("kind", "kind", { unique: false });
        itemsStore.createIndex("savedOffline", "savedOffline", { unique: false });
        itemsStore.createIndex("createdAt", "createdAt", { unique: false });
        itemsStore.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.playlists)) {
        const playlistsStore = db.createObjectStore(STORES.playlists, {
          keyPath: "id",
        });
        playlistsStore.createIndex("updatedAt", "updatedAt", { unique: false });
      }
      if (!db.objectStoreNames.contains(STORES.settings)) {
        db.createObjectStore(STORES.settings, { keyPath: "key" });
      }
    };

    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      db.onclose = () => {
        dbPromise = null;
      };
      resolve(db);
    };

    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Could not open HluLoader storage."));
    };

    request.onblocked = () => {
      dbPromise = null;
      reject(new Error("Storage upgrade blocked by another open tab."));
    };
  });

  return dbPromise;
}

function toMeta(item: HluMediaItem): HluMediaMeta {
  const { blob, ...rest } = item;
  return {
    ...rest,
    hasBlob: Boolean(blob && blob.size > 0),
    sizeBytes: rest.sizeBytes > 0 ? rest.sizeBytes : blob?.size ?? 0,
  };
}

function extractExtension(input: string): string {
  const cleaned = input.split("?")[0].split("#")[0];
  const lastSegment = cleaned.split("/").pop() ?? "";
  const dotIdx = lastSegment.lastIndexOf(".");
  if (dotIdx <= 0 || dotIdx === lastSegment.length - 1) return "";
  return lastSegment.slice(dotIdx + 1).toLowerCase().replace(/[^a-z0-9]/g, "");
}

export function detectMediaFromInput(
  urlOrFileName: string,
  contentType?: string | null
): { kind: MediaKind; extension: string; mimeType: string; recognized: boolean } {
  const rawMime = (contentType ?? "").split(";")[0].trim().toLowerCase();
  const extFromName = extractExtension(urlOrFileName);

  if (extFromName && VIDEO_EXT_MIME[extFromName]) {
    return {
      kind: "video",
      extension: extFromName,
      mimeType: rawMime.startsWith("video/") ? rawMime : VIDEO_EXT_MIME[extFromName],
      recognized: true,
    };
  }
  if (extFromName && AUDIO_EXT_MIME[extFromName]) {
    return {
      kind: "audio",
      extension: extFromName,
      mimeType: rawMime.startsWith("audio/") ? rawMime : AUDIO_EXT_MIME[extFromName],
      recognized: true,
    };
  }
  if (rawMime.startsWith("video/")) {
    return {
      kind: "video",
      extension: MIME_TO_EXT[rawMime] ?? (extFromName || "mp4"),
      mimeType: rawMime,
      recognized: true,
    };
  }
  if (rawMime.startsWith("audio/")) {
    return {
      kind: "audio",
      extension: MIME_TO_EXT[rawMime] ?? (extFromName || "mp3"),
      mimeType: rawMime,
      recognized: true,
    };
  }

  return {
    kind: "audio",
    extension: extFromName || "bin",
    mimeType: rawMime || "application/octet-stream",
    recognized: false,
  };
}

function isUnsupportedHost(hostname: string): string | null {
  const lower = hostname.toLowerCase().replace(/^www\./, "");
  for (const blocked of UNSUPPORTED_STREAMING_HOSTS) {
    if (lower === blocked || lower.endsWith(`.${blocked}`)) {
      return blocked;
    }
  }
  return null;
}

export function classifyUrlSupport(rawUrl: string): UrlClassification {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return { supported: false, reason: "empty" };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return {
      supported: false,
      reason: "invalid",
      message: "Enter a full direct media URL starting with https:// or http://.",
    };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return {
      supported: false,
      reason: "protocol",
      message: "Only http:// and https:// direct media links are supported.",
    };
  }

  const host = parsed.hostname.toLowerCase().replace(/^www\./, "");
  const blockedHost = isUnsupportedHost(host);
  if (blockedHost) {
    return {
      supported: false,
      reason: "unsupported-platform",
      host: blockedHost,
      normalizedUrl: parsed.toString(),
      message:
        "HluLoader does not scrape or bypass streaming platforms or protected pages. Paste a direct, authorized, public-domain, or Creative Commons media URL (.mp4, .webm, .mp3, .m4a, .wav, .ogg), import a local file, or configure your own authorized local endpoint in Settings.",
    };
  }

  const ext = extractExtension(parsed.pathname);
  if (ADAPTIVE_MANIFEST_EXTENSIONS.has(ext)) {
    return {
      supported: false,
      reason: "adaptive-manifest",
      host,
      extension: ext,
      normalizedUrl: parsed.toString(),
      message:
        "Adaptive or DRM-protected stream manifests (.m3u8, .mpd) are not supported. Use a direct downloadable file URL (.mp4, .webm, .mp3, .m4a, .wav, .ogg) or import a local file.",
    };
  }

  let rawFileName = "";
  try {
    rawFileName = decodeURIComponent(parsed.pathname.split("/").pop() ?? "");
  } catch {
    rawFileName = parsed.pathname.split("/").pop() ?? "";
  }
  const detected = detectMediaFromInput(rawFileName || parsed.pathname);

  if (!detected.recognized) {
    return {
      supported: true,
      reason: "unknown-extension",
      host,
      extension: ext || undefined,
      fileName: sanitizeFileName(rawFileName || host, "mp3"),
      normalizedUrl: parsed.toString(),
      kind: detected.kind,
      mimeType: detected.mimeType,
      message:
        "No standard media extension detected. Click Inspect to probe Content-Type, or confirm this is a direct authorized media file before saving.",
    };
  }

  return {
    supported: true,
    host,
    extension: detected.extension,
    fileName: sanitizeFileName(rawFileName || `${host}.${detected.extension}`, detected.extension),
    normalizedUrl: parsed.toString(),
    kind: detected.kind,
    mimeType: detected.mimeType,
  };
}

export function sanitizeFileName(name: string, fallbackExt?: string): string {
  const cleaned = name
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001F]+/g, "_")
    .replace(/\s+/g, " ")
    .replace(/^\.+/, "")
    .slice(0, 120);

  if (!cleaned) {
    return fallbackExt ? `media.${fallbackExt}` : "media";
  }
  if (fallbackExt && !cleaned.includes(".")) {
    return `${cleaned}.${fallbackExt}`;
  }
  return cleaned;
}

export function deriveTitleFromFileName(fileName: string): string {
  const base = fileName.replace(/\.[a-z0-9]{1,8}$/i, "");
  const readable = base
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return readable || "Untitled Media";
}

export function parseContentDispositionFileName(headerValue: string | null): string | null {
  if (!headerValue) return null;
  const utf8Match = headerValue.match(/filename\*\s*=\s*UTF-8''([^;]+)/i);
  if (utf8Match && utf8Match[1]) {
    try {
      return sanitizeFileName(decodeURIComponent(utf8Match[1].trim()));
    } catch {
      return sanitizeFileName(utf8Match[1].trim());
    }
  }
  const plainMatch = headerValue.match(/filename\s*=\s*"?([^";]+)"?/i);
  if (plainMatch && plainMatch[1]) {
    return sanitizeFileName(plainMatch[1].trim());
  }
  return null;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB", "TB"];
  const idx = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const val = bytes / Math.pow(1024, idx);
  return `${val >= 10 || idx === 0 ? val.toFixed(0) : val.toFixed(1)} ${units[idx]}`;
}

export function formatDuration(seconds?: number): string {
  if (seconds === undefined || !Number.isFinite(seconds) || seconds < 0) return "--:--";
  const total = Math.floor(seconds);
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatSpeed(bytesPerSec: number): string {
  if (!Number.isFinite(bytesPerSec) || bytesPerSec <= 0) return "0 B/s";
  return `${formatBytes(bytesPerSec)}/s`;
}

export function formatEta(remainingBytes: number, bytesPerSec: number): string {
  if (
    !Number.isFinite(remainingBytes) ||
    !Number.isFinite(bytesPerSec) ||
    remainingBytes <= 0 ||
    bytesPerSec <= 0
  ) {
    return "--";
  }
  const sec = Math.ceil(remainingBytes / bytesPerSec);
  if (sec < 60) return `${sec}s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  if (min < 60) return `${min}m ${rem}s`;
  const hr = Math.floor(min / 60);
  return `${hr}h ${min % 60}m`;
}

export function normalizeCompanionEndpoint(raw: string): {
  valid: boolean;
  normalized?: string;
  error?: string;
} {
  const trimmed = raw.trim();
  if (!trimmed) return { valid: true, normalized: "" };
  try {
    const testCandidate = trimmed.includes("{url}")
      ? trimmed.replaceAll("{url}", encodeURIComponent("https://example.com/a.mp3"))
      : trimmed;
    const parsed = new URL(testCandidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { valid: false, error: "Endpoint must use http:// or https://." };
    }
    return { valid: true, normalized: trimmed };
  } catch {
    return { valid: false, error: "Enter a valid http:// or https:// server URL." };
  }
}

export function buildCompanionFetchUrl(endpoint: string, targetUrl: string): string {
  const clean = endpoint.trim();
  if (clean.includes("{url}")) {
    return clean.replaceAll("{url}", encodeURIComponent(targetUrl));
  }
  const sep = clean.includes("?") ? "&" : "?";
  return `${clean}${sep}url=${encodeURIComponent(targetUrl)}`;
}

// ---------------- IndexedDB CRUD ----------------

export async function putItem(item: HluMediaItem): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.items, "readwrite");
    tx.objectStore(STORES.items).put(item);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save media item."));
    tx.onabort = () => reject(tx.error ?? new Error("Save transaction aborted."));
  });
}

export async function getItem(id: string): Promise<HluMediaItem | null> {
  const db = await openHluDb();
  return new Promise<HluMediaItem | null>((resolve, reject) => {
    const tx = db.transaction(STORES.items, "readonly");
    const req = tx.objectStore(STORES.items).get(id);
    req.onsuccess = () => resolve((req.result as HluMediaItem | undefined) ?? null);
    req.onerror = () => reject(req.error ?? new Error("Failed to read media item."));
  });
}

export async function getItemBlob(id: string): Promise<Blob | null> {
  const item = await getItem(id);
  return item?.blob ?? null;
}

export async function getAllItemsMeta(): Promise<HluMediaMeta[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openHluDb();
  return new Promise<HluMediaMeta[]>((resolve, reject) => {
    const results: HluMediaMeta[] = [];
    const tx = db.transaction(STORES.items, "readonly");
    const req = tx.objectStore(STORES.items).openCursor();
    req.onsuccess = () => {
      const cursor = req.result;
      if (cursor) {
        const value = cursor.value as HluMediaItem;
        results.push(toMeta(value));
        cursor.continue();
      } else {
        results.sort((a, b) => b.createdAt - a.createdAt);
        resolve(results);
      }
    };
    req.onerror = () => reject(req.error ?? new Error("Failed to load library items."));
  });
}

export async function updateItemMeta(
  id: string,
  patch: Partial<Omit<HluMediaItem, "id" | "blob">>
): Promise<HluMediaMeta | null> {
  const db = await openHluDb();
  return new Promise<HluMediaMeta | null>((resolve, reject) => {
    const tx = db.transaction(STORES.items, "readwrite");
    const store = tx.objectStore(STORES.items);
    const getReq = store.get(id);
    let updated: HluMediaMeta | null = null;

    getReq.onsuccess = () => {
      const existing = getReq.result as HluMediaItem | undefined;
      if (!existing) {
        return;
      }
      const next: HluMediaItem = {
        ...existing,
        ...patch,
        id: existing.id,
        blob: existing.blob,
        updatedAt: Date.now(),
      };
      store.put(next);
      updated = toMeta(next);
    };

    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error ?? new Error("Failed to update media item."));
  });
}

export async function deleteItem(id: string): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORES.items, STORES.playlists], "readwrite");
    tx.objectStore(STORES.items).delete(id);

    const playlistsStore = tx.objectStore(STORES.playlists);
    const cursorReq = playlistsStore.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        const pl = cursor.value as HluPlaylist;
        if (pl.itemIds.includes(id)) {
          cursor.update({
            ...pl,
            itemIds: pl.itemIds.filter((itemId) => itemId !== id),
            updatedAt: Date.now(),
          });
        }
        cursor.continue();
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete media item."));
  });
}

export async function clearItems(): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORES.items, STORES.playlists], "readwrite");
    tx.objectStore(STORES.items).clear();

    const playlistsStore = tx.objectStore(STORES.playlists);
    const cursorReq = playlistsStore.openCursor();
    cursorReq.onsuccess = () => {
      const cursor = cursorReq.result;
      if (cursor) {
        const pl = cursor.value as HluPlaylist;
        if (pl.itemIds.length > 0) {
          cursor.update({
            ...pl,
            itemIds: [],
            updatedAt: Date.now(),
          });
        }
        cursor.continue();
      }
    };

    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to clear media library."));
  });
}

export async function getAllPlaylists(): Promise<HluPlaylist[]> {
  if (!isIndexedDbAvailable()) return [];
  const db = await openHluDb();
  return new Promise<HluPlaylist[]>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readonly");
    const req = tx.objectStore(STORES.playlists).getAll();
    req.onsuccess = () => {
      const list = (req.result as HluPlaylist[] | undefined) ?? [];
      list.sort((a, b) => b.updatedAt - a.updatedAt);
      resolve(list);
    };
    req.onerror = () => reject(req.error ?? new Error("Failed to load playlists."));
  });
}

export async function putPlaylist(playlist: HluPlaylist): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readwrite");
    tx.objectStore(STORES.playlists).put(playlist);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save playlist."));
  });
}

export async function deletePlaylist(id: string): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readwrite");
    tx.objectStore(STORES.playlists).delete(id);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to delete playlist."));
  });
}

export async function addItemToPlaylist(
  playlistId: string,
  itemId: string
): Promise<HluPlaylist | null> {
  const db = await openHluDb();
  return new Promise<HluPlaylist | null>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readwrite");
    const store = tx.objectStore(STORES.playlists);
    const req = store.get(playlistId);
    let updated: HluPlaylist | null = null;

    req.onsuccess = () => {
      const existing = req.result as HluPlaylist | undefined;
      if (!existing) return;
      if (existing.itemIds.includes(itemId)) {
        updated = existing;
        return;
      }
      const next: HluPlaylist = {
        ...existing,
        itemIds: [...existing.itemIds, itemId],
        updatedAt: Date.now(),
      };
      store.put(next);
      updated = next;
    };

    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error ?? new Error("Failed to update playlist."));
  });
}

export async function removeItemFromPlaylist(
  playlistId: string,
  itemId: string
): Promise<HluPlaylist | null> {
  const db = await openHluDb();
  return new Promise<HluPlaylist | null>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readwrite");
    const store = tx.objectStore(STORES.playlists);
    const req = store.get(playlistId);
    let updated: HluPlaylist | null = null;

    req.onsuccess = () => {
      const existing = req.result as HluPlaylist | undefined;
      if (!existing) return;
      const next: HluPlaylist = {
        ...existing,
        itemIds: existing.itemIds.filter((id) => id !== itemId),
        updatedAt: Date.now(),
      };
      store.put(next);
      updated = next;
    };

    tx.oncomplete = () => resolve(updated);
    tx.onerror = () => reject(tx.error ?? new Error("Failed to update playlist."));
  });
}

export async function clearPlaylists(): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(STORES.playlists, "readwrite");
    tx.objectStore(STORES.playlists).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to clear playlists."));
  });
}

export async function getSettings(): Promise<HluSettings> {
  if (!isIndexedDbAvailable()) return { ...DEFAULT_SETTINGS };
  const db = await openHluDb();
  return new Promise<HluSettings>((resolve) => {
    const tx = db.transaction(STORES.settings, "readonly");
    const req = tx.objectStore(STORES.settings).get(SETTINGS_RECORD_KEY);
    req.onsuccess = () => {
      const record = req.result as
        | { key: string; value?: Partial<HluSettings> }
        | undefined;
      resolve({
        ...DEFAULT_SETTINGS,
        ...(record?.value ?? {}),
      });
    };
    req.onerror = () => resolve({ ...DEFAULT_SETTINGS });
  });
}

export async function saveSettings(
  patch: Partial<HluSettings>
): Promise<HluSettings> {
  const current = await getSettings();
  const next: HluSettings = {
    ...current,
    ...patch,
    defaultVolume: Math.min(1, Math.max(0, patch.defaultVolume ?? current.defaultVolume)),
    defaultPlaybackRate: Math.min(
      2,
      Math.max(0.75, patch.defaultPlaybackRate ?? current.defaultPlaybackRate)
    ),
  };

  const db = await openHluDb();
  return new Promise<HluSettings>((resolve, reject) => {
    const tx = db.transaction(STORES.settings, "readwrite");
    tx.objectStore(STORES.settings).put({
      key: SETTINGS_RECORD_KEY,
      value: next,
    });
    tx.oncomplete = () => resolve(next);
    tx.onerror = () => reject(tx.error ?? new Error("Failed to save settings."));
  });
}

export async function getStorageUsage(): Promise<StorageUsage> {
  let libraryBytes = 0;
  let itemCount = 0;
  let offlineCount = 0;

  try {
    const items = await getAllItemsMeta();
    itemCount = items.length;
    for (const item of items) {
      if (item.savedOffline || item.hasBlob) {
        offlineCount += 1;
        libraryBytes += item.sizeBytes || 0;
      }
    }
  } catch {
    // Keep fallback zeros when storage is unavailable
  }

  let usageBytes = libraryBytes;
  let quotaBytes = 0;
  let estimateSupported = false;
  let persisted = false;

  if (typeof navigator !== "undefined" && navigator.storage) {
    if (typeof navigator.storage.estimate === "function") {
      try {
        const est = await navigator.storage.estimate();
        estimateSupported = true;
        usageBytes = typeof est.usage === "number" ? est.usage : libraryBytes;
        quotaBytes = typeof est.quota === "number" ? est.quota : 0;
      } catch {
        estimateSupported = false;
      }
    }
    if (typeof navigator.storage.persisted === "function") {
      try {
        persisted = await navigator.storage.persisted();
      } catch {
        persisted = false;
      }
    }
  }

  const percentUsed =
    quotaBytes > 0 ? Math.min(100, Math.round((usageBytes / quotaBytes) * 1000) / 10) : 0;

  return {
    usageBytes,
    quotaBytes,
    libraryBytes,
    itemCount,
    offlineCount,
    percentUsed,
    estimateSupported,
    persisted,
  };
}

export async function checkQuotaForSize(bytes: number): Promise<{
  ok: boolean;
  warning?: string;
  availableBytes?: number;
}> {
  if (bytes <= 0) return { ok: true };

  if (typeof navigator !== "undefined" && navigator.storage?.estimate) {
    try {
      const est = await navigator.storage.estimate();
      if (typeof est.quota === "number" && typeof est.usage === "number") {
        const available = Math.max(0, est.quota - est.usage);
        if (bytes > available * 0.98) {
          return {
            ok: false,
            availableBytes: available,
            warning: `Not enough offline browser storage. File needs ${formatBytes(
              bytes
            )}, approximately ${formatBytes(available)} available.`,
          };
        }
        if (bytes > MAX_RECOMMENDED_SINGLE_BLOB_BYTES) {
          return {
            ok: true,
            availableBytes: available,
            warning: `Large file (${formatBytes(bytes)}). Saving offline may take extra memory.`,
          };
        }
        return { ok: true, availableBytes: available };
      }
    } catch {
      // Ignore estimate errors and fall through to soft size hint
    }
  }

  if (bytes > MAX_RECOMMENDED_SINGLE_BLOB_BYTES) {
    return {
      ok: true,
      warning: `Large file (${formatBytes(bytes)}). Saving offline may use significant browser storage.`,
    };
  }
  return { ok: true };
}

export async function clearAllHluData(): Promise<void> {
  const db = await openHluDb();
  return new Promise<void>((resolve, reject) => {
    const tx = db.transaction(
      [STORES.items, STORES.playlists, STORES.settings],
      "readwrite"
    );
    tx.objectStore(STORES.items).clear();
    tx.objectStore(STORES.playlists).clear();
    tx.objectStore(STORES.settings).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error ?? new Error("Failed to clear HluLoader data."));
  });
}
