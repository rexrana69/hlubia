// Hlubia store — Firebase-backed (async, uid-scoped), with offline localStorage mirror & outbox retry
import { CREATOR_EMAIL } from "./soren-core";
import {
  fbSignIn,
  fbDeleteUser,
  fbSignUp,
  fbSignOut,
  fbOnAuth,
  getCurrentUid,
  onUsers,
  onUserByUid,
  onEntitlement,
  onEntitlements,
  onPaymentRequests,
  onPaymentRequest,
  onBundleClaims,
  onCouple,
  onInvites,
  onPaymentsOn,
  onPrivateMode,
  onBankInfo,
  onSlots,
  saveUserByUidFB,
  setEntitlementFB,
  setInviteCodeFB,
  getInviteCodeFB,
  submitPaymentRequestFB,
  updatePaymentRequestFB,
  saveCoupleFB,
  setCoupleMemberFB,
  addInviteFB,
  removeInviteFB,
  setPaymentsOnFB,
  setPrivateModeFB,
  setBankInfoFB,
  setSlotsFB,
  setBundleClaimFB,
  clearBundleClaimFB,
  getOnce,
  r,
  encodeEmail,
  linkLegacyUidFB,
  onSponsoredSpots,
  setSponsoredSpotsFB,
  type BankInfo,
  type Slot,
  type EntitlementRecord,
  type InviteCodeRecord,
  type PaymentRequestRecord,
  type BundleClaimRecord,
  type SponsoredSpot,
} from "./firebase-client";
import type { EventItem, Tracker } from "./calendar";

export const SLOT_COUNT = 9;
export type {
  Slot,
  BankInfo,
  EntitlementRecord,
  InviteCodeRecord,
  PaymentRequestRecord,
  BundleClaimRecord,
  SponsoredSpot,
};

export type User = {
  uid?: string;
  email: string;
  name: string;
  birthday: string;
  realBirthday: string;
  age: number;
  coupleCode: string;
  partnerEmail: string | null;
  partnerUid?: string | null;
  paid: boolean;
  linkCount: number;
  createdAt: number;
  payType?: "free" | "separate" | "together" | null;
  paidAt?: number;
  lastPaymentReqId?: string;
  region: string;
  language: string;
  manualMood: string;
  periodStart?: string;
  periodCycle?: number;
  gender?: "male" | "female";
  relationshipType?: "partner" | "bestie";
  trackers?: Record<string, Tracker>; // keyed by encodeEmail -> private streak tracker
  updatedAt?: number;
};

export type Msg = {
  id: string;
  from: string;
  text: string;
  norm?: string;
  ts: number;
  likes?: string[];
  reactions?: Record<string, string[]>;
};
export type Todo = { id: string; text: string; done: boolean; by: string; ts: number };
export type Diary = { id: string; title: string; text: string; by: string; ts: number };
export type LinkItem = { id: string; url: string; note: string; by: string; ts: number; source?: string };

export type Medication = {
  id: string;
  name: string;
  dosage: string;
  frequency: string;
  forWhom: string;
  instructions?: string;
  prescribedBy?: string;
  startDate?: string;
  active: boolean;
  reminderTime?: string;
  by?: string;
  ts: number;
};

export type MedicalRecord = {
  id: string;
  title: string;
  category: "prescription" | "lab_report" | "vaccination" | "imaging" | "doctor_visit" | "other";
  date: string;
  forWhom: string;
  doctor?: string;
  clinic?: string;
  notes?: string;
  fileName?: string;
  fileData?: string;
  fileType?: string;
  fileSize?: string;
  by?: string;
  ts: number;
};

export type PartnerHealthProfile = {
  bloodGroup: string;
  allergies: string;
  chronicConditions: string;
  emergencyContact: string;
  emergencyPhone: string;
  primaryDoctor: string;
  doctorPhone: string;
  notes: string;
};

export type CalendarTask = {
  id: string;
  title: string;
  estimatedMin: number;
  priority: "urgent" | "high" | "medium" | "low";
  category: string;
  done: boolean;
  scheduledDate?: string;
  scheduledTime?: string;
  createdAt: number;
};

export type CouplePlace = {
  id: string;
  title: string;
  locationName: string;
  lat: number;
  lng: number;
  category: "romantic" | "travel" | "nature" | "food" | "culture" | "bucketlist" | "memory";
  status: "wishlist" | "visited";
  notes?: string;
  rating?: number;
  targetYear?: string;
  photos?: string[];
  addedBy: string;
  visitedDate?: string;
  ts: number;
};

export type CoupleMilestone = {
  id: string;
  title: string;
  date: string;
  category: "anniversary" | "first_date" | "trip" | "proposal" | "custom";
  notes?: string;
  icon?: string;
};

export type CoupleQuestionAnswer = {
  date: string;
  question: string;
  answers: Record<string, { text: string; answeredAt: number }>;
};

export type CoupleExpense = {
  id: string;
  title: string;
  amount: number;
  currency?: string;
  paidBy: string;
  split: "equal" | "full_partner" | "full_me" | "custom";
  category: "groceries" | "rent" | "dining" | "bills" | "travel" | "fun" | "shopping" | "other";
  date: string;
  notes?: string;
  ts: number;
};

export type CoupleShoppingItem = {
  id: string;
  text: string;
  quantity?: string;
  category: "produce" | "dairy" | "pantry" | "snacks" | "household" | "beverages" | "other";
  done: boolean;
  addedBy: string;
  urgent?: boolean;
  ts: number;
};

export type CoupleImportantDoc = {
  id: string;
  title: string;
  category: "home" | "emergency" | "pets" | "vehicle" | "utilities" | "wifi" | "other";
  valueOrInfo: string;
  contactPerson?: string;
  phoneOrEmail?: string;
  notes?: string;
  by: string;
  ts: number;
};

export type CoupleMemory = {
  id: string;
  caption: string;
  imageUrl: string;
  aestheticFilter: "vintage35mm" | "cyberpunk" | "goldenhour" | "dreamypastel" | "noir" | "polaroid";
  vibeTag: string;
  date: string;
  addedBy: string;
  stickers?: string[];
  likes?: string[];
  ts: number;
};

export type CoupleSyncAnswer = {
  id: string;
  answers: Record<string, "A" | "B">;
};

export type CoupleStreak = {
  count: number;
  lastActiveDate: string;
  longestStreak: number;
  streakFrozen?: boolean;
};

export type CoupleVibeStatus = {
  emoji: string;
  text: string;
  ts: number;
};

export type AdultVaultItem = {
  id: string;
  title: string;
  category: "intimate_note" | "anniversary_vow" | "secret_surprise" | "confidential_photo";
  contentOrUrl: string;
  addedBy: string;
  viewOnce?: boolean;
  viewedBy?: Record<string, boolean>;
  ts: number;
};

export type AdultVaultState = {
  enabledBy: Record<string, boolean>;
  pinHash?: string;
  items: AdultVaultItem[];
};

export type CoupleSavingsGoal = {
  id: string;
  title: string;
  target: number;
  saved: number;
  currency: string;
  targetDate?: string;
  ts: number;
};

export type CoupleData = {
  members?: Record<string, boolean>;
  deletedIds?: Record<string, number>;
  msgs: Msg[];
  todos: Todo[];
  diary: Diary[];
  links: LinkItem[];
  moods: Record<string, string>;
  events?: EventItem[];
  medications?: Medication[];
  medicalRecords?: MedicalRecord[];
  healthProfiles?: Record<string, PartnerHealthProfile>;
  calendarTasks?: CalendarTask[];
  places?: CouplePlace[];
  milestones?: CoupleMilestone[];
  questions?: Record<string, CoupleQuestionAnswer>;
  expenses?: CoupleExpense[];
  savingsGoals?: CoupleSavingsGoal[];
  shoppingList?: CoupleShoppingItem[];
  memories?: CoupleMemory[];
  vibeSync?: Record<string, CoupleSyncAnswer>;
  streak?: CoupleStreak;
  importantDocs?: CoupleImportantDoc[];
  activeBackground?: string;
  vibeStatus?: Record<string, CoupleVibeStatus>;
  adultVault?: AdultVaultState;
  updatedAt: number;
};

export type OutboxEntry = {
  code: string;
  updatedAt: number;
  queueId?: string;
  data: CoupleData;
};

const LS_USERS = "soren_users_v1";
const LS_SESSION = "soren_session_v1";
const LS_INVITES = "soren_invites_v1";
const LS_PAYMENTS_ON = "soren_payments_on_v1";
const LS_BANK = "soren_bank_v1";
const LS_COUPLE_PREFIX = "soren_couple_";
const LS_OUTBOX = "hlubia_outbox_v1";
const LS_PAY_REQ = "hlubia_last_pay_req_v1";

function readLS<T>(k: string, fb: T): T {
  if (typeof window === "undefined") return fb;
  try {
    const v = localStorage.getItem(k);
    return v ? (JSON.parse(v) as T) : fb;
  } catch {
    return fb;
  }
}

function writeLS(k: string, v: unknown) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    // storage full or restricted — non-fatal
  }
}

function emptyCoupleData(): CoupleData {
  return { msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 };
}

function sanitizeUser(raw: Record<string, unknown>): User {
  const copy = { ...raw };
  delete copy.pass;
  return {
    uid: typeof copy.uid === "string" ? copy.uid : undefined,
    email: typeof copy.email === "string" ? copy.email.toLowerCase() : "",
    name: typeof copy.name === "string" ? copy.name : "",
    birthday: typeof copy.birthday === "string" ? copy.birthday : "2000-01-01",
    realBirthday: typeof copy.realBirthday === "string" ? copy.realBirthday : "2000-01-01",
    age: typeof copy.age === "number" ? copy.age : 21,
    coupleCode: typeof copy.coupleCode === "string" ? copy.coupleCode : "",
    partnerEmail: typeof copy.partnerEmail === "string" ? copy.partnerEmail : null,
    partnerUid: typeof copy.partnerUid === "string" ? copy.partnerUid : null,
    paid: copy.paid === true,
    linkCount: typeof copy.linkCount === "number" ? copy.linkCount : 0,
    createdAt: typeof copy.createdAt === "number" ? copy.createdAt : Date.now(),
    payType:
      copy.payType === "free" || copy.payType === "separate" || copy.payType === "together"
        ? copy.payType
        : null,
    paidAt: typeof copy.paidAt === "number" ? copy.paidAt : undefined,
    lastPaymentReqId: typeof copy.lastPaymentReqId === "string" ? copy.lastPaymentReqId : undefined,
    region: typeof copy.region === "string" ? copy.region : "Nepal",
    language: typeof copy.language === "string" ? copy.language : "Nepali-English",
    manualMood: typeof copy.manualMood === "string" ? copy.manualMood : "loving",
    periodStart: typeof copy.periodStart === "string" ? copy.periodStart : undefined,
    periodCycle: typeof copy.periodCycle === "number" ? copy.periodCycle : undefined,
    gender: copy.gender === "male" || copy.gender === "female" ? copy.gender : undefined,
    relationshipType:
      copy.relationshipType === "partner" || copy.relationshipType === "bestie"
        ? copy.relationshipType
        : undefined,
    trackers:
      copy.trackers && typeof copy.trackers === "object" && !Array.isArray(copy.trackers)
        ? (copy.trackers as Record<string, Tracker>)
        : undefined,
    updatedAt: typeof copy.updatedAt === "number" ? copy.updatedAt : undefined,
  };
}

// In-memory caches
let usersCache: Record<string, User> = {};
let entitlementsCache: Record<string, EntitlementRecord> = {};
let paymentRequestsCache: Record<string, PaymentRequestRecord> = {};
let bundleClaimsCache: Record<string, BundleClaimRecord> = {};
let coupleCache: CoupleData = emptyCoupleData();
let invitesCache: string[] = [CREATOR_EMAIL];
let slotsCache: Slot[] = [];
let paymentsOnCache = false;
let privateModeCache = true;
let bankInfoCache: BankInfo = { text: "", qr: "", wise: "" };
let sponsoredSpotsCache: SponsoredSpot[] = [];
let spotsUnsub: (() => void) | null = null;
let publicListenersSetup = false;
let adminListenersSetup = false;
let currentCoupleCode: string | null = null;
let myUid: string | null = null;
let myEntitlement: EntitlementRecord | null = null;
let myLastPayReq: PaymentRequestRecord | null = null;
let selfUnsub: (() => void) | null = null;
let entUnsub: (() => void) | null = null;
let payReqUnsub: (() => void) | null = null;
let coupleUnsub: (() => void) | null = null;
let flushingOutbox = false;
let outboxRevision = 0;

if (typeof window !== "undefined") {
  const storedUsers = readLS<Record<string, Record<string, unknown>>>(LS_USERS, {});
  const cleaned: Record<string, User> = {};
  for (const [k, v] of Object.entries(storedUsers)) {
    if (v && typeof v === "object") {
      const su = sanitizeUser(v);
      if (su.email) cleaned[su.email] = su;
      else cleaned[k] = su;
    }
  }
  usersCache = cleaned;
  // Strip any legacy plaintext password that may have existed in localStorage
  writeLS(LS_USERS, cleaned);

  invitesCache = readLS(LS_INVITES, [CREATOR_EMAIL]);
  paymentsOnCache = localStorage.getItem(LS_PAYMENTS_ON) === "1";
  const lsBank = readLS<BankInfo>(LS_BANK, { text: "", qr: "", wise: "" });
  bankInfoCache = { text: lsBank.text || "", qr: lsBank.qr || "", wise: lsBank.wise || "" };
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return Boolean(v && typeof v === "object" && !Array.isArray(v));
}

function normalizeCouple(data: unknown): CoupleData {
  const d = isRecord(data) ? data : {};
  const toArr = <T>(v: unknown): T[] => {
    if (Array.isArray(v)) return v as T[];
    if (isRecord(v)) return Object.values(v) as T[];
    return [];
  };
  const moods: Record<string, string> = {};
  if (isRecord(d.moods)) {
    for (const [k, v] of Object.entries(d.moods)) {
      if (typeof v === "string") moods[k] = v;
    }
  }

  let members: Record<string, boolean> | undefined;
  if (isRecord(d.members)) {
    members = {};
    for (const [k, v] of Object.entries(d.members)) {
      if (v === true) members[k] = true;
    }
  }

  let adultVault: AdultVaultState | undefined;
  if (isRecord(d.adultVault)) {
    const enabledBy: Record<string, boolean> = {};
    if (isRecord(d.adultVault.enabledBy)) {
      for (const [k, v] of Object.entries(d.adultVault.enabledBy)) {
        if (v === true) enabledBy[k] = true;
      }
    }
    adultVault = {
      enabledBy,
      pinHash: typeof d.adultVault.pinHash === "string" ? d.adultVault.pinHash : undefined,
      items: toArr<AdultVaultItem>(d.adultVault.items).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    };
  }

  let deletedIds: Record<string, number> | undefined;
  if (isRecord(d.deletedIds)) {
    deletedIds = {};
    for (const [k, v] of Object.entries(d.deletedIds)) {
      if (typeof v === "number") deletedIds[k] = v;
    }
  }

  return {
    members,
    ...(deletedIds && Object.keys(deletedIds).length > 0 ? { deletedIds } : {}),
    msgs: toArr<Msg>(d.msgs).sort((a, b) => (a.ts || 0) - (b.ts || 0)),
    todos: toArr<Todo>(d.todos).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    diary: toArr<Diary>(d.diary).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    links: toArr<LinkItem>(d.links).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    events: toArr<EventItem>(d.events).sort((a, b) =>
      (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))
    ),
    medications: toArr<Medication>(d.medications).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    medicalRecords: toArr<MedicalRecord>(d.medicalRecords).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    healthProfiles: isRecord(d.healthProfiles)
      ? (d.healthProfiles as Record<string, PartnerHealthProfile>)
      : {},
    calendarTasks: toArr<CalendarTask>(d.calendarTasks).sort(
      (a, b) => (b.createdAt || 0) - (a.createdAt || 0)
    ),
    places: toArr<CouplePlace>(d.places).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    milestones: toArr<CoupleMilestone>(d.milestones).sort((a, b) => a.date.localeCompare(b.date)),
    questions: isRecord(d.questions)
      ? (d.questions as Record<string, CoupleQuestionAnswer>)
      : {},
    expenses: toArr<CoupleExpense>(d.expenses).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    savingsGoals: toArr<CoupleSavingsGoal>(d.savingsGoals).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    shoppingList: toArr<CoupleShoppingItem>(d.shoppingList).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    memories: toArr<CoupleMemory>(d.memories).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    vibeSync: isRecord(d.vibeSync) ? (d.vibeSync as Record<string, CoupleSyncAnswer>) : {},
    streak: isRecord(d.streak) ? (d.streak as CoupleStreak) : undefined,
    importantDocs: toArr<CoupleImportantDoc>(d.importantDocs).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    activeBackground: typeof d.activeBackground === "string" ? d.activeBackground : undefined,
    vibeStatus: isRecord(d.vibeStatus) ? (d.vibeStatus as Record<string, CoupleVibeStatus>) : {},
    adultVault,
    moods,
    updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : Date.now(),
  };
}

// ---- Offline outbox helpers ----
export function readOutbox(): OutboxEntry[] {
  return readLS<OutboxEntry[]>(LS_OUTBOX, []);
}

export function pendingOutboxCount(code?: string): number {
  const list = readOutbox();
  return code ? list.filter((e) => e.code === code).length : list.length;
}

function enqueueOutbox(code: string, data: CoupleData) {
  const prev = readOutbox().filter((e) => e.code !== code);
  prev.push({ code, queueId: String(Date.now()) + "_" + String(++outboxRevision), updatedAt: data.updatedAt || Date.now(), data });
  writeLS(LS_OUTBOX, prev);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("hlubia-outbox-updated"));
  }
}

function collectCoupleIds(d: CoupleData): Map<string, number> {
  const ids = new Map<string, number>();
  const add = (arr: { id?: string; ts?: number; createdAt?: number }[] | undefined) => {
    for (const item of arr || []) {
      if (item?.id) ids.set(item.id, item.ts || item.createdAt || 0);
    }
  };
  add(d.msgs);
  add(d.todos);
  add(d.diary);
  add(d.links);
  add(d.events);
  add(d.medications);
  add(d.medicalRecords);
  add(d.calendarTasks);
  add(d.places);
  add(d.milestones as unknown as { id?: string }[]);
  add(d.expenses);
  add(d.savingsGoals);
  add(d.shoppingList);
  add(d.memories);
  add(d.importantDocs);
  return ids;
}

function pruneTombstones(raw: Record<string, number>): Record<string, number> {
  const entries = Object.entries(raw)
    .filter(([, ts]) => typeof ts === "number" && Date.now() - ts < 30 * 86400000)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 200);
  return Object.fromEntries(entries);
}

function unionById<T>(
  server: T[] | undefined,
  local: T[] | undefined,
  idOf: (item: T) => string,
  deletedIds: Record<string, number>,
  tsOf: (item: T) => number
): T[] {
  const out = new Map<string, T>();
  (server || []).forEach((item, i) => out.set(idOf(item) || `s${i}`, item));
  (local || []).forEach((item, i) => {
    const id = idOf(item) || `l${i}`;
    const prev = out.get(id);
    out.set(id, prev && typeof prev === "object" && typeof item === "object" ? { ...prev, ...item } : item);
  });
  return [...out.entries()]
    .filter(([id, item]) => {
      const delAt = deletedIds[id];
      return delAt === undefined || tsOf(item) > delAt;
    })
    .map(([, item]) => item);
}

function mergeCoupleForFlush(remote: CoupleData | null, local: CoupleData): CoupleData {
  if (!remote) return local;
  const moods = { ...(remote.moods || {}), ...(local.moods || {}) };
  const deletedIds: Record<string, number> = { ...(remote.deletedIds || {}) };
  for (const [id, ts] of Object.entries(local.deletedIds || {})) {
    deletedIds[id] = Math.max(deletedIds[id] || 0, ts);
  }
  const prunedDeleted = pruneTombstones(deletedIds);
  const itemTs = (m: { ts?: number; createdAt?: number }) => m.ts || m.createdAt || 0;
  return normalizeCouple({
    ...remote,
    ...local,
    deletedIds: prunedDeleted,
    moods,
    msgs: unionById(remote.msgs, local.msgs, (m) => m.id, prunedDeleted, itemTs),
    todos: unionById(remote.todos, local.todos, (m) => m.id, prunedDeleted, itemTs),
    diary: unionById(remote.diary, local.diary, (m) => m.id, prunedDeleted, itemTs),
    links: unionById(remote.links, local.links, (m) => m.id, prunedDeleted, itemTs),
    events: unionById(remote.events, local.events, (m) => m.id, prunedDeleted, () => 0),
    medications: unionById(remote.medications, local.medications, (m) => m.id, prunedDeleted, itemTs),
    medicalRecords: unionById(remote.medicalRecords, local.medicalRecords, (m) => m.id, prunedDeleted, itemTs),
    calendarTasks: unionById(remote.calendarTasks, local.calendarTasks, (m) => m.id, prunedDeleted, itemTs),
    places: unionById(remote.places, local.places, (m) => m.id, prunedDeleted, itemTs),
    milestones: unionById(remote.milestones, local.milestones, (m) => m.id, prunedDeleted, () => 0),
    expenses: unionById(remote.expenses, local.expenses, (m) => m.id, prunedDeleted, itemTs),
    savingsGoals: unionById(remote.savingsGoals, local.savingsGoals, (m) => m.id, prunedDeleted, itemTs),
    shoppingList: unionById(remote.shoppingList, local.shoppingList, (m) => m.id, prunedDeleted, itemTs),
    memories: unionById(remote.memories, local.memories, (m) => m.id, prunedDeleted, itemTs),
    importantDocs: unionById(remote.importantDocs, local.importantDocs, (m) => m.id, prunedDeleted, itemTs),
    updatedAt: Math.max(remote.updatedAt || 0, local.updatedAt || 0),
  });
}

export async function flushOutbox(): Promise<number> {
  if (flushingOutbox || typeof window === "undefined" || !navigator.onLine) return 0;
  const queue = readOutbox();
  if (queue.length === 0) return 0;
  flushingOutbox = true;
  let flushed = 0;
  const doneQueueIds = new Map<string, string | undefined>();
  try {
    for (const item of queue) {
      try {
        const remoteRaw = await getOnce<Record<string, unknown>>(r.couple(item.code));
        const remote = remoteRaw ? normalizeCouple(remoteRaw) : null;
        const merged = mergeCoupleForFlush(remote, item.data);
        await saveCoupleFB(item.code, merged as unknown as Record<string, unknown>);
        if (currentCoupleCode === item.code) {
          coupleCache = merged;
          writeLS(`${LS_COUPLE_PREFIX}${item.code}_v1`, merged);
        }
        doneQueueIds.set(item.code, item.queueId);
        flushed += 1;
      } catch {
        // keep this snapshot; a newer enqueue during flush is preserved below
      }
    }
    const latest = readOutbox().filter((entry) => {
      return !doneQueueIds.has(entry.code) || entry.queueId !== doneQueueIds.get(entry.code);
    });
    writeLS(LS_OUTBOX, latest);
    window.dispatchEvent(new CustomEvent("hlubia-outbox-updated"));
  } finally {
    flushingOutbox = false;
  }
  return flushed;
}

// ---- Hydrate offline localStorage mirror cleanly ----
export function hydrateCoupleFromLocal(code: string): CoupleData {
  const lsKey = `${LS_COUPLE_PREFIX}${code}_v1`;
  const cached = readLS<unknown>(lsKey, null);
  if (cached) {
    coupleCache = normalizeCouple(cached);
  } else if (currentCoupleCode !== code) {
    coupleCache = emptyCoupleData();
  }
  return coupleCache;
}

// ---- Listeners ----
export function setupFirebaseListeners(userEmail: string | null) {
  if (typeof window === "undefined") return;

  if (!publicListenersSetup) {
    publicListenersSetup = true;

    onPaymentsOn((on) => {
      paymentsOnCache = on;
      localStorage.setItem(LS_PAYMENTS_ON, on ? "1" : "0");
      window.dispatchEvent(new CustomEvent("soren-payments-updated"));
    });

    onPrivateMode((on) => {
      privateModeCache = on;
      window.dispatchEvent(new CustomEvent("soren-payments-updated"));
    });

    onBankInfo((info) => {
      bankInfoCache = { text: info?.text || "", qr: info?.qr || "", wise: info?.wise || "" };
      writeLS(LS_BANK, bankInfoCache);
      window.dispatchEvent(new CustomEvent("soren-bank-updated"));
    });

    window.addEventListener("online", () => {
      void flushOutbox();
    });
  }

  if (userEmail && isCreatorEmail(userEmail) && !adminListenersSetup) {
    setupAdminListeners();
  }
}

export function setupAdminListeners() {
  if (adminListenersSetup || typeof window === "undefined") return;
  adminListenersSetup = true;

  onUsers((rawUsers) => {
    const mapped: Record<string, User> = {};
    for (const [uid, val] of Object.entries(rawUsers || {})) {
      if (!isRecord(val)) continue;
      const u = sanitizeUser({ ...val, uid });
      if (u.email) mapped[u.email] = u;
    }
    usersCache = mapped;
    writeLS(LS_USERS, mapped);
    window.dispatchEvent(new CustomEvent("soren-users-updated"));
  });

  onEntitlements((ents) => {
    entitlementsCache = ents || {};
    window.dispatchEvent(new CustomEvent("soren-payments-updated"));
  });

  onPaymentRequests((reqs) => {
    paymentRequestsCache = reqs || {};
    window.dispatchEvent(new CustomEvent("hlubia-payments-requests-updated"));
  });

  onBundleClaims((claims) => {
    bundleClaimsCache = claims || {};
    window.dispatchEvent(new CustomEvent("hlubia-payments-requests-updated"));
  });

  onInvites((invites) => {
    invitesCache = invites || [CREATOR_EMAIL];
    writeLS(LS_INVITES, invitesCache);
    window.dispatchEvent(new CustomEvent("soren-invites-updated"));
  });

  onSlots((slots) => {
    slotsCache = Array.isArray(slots) ? slots : [];
    window.dispatchEvent(new CustomEvent("soren-slots-updated"));
  });
}

function attachSelfListeners(uid: string) {
  myUid = uid;
  if (selfUnsub) {
    try { selfUnsub(); } catch {}
    selfUnsub = null;
  }
  if (entUnsub) {
    try { entUnsub(); } catch {}
    entUnsub = null;
  }

  selfUnsub = onUserByUid(uid, (raw) => {
    if (!raw) return;
    const u = sanitizeUser({ ...raw, uid });
    if (u.email) {
      if (myEntitlement?.paid) {
        u.paid = true;
        u.payType = myEntitlement.payType ?? u.payType;
        u.paidAt = myEntitlement.paidAt ?? u.paidAt;
      }
      usersCache[u.email] = u;
      writeLS(LS_USERS, usersCache);
      window.dispatchEvent(new CustomEvent("soren-users-updated"));
      if (u.lastPaymentReqId) attachPaymentRequestListener(u.lastPaymentReqId);
    }
  });

  entUnsub = onEntitlement(uid, (ent) => {
    myEntitlement = ent;
    window.dispatchEvent(new CustomEvent("soren-payments-updated"));
  });

  if (!spotsUnsub) {
    try {
      spotsUnsub = onSponsoredSpots((spots) => {
        sponsoredSpotsCache = Array.isArray(spots) ? spots : [];
        window.dispatchEvent(new CustomEvent("hlubia-spots-updated"));
      });
    } catch {
      // offline or rules not deployed yet
    }
  }

  const savedReqId = typeof window !== "undefined" ? localStorage.getItem(LS_PAY_REQ) : null;
  if (savedReqId) attachPaymentRequestListener(savedReqId);
}

export function attachPaymentRequestListener(reqId: string) {
  if (!reqId || typeof window === "undefined") return;
  localStorage.setItem(LS_PAY_REQ, reqId);
  if (payReqUnsub) {
    try { payReqUnsub(); } catch {}
    payReqUnsub = null;
  }
  try {
    payReqUnsub = onPaymentRequest(reqId, (req) => {
      myLastPayReq = req;
      window.dispatchEvent(new CustomEvent("hlubia-payments-requests-updated"));
    });
  } catch {
    // offline or denied
  }
}

export function setupCoupleListener(code: string) {
  if (!code || code === "HLUBIA-DEMO") return;
  if (currentCoupleCode === code && coupleUnsub) return;
  if (coupleUnsub) {
    try { coupleUnsub(); } catch {}
    coupleUnsub = null;
  }
  currentCoupleCode = code;
  hydrateCoupleFromLocal(code);
  try {
    coupleUnsub = onCouple(code, (raw) => {
      if (Object.keys(raw).length === 0) {
        // Keep local mirror intact if DB returned empty on offline/pending init
        return;
      }
      coupleCache = normalizeCouple(raw);
      writeLS(`${LS_COUPLE_PREFIX}${code}_v1`, coupleCache);
      window.dispatchEvent(new CustomEvent("soren-couple", { detail: code }));
    });
  } catch {
    // offline fallback already hydrated
  }
}

// ---- Auth ----
export async function signUp(
  email: string,
  password: string,
  userData: Omit<User, "email" | "uid" | "paid" | "payType" | "paidAt">,
  inviteCode?: string
): Promise<User> {
  const cred = await fbSignUp(email, password);
  const uid = cred.user.uid;
  const cleanEmail = email.toLowerCase();
  const isCreator = cleanEmail === CREATOR_EMAIL;

  let u: User = {
    ...userData,
    uid,
    email: cleanEmail,
    paid: false, // Server-authoritative via entitlements/{uid}; Creator bypasses via isCreatorEmail
    payType: null,
    createdAt: userData.createdAt || Date.now(),
  };

  const normalizedJoinCode = inviteCode?.trim().toUpperCase();
  if (normalizedJoinCode) {
    let invite: InviteCodeRecord | null = null;
    try {
      invite = await getInviteCodeFB(normalizedJoinCode);
    } catch (error) {
      try { await fbDeleteUser(cred.user); } catch {}
      throw error;
    }
    if (!invite || invite.ownerUid === uid || (invite.partnerUid && invite.partnerUid !== uid)) {
      try { await fbDeleteUser(cred.user); } catch {}
      throw new Error("Invite code not found or already paired. Check the code and try again.");
    }
    u = {
      ...u,
      coupleCode: invite.code,
      partnerEmail: invite.ownerEmail.toLowerCase(),
      partnerUid: invite.ownerUid,
      linkCount: Math.max(1, u.linkCount || 0),
    };
    try {
      await joinInviteCode(invite.code, u);
    } catch {
      const latest = await getInviteCodeFB(invite.code).catch(() => null);
      if (latest?.partnerUid === uid) {
        await joinInviteCode(invite.code, u);
      } else {
        try { await fbDeleteUser(cred.user); } catch {}
        throw new Error("That invite code was claimed by someone else. Ask your person for a fresh code.");
      }
    }
    await saveUserByUidFB(uid, u as unknown as Record<string, unknown>);
  } else {
    await saveUserByUidFB(uid, u as unknown as Record<string, unknown>);
    if (u.coupleCode) await registerInviteCode(u);
  }

  usersCache[cleanEmail] = u;
  writeLS(LS_USERS, usersCache);
  attachSelfListeners(uid);
  if (isCreator) setupAdminListeners();
  return u;
}

async function adoptLegacyProfile(email: string, uid: string): Promise<void> {
  const legacyKey = encodeEmail(email);
  if (!legacyKey || legacyKey === uid) return;
  try {
    const legacy = await getOnce<Record<string, unknown>>(r.userByUid(legacyKey));
    if (!legacy || String(legacy.email || "").toLowerCase() !== email.toLowerCase()) return;
    const current = await getOnce<Record<string, unknown>>(r.userByUid(uid));
    if (!current) {
      await saveUserByUidFB(uid, { ...legacy, email: email.toLowerCase(), uid });
    }
    if (legacy.uid !== uid) await linkLegacyUidFB(legacyKey, uid);
  } catch {
    // offline, or rules not deployed — local cache still serves the session
  }
}

export async function signIn(email: string, password: string) {
  const cred = await fbSignIn(email, password);
  const uid = cred.user.uid;
  attachSelfListeners(uid);
  await adoptLegacyProfile(email, uid);
  if (isCreatorEmail(email)) setupAdminListeners();
  return cred;
}

export async function signOut() {
  if (selfUnsub) { try { selfUnsub(); } catch {} selfUnsub = null; }
  if (entUnsub) { try { entUnsub(); } catch {} entUnsub = null; }
  if (payReqUnsub) { try { payReqUnsub(); } catch {} payReqUnsub = null; }
  if (coupleUnsub) { try { coupleUnsub(); } catch {} coupleUnsub = null; }
  currentCoupleCode = null;
  myUid = null;
  myEntitlement = null;
  myLastPayReq = null;
  await fbSignOut();
  if (typeof window !== "undefined") {
    localStorage.removeItem(LS_SESSION);
    localStorage.removeItem(LS_PAY_REQ);
  }
}

export function onAuthChange(cb: (user: User | null) => void) {
  return fbOnAuth(async (fbUser) => {
    if (!fbUser?.email) {
      cb(null);
      return;
    }
    attachSelfListeners(fbUser.uid);
    await adoptLegacyProfile(fbUser.email, fbUser.uid);
    if (isCreatorEmail(fbUser.email)) setupAdminListeners();
    const u = await getUser(fbUser.email, fbUser.uid);
    cb(u);
  });
}

// Session (local quick hint)
export function session(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(LS_SESSION);
}

export function setSession(e: string | null) {
  if (typeof window === "undefined") return;
  if (e) localStorage.setItem(LS_SESSION, e.toLowerCase());
  else localStorage.removeItem(LS_SESSION);
}

// ---- User CRUD (uid-scoped; no plaintext pass ever persisted) ----
export async function getUser(email: string, explicitUid?: string): Promise<User | null> {
  const key = email.toLowerCase();
  const targetUid = explicitUid || usersCache[key]?.uid || (myUid && usersCache[key]?.email === key ? myUid : getCurrentUid());

  if (targetUid) {
    try {
      const fb = await getOnce<Record<string, unknown>>(r.userByUid(targetUid));
      if (fb) {
        const u = sanitizeUser({ ...fb, uid: targetUid });
        if (myEntitlement?.paid && targetUid === myUid) {
          u.paid = true;
          u.payType = myEntitlement.payType ?? u.payType;
          u.paidAt = myEntitlement.paidAt ?? u.paidAt;
        }
        usersCache[key] = u;
        writeLS(LS_USERS, usersCache);
        return u;
      }
    } catch {
      // offline fallback below
    }
    try {
      const legacy = await getOnce<Record<string, unknown>>(r.userByUid(encodeEmail(key)));
      if (legacy && String(legacy.email || "").toLowerCase() === key) {
        const u = sanitizeUser({ ...legacy, uid: targetUid, email: key });
        usersCache[key] = u;
        writeLS(LS_USERS, usersCache);
        void adoptLegacyProfile(key, targetUid);
        return u;
      }
    } catch {
      // legacy node unreadable until rules deploy
    }
  }

  if (usersCache[key]) return usersCache[key];
  const ls = readLS<Record<string, Record<string, unknown>>>(LS_USERS, {});
  if (ls[key]) {
    const u = sanitizeUser(ls[key]);
    usersCache[key] = u;
    return u;
  }
  return null;
}

export async function saveUser(u: User) {
  const cleanEmail = u.email.toLowerCase();
  if (cleanEmail.endsWith(".demo@hlubia.app")) return;
  const uid = u.uid || getCurrentUid();
  const safe = sanitizeUser({ ...(u as unknown as Record<string, unknown>), email: cleanEmail, uid: uid ?? undefined });
  usersCache[cleanEmail] = safe;
  writeLS(LS_USERS, usersCache);
  if (!uid) return;
  const payload: Record<string, unknown> = { ...safe };
  delete payload.paid;
  delete payload.payType;
  delete payload.paidAt;
  delete payload.pass;
  await saveUserByUidFB(uid, payload);
}

export function allUsers(): Record<string, User> {
  return usersCache;
}

export function allEntitlements(): Record<string, EntitlementRecord> {
  return entitlementsCache;
}

export function allPaymentRequests(): PaymentRequestRecord[] {
  return Object.values(paymentRequestsCache).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
}

export function allBundleClaims(): Record<string, BundleClaimRecord> {
  return bundleClaimsCache;
}

export function getMyEntitlement(): EntitlementRecord | null {
  return myEntitlement;
}

export function getMyLastPaymentRequest(): PaymentRequestRecord | null {
  return myLastPayReq;
}

// ---- Invite Codes (exact code lookup — no /users list enumeration) ----
export async function lookupInviteCode(code: string): Promise<InviteCodeRecord | null> {
  return getInviteCodeFB(code);
}

export async function registerInviteCode(user: User): Promise<void> {
  const uid = user.uid || getCurrentUid();
  if (!uid || !user.coupleCode) return;
  const code = user.coupleCode.trim().toUpperCase();
  await setInviteCodeFB({
    code,
    ownerUid: uid,
    ownerEmail: user.email.toLowerCase(),
    ownerName: user.name,
    partnerUid: user.partnerUid ?? null,
    partnerEmail: user.partnerEmail ?? null,
    createdAt: Date.now(),
  });
  await setCoupleMemberFB(code, uid);
}

export async function joinInviteCode(code: string, joiner: User): Promise<InviteCodeRecord> {
  const normalized = code.trim().toUpperCase();
  const uid = joiner.uid || getCurrentUid();
  if (!uid) throw new Error("Please sign in first.");
  const rec = await getInviteCodeFB(normalized);
  if (!rec) throw new Error("Invite code not found. Double-check the code and your connection.");
  if (rec.ownerUid === uid) throw new Error("That is already your own room code.");
  if (rec.partnerUid && rec.partnerUid !== uid) throw new Error("This couple code is already paired with someone else.");
  const updated: InviteCodeRecord = { ...rec, partnerUid: uid, partnerEmail: joiner.email.toLowerCase() };
  await setInviteCodeFB(updated);
  await setCoupleMemberFB(normalized, uid);
  return updated;
}

// ---- Payment Requests (One-time lifetime — NO honour-system auto-unlock) ----
export async function submitPaymentRequest(params: {
  user: User;
  plan: "separate" | "together";
  currency: string;
  amount: number;
  method: "global_ime_qr" | "international_link";
  refId: string;
  payerName: string;
  partnerEmail?: string;
}): Promise<PaymentRequestRecord> {
  const uid = params.user.uid || getCurrentUid();
  if (!uid) throw new Error("Please sign in before submitting payment verification.");
  const reqId = `pr_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const record: PaymentRequestRecord = {
    id: reqId,
    uid,
    email: params.user.email.toLowerCase(),
    userName: params.user.name,
    plan: params.plan,
    currency: params.currency,
    amount: params.amount,
    method: params.method,
    refId: params.refId.trim(),
    payerName: params.payerName.trim(),
    partnerEmail: params.partnerEmail?.trim().toLowerCase() || "",
    status: "pending",
    createdAt: Date.now(),
  };
  await submitPaymentRequestFB(record);
  myLastPayReq = record;
  attachPaymentRequestListener(reqId);
  await saveUser({ ...params.user, uid, lastPaymentReqId: reqId });
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("hlubia-payments-requests-updated"));
  }
  return record;
}

export async function approvePaymentRequest(req: PaymentRequestRecord): Promise<void> {
  const now = Date.now();
  await setEntitlementFB(req.uid, {
    paid: true,
    payType: req.plan,
    paidAt: now,
    reqId: req.id,
  });
  await updatePaymentRequestFB(req.id, {
    status: "approved",
    reviewedAt: now,
    reviewNote: "Verified — lifetime access unlocked",
  });
  if (req.plan === "together" && req.partnerEmail) {
    const pEmail = req.partnerEmail.toLowerCase();
    const partnerUser = usersCache[pEmail];
    if (partnerUser?.uid) {
      await setEntitlementFB(partnerUser.uid, {
        paid: true,
        payType: "together",
        paidAt: now,
        reqId: req.id,
        giftedBy: req.email,
      });
    } else {
      await setBundleClaimFB(pEmail, req.email, req.id);
    }
  }
}

export async function rejectPaymentRequest(reqId: string, reason: string): Promise<void> {
  await updatePaymentRequestFB(reqId, {
    status: "rejected",
    reviewedAt: Date.now(),
    reviewNote: reason.trim() || "Reference ID could not be matched. Please recheck and resubmit.",
  });
}

export async function assignBundleClaimToUser(partnerEmail: string, byEmail: string, reqId?: string): Promise<boolean> {
  const p = usersCache[partnerEmail.toLowerCase()];
  if (!p?.uid) return false;
  await setEntitlementFB(p.uid, {
    paid: true,
    payType: "together",
    paidAt: Date.now(),
    reqId,
    giftedBy: byEmail,
  });
  await clearBundleClaimFB(partnerEmail);
  return true;
}

export async function grantVipEntitlement(email: string, uid?: string): Promise<void> {
  const targetUid = uid || usersCache[email.toLowerCase()]?.uid;
  if (!targetUid) return;
  await setEntitlementFB(targetUid, {
    paid: true,
    payType: "free",
    paidAt: Date.now(),
  });
}

// ---- Invites (Creator only in RTDB) ----
export function invites(): string[] {
  return invitesCache;
}

export function isInvited(email: string) {
  return invitesCache.map((x) => x.toLowerCase()).includes(email.toLowerCase());
}

export async function addInvite(email: string) {
  const em = email.toLowerCase();
  if (!invitesCache.map((x) => x.toLowerCase()).includes(em)) {
    invitesCache.push(em);
    writeLS(LS_INVITES, invitesCache);
    await addInviteFB(em);
  }
}

export async function removeInvite(email: string) {
  if (email.toLowerCase() === CREATOR_EMAIL) return;
  invitesCache = invitesCache.filter((x) => x.toLowerCase() !== email.toLowerCase());
  writeLS(LS_INVITES, invitesCache);
  await removeInviteFB(email);
}

// ---- Slots ----
export function slots(): Slot[] {
  const out: Slot[] = [];
  for (let i = 0; i < SLOT_COUNT; i++) out.push(slotsCache[i] || { a: "", b: "" });
  return out;
}

export async function setSlots(s: Slot[]) {
  slotsCache = s;
  await setSlotsFB(s);
  window.dispatchEvent(new CustomEvent("soren-slots-updated"));
}

// ---- Payments & Privacy Flags ----
export function paymentsOn(): boolean {
  return paymentsOnCache;
}

export function privateMode(): boolean {
  return privateModeCache;
}

export function isCreatorEmail(email: string) {
  return email.toLowerCase() === CREATOR_EMAIL;
}

export function isVipOrCreator(email: string): boolean {
  const em = email.toLowerCase();
  if (isCreatorEmail(em)) return true;
  if (isInvited(em)) return true;
  const u = usersCache[em];
  if (u?.partnerEmail) {
    const p = u.partnerEmail.toLowerCase();
    if (isCreatorEmail(p) || isInvited(p)) return true;
  }
  return false;
}

export function siteAllows(email: string, hasJoinCode = false): boolean {
  if (isVipOrCreator(email)) return true;
  if (!privateModeCache) return true;
  if (hasJoinCode) return true;
  return isInvited(email);
}

export async function setPaymentsOn(on: boolean) {
  paymentsOnCache = on;
  localStorage.setItem(LS_PAYMENTS_ON, on ? "1" : "0");
  await setPaymentsOnFB(on);
}

export async function setPrivateMode(on: boolean) {
  privateModeCache = on;
  await setPrivateModeFB(on);
  window.dispatchEvent(new CustomEvent("soren-payments-updated"));
}

export function bankInfo(): BankInfo {
  return bankInfoCache;
}

export function sponsoredSpots(): SponsoredSpot[] {
  return sponsoredSpotsCache;
}

export async function saveSponsoredSpots(spots: SponsoredSpot[]): Promise<void> {
  sponsoredSpotsCache = spots;
  await setSponsoredSpotsFB(spots);
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("hlubia-spots-updated"));
  }
}

export async function setBankInfo(text: string, qr: string, wise: string) {
  bankInfoCache = { text, qr, wise };
  writeLS(LS_BANK, bankInfoCache);
  await setBankInfoFB(text, qr, wise);
}

// ---- Couple Data (instant offline mirror hydrate + outbox queue) ----
export function coupleData(code: string): CoupleData {
  if (code === "HLUBIA-DEMO") return coupleCache;
  if (currentCoupleCode !== code || coupleCache.updatedAt === 0) {
    hydrateCoupleFromLocal(code);
  }
  if (currentCoupleCode !== code) {
    setupCoupleListener(code);
  }
  return coupleCache;
}

export async function saveCouple(code: string, data: CoupleData) {
  if (code === "HLUBIA-DEMO") return;
  const now = Date.now();
  const prevIds = collectCoupleIds(coupleCache);
  const nextIds = collectCoupleIds(data);
  const deletedIds: Record<string, number> = {
    ...(coupleCache.deletedIds || {}),
    ...(data.deletedIds || {}),
  };
  for (const id of prevIds.keys()) {
    if (!nextIds.has(id)) deletedIds[id] = now;
  }
  for (const id of nextIds.keys()) {
    delete deletedIds[id];
  }
  const prunedDeleted = pruneTombstones(deletedIds);

  const stamped: CoupleData = {
    ...data,
    ...(Object.keys(prunedDeleted).length > 0 ? { deletedIds: prunedDeleted } : {}),
    updatedAt: now,
  };
  delete stamped.members;
  coupleCache = stamped;
  writeLS(`${LS_COUPLE_PREFIX}${code}_v1`, stamped);

  if (typeof window !== "undefined" && !navigator.onLine) {
    enqueueOutbox(code, stamped);
    return;
  }
  try {
    await saveCoupleFB(code, stamped as unknown as Record<string, unknown>);
  } catch {
    enqueueOutbox(code, stamped);
  }
}

// ---- Helpers ----
export function makeCode(): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto === "undefined" || typeof crypto.getRandomValues !== "function") {
    throw new Error("Secure room codes are unavailable in this browser.");
  }
  crypto.getRandomValues(bytes);
  const suffix = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("").toUpperCase();
  return "HLUBIA-" + suffix;
}

export function calcAge(birthday: string): number {
  const parts = birthday.split("-").map(Number);
  if (parts.length !== 3 || parts.some((part) => !Number.isInteger(part))) return 0;
  const [year, month, day] = parts;
  const b = new Date(year, month - 1, day);
  if (b.getFullYear() !== year || b.getMonth() !== month - 1 || b.getDate() !== day) return 0;
  const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a < 0 ? 0 : a;
}

export function hasLifetimeAccess(u: User): boolean {
  if (isVipOrCreator(u.email)) return true;
  if (!u.uid) return false;
  return Boolean((u.uid === myUid && myEntitlement?.paid) || entitlementsCache[u.uid]?.paid);
}

export function canUseApp(u: User): boolean {
  return !paymentsOn() || hasLifetimeAccess(u);
}
