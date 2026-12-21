// Soren store — Firebase-backed (async), with localStorage cache fallback
import { CREATOR_EMAIL } from "./soren-core";
import {
  fbSignIn, fbSignUp, fbSignOut, fbOnAuth,
  onUsers, onCouple, onInvites, onPaymentsOn, onPrivateMode, onBankInfo, onSlots,
  saveUserFB, saveCoupleFB,
  addInviteFB, removeInviteFB, setPaymentsOnFB, setPrivateModeFB, setBankInfoFB, setSlotsFB, Slot,
  setBundleClaimFB, getBundleClaimFB, clearBundleClaimFB, BankInfo,
  getOnce, r
} from "./firebase-client";
import type { EventItem, Tracker } from "./calendar";
import { emptyTracker } from "./calendar";

export const SLOT_COUNT = 9;
export type { Slot };

export type User = {
  email: string; name: string; pass: string;
  birthday: string; realBirthday: string; age: number;
  coupleCode: string; partnerEmail: string | null;
  paid: boolean; linkCount: number; createdAt: number;
  payType?: "free" | "separate" | "together" | null;
  paidAt?: number;
  region: string; language: string;
  manualMood: string; periodStart?: string; periodCycle?: number;
  gender?: "male" | "female";
  relationshipType?: "partner" | "bestie"; // Partner or Best Friends two-person space
  trackers?: Record<string, Tracker>;   // keyed by encodeEmail -> no-fap streak (male only)
  updatedAt?: number;
};

export type Msg = {
  id: string;
  from: string;
  text: string;
  norm?: string;
  ts: number;
  likes?: string[];
  reactions?: Record<string, string[]>; // emoji -> array of user emails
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
  rating?: number; // 1-5 hearts
  targetYear?: string;
  photos?: string[];
  addedBy: string;
  visitedDate?: string;
  ts: number;
};

export type CoupleMilestone = {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: "anniversary" | "first_date" | "trip" | "proposal" | "custom";
  notes?: string;
  icon?: string;
};

export type CoupleQuestionAnswer = {
  date: string; // YYYY-MM-DD
  question: string;
  answers: Record<string, { text: string; answeredAt: number }>; // email -> answer
};

// --- Adult Necessities ---
export type CoupleExpense = {
  id: string;
  title: string;
  amount: number;
  currency?: string;
  paidBy: string; // user email
  split: "equal" | "full_partner" | "full_me" | "custom";
  category: "groceries" | "rent" | "dining" | "bills" | "travel" | "fun" | "shopping" | "other";
  date: string; // YYYY-MM-DD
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

// --- Teenager Aesthetics & Fashion ---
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
  id: string; // question id
  answers: Record<string, "A" | "B">; // email -> option
};

export type CoupleStreak = {
  count: number;
  lastActiveDate: string; // YYYY-MM-DD
  longestStreak: number;
  streakFrozen?: boolean;
};

// --- Live Vibe Check (For Teenagers & Couples) ---
export type CoupleVibeStatus = {
  emoji: string;
  text: string;
  ts: number;
};

// --- Adult Intimate Vault (Strictly Age 20+ Confirmed Adults, Dual-Consent) ---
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
  enabledBy: Record<string, boolean>; // Both partners must explicitly enable { [email]: true }
  pinHash?: string; // 4-digit security PIN hash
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
  msgs: Msg[]; todos: Todo[]; diary: Diary[]; links: LinkItem[];
  moods: Record<string, string>;
  events?: EventItem[];
  medications?: Medication[];
  medicalRecords?: MedicalRecord[];
  healthProfiles?: Record<string, PartnerHealthProfile>;
  calendarTasks?: CalendarTask[];
  places?: CouplePlace[];
  milestones?: CoupleMilestone[];
  questions?: Record<string, CoupleQuestionAnswer>; // date -> Q&A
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

const LS_USERS = "soren_users_v1";
const LS_SESSION = "soren_session_v1";
const LS_INVITES = "soren_invites_v1";
const LS_PAYMENTS_ON = "soren_payments_on_v1";
const LS_BANK = "soren_bank_v1";
const LS_COUPLE_PREFIX = "soren_couple_";

function readLS<T>(k: string, fb: T): T {
  if (typeof window === "undefined") return fb;
  try { const v = localStorage.getItem(k); return v ? JSON.parse(v) as T : fb; } catch { return fb; }
}
function writeLS(k: string, v: unknown) {
  if (typeof window === "undefined") return;
  localStorage.setItem(k, JSON.stringify(v));
}

// In-memory caches for realtime sync
let usersCache: Record<string, User> = {};
let coupleCache: CoupleData = { msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 };
let invitesCache: string[] = [CREATOR_EMAIL];
let slotsCache: Slot[] = [];
let paymentsOnCache = false;
let privateModeCache = true; // invite-only by default
let bankInfoCache: BankInfo = { text: "", qr: "", wise: "" };
let listenersSetup = false;
let currentCoupleCode: string | null = null;

// Initialize caches from localStorage (for instant load)
if (typeof window !== "undefined") {
  usersCache = readLS(LS_USERS, {});
  invitesCache = readLS(LS_INVITES, [CREATOR_EMAIL]);
  paymentsOnCache = localStorage.getItem(LS_PAYMENTS_ON) === "1";
  bankInfoCache = { ...readLS<BankInfo>(LS_BANK, { text: "", qr: "", wise: "" }), wise: readLS<BankInfo>(LS_BANK, { text: "", qr: "", wise: "" }).wise || "" };
}

// Setup Firebase realtime listeners
export function setupFirebaseListeners(userEmail: string | null) {
  if (listenersSetup || typeof window === "undefined") return;
  listenersSetup = true;

  onUsers((users) => {
    usersCache = users || {};
    writeLS(LS_USERS, usersCache);
    window.dispatchEvent(new CustomEvent("soren-users-updated"));
  });

  onInvites((invites) => {
    invitesCache = invites || [CREATOR_EMAIL];
    writeLS(LS_INVITES, invitesCache);
    window.dispatchEvent(new CustomEvent("soren-invites-updated"));
  });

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
    const fb = info || {};
    bankInfoCache = { text: fb.text || "", qr: fb.qr || "", wise: fb.wise || "" };
    writeLS(LS_BANK, bankInfoCache);
    window.dispatchEvent(new CustomEvent("soren-bank-updated"));
  });

  onSlots((slots) => {
    slotsCache = Array.isArray(slots) ? slots : [];
    window.dispatchEvent(new CustomEvent("soren-slots-updated"));
  });

  // Couple listener will be set when user has a coupleCode
  if (userEmail) {
    const u = usersCache[userEmail.toLowerCase()];
    if (u?.coupleCode) setupCoupleListener(u.coupleCode);
  }
}

let coupleUnsub: (() => void) | null = null;
function normalizeCouple(data: unknown): CoupleData {
  const d = (data && typeof data === "object" ? data : {}) as Record<string, unknown>;
  const toArr = <T>(v: unknown): T[] => {
    if (Array.isArray(v)) return v as T[];
    if (v && typeof v === "object") return Object.values(v as Record<string, T>);
    return [];
  };
  const moodsRaw = d.moods;
  const moods: Record<string, string> =
    moodsRaw && typeof moodsRaw === "object" && !Array.isArray(moodsRaw)
      ? (moodsRaw as Record<string, string>)
      : {};
  return {
    msgs: toArr<Msg>(d.msgs).sort((a, b) => (a.ts || 0) - (b.ts || 0)),
    todos: toArr<Todo>(d.todos).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    diary: toArr<Diary>(d.diary).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    links: toArr<LinkItem>(d.links).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    events: toArr<EventItem>(d.events).sort((a, b) => (a.date + (a.time || "")).localeCompare(b.date + (b.time || ""))),
    medications: toArr<Medication>(d.medications).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    medicalRecords: toArr<MedicalRecord>(d.medicalRecords).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    healthProfiles: (d.healthProfiles && typeof d.healthProfiles === "object" && !Array.isArray(d.healthProfiles))
      ? (d.healthProfiles as Record<string, PartnerHealthProfile>)
      : {},
    calendarTasks: toArr<CalendarTask>(d.calendarTasks).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)),
    places: toArr<CouplePlace>(d.places).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    milestones: toArr<CoupleMilestone>(d.milestones).sort((a, b) => a.date.localeCompare(b.date)),
    questions: (d.questions && typeof d.questions === "object" && !Array.isArray(d.questions))
      ? (d.questions as Record<string, CoupleQuestionAnswer>)
      : {},
    expenses: toArr<CoupleExpense>(d.expenses).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    savingsGoals: toArr<CoupleSavingsGoal>(d.savingsGoals).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    shoppingList: toArr<CoupleShoppingItem>(d.shoppingList).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    memories: toArr<CoupleMemory>(d.memories).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    vibeSync: (d.vibeSync && typeof d.vibeSync === "object" && !Array.isArray(d.vibeSync))
      ? (d.vibeSync as Record<string, CoupleSyncAnswer>)
      : {},
    streak: d.streak && typeof d.streak === "object" ? (d.streak as CoupleStreak) : undefined,
    importantDocs: toArr<CoupleImportantDoc>(d.importantDocs).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
    activeBackground: typeof d.activeBackground === "string" ? d.activeBackground : undefined,
    vibeStatus: (d.vibeStatus && typeof d.vibeStatus === "object" && !Array.isArray(d.vibeStatus))
      ? (d.vibeStatus as Record<string, CoupleVibeStatus>)
      : {},
    adultVault: d.adultVault && typeof d.adultVault === "object"
      ? {
          enabledBy: ((d.adultVault as any).enabledBy && typeof (d.adultVault as any).enabledBy === "object")
            ? (d.adultVault as any).enabledBy
            : {},
          pinHash: typeof (d.adultVault as any).pinHash === "string" ? (d.adultVault as any).pinHash : undefined,
          items: toArr<AdultVaultItem>((d.adultVault as any).items).sort((a, b) => (b.ts || 0) - (a.ts || 0)),
        }
      : undefined,
    moods,
    updatedAt: typeof d.updatedAt === "number" ? d.updatedAt : Date.now(),
  };
}
export function setupCoupleListener(code: string) {
  if (currentCoupleCode === code) return;
  if (coupleUnsub) { try { coupleUnsub(); } catch { /* noop */ } coupleUnsub = null; }
  currentCoupleCode = code;
  coupleUnsub = onCouple(code, (data) => {
    coupleCache = normalizeCouple(data);
    const lsKey = `${LS_COUPLE_PREFIX}${code}_v1`;
    writeLS(lsKey, coupleCache);
    window.dispatchEvent(new CustomEvent("soren-couple", { detail: code }));
  });
}

// Auth
export async function signUp(email: string, password: string, userData: Omit<User, "email" | "pass">) {
  await fbSignUp(email, password);
  const u: User = { email: email.toLowerCase(), pass: password, ...userData };
  await saveUserFB(email, u);
  return u;
}

export async function signIn(email: string, password: string) {
  await fbSignIn(email, password);
  // user data will come via onUsers listener
}

export async function signOut() {
  await fbSignOut();
  if (typeof window !== "undefined") localStorage.removeItem(LS_SESSION);
}

export function onAuthChange(cb: (user: User | null) => void) {
  return fbOnAuth(async (fbUser) => {
    if (fbUser) {
      const u = await getUser(fbUser.email!);
      cb(u);
    } else {
      cb(null);
    }
  });
}

// Session (local only for quick check)
export function session(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(LS_SESSION);
}
export function setSession(e: string | null) {
  if (e) localStorage.setItem(LS_SESSION, e.toLowerCase());
  else localStorage.removeItem(LS_SESSION);
}

// User CRUD
export async function getUser(email: string): Promise<User | null> {
  const key = email.toLowerCase();
  // Check cache first
  if (usersCache[key]) return usersCache[key];
  // Fallback to localStorage
  const ls = readLS<Record<string, User>>(LS_USERS, {});
  if (ls[key]) return ls[key];
  // Fetch from Firebase
  const fb = await getOnce<User>(r.user(email));
  if (fb) { usersCache[key] = fb; writeLS(LS_USERS, usersCache); return fb; }
  return null;
}

export async function saveUser(u: User) {
  if (u.email.toLowerCase().endsWith(".demo@hlubia.app")) return;
  usersCache[u.email.toLowerCase()] = u;
  writeLS(LS_USERS, usersCache);
  await saveUserFB(u.email, u);
}

export function allUsers(): Record<string, User> {
  return usersCache;
}

// Invites
export function invites(): string[] { return invitesCache; }
export function isInvited(email: string) { return invitesCache.map(x => x.toLowerCase()).includes(email.toLowerCase()); }
export async function addInvite(email: string) {
  if (!invitesCache.map(x => x.toLowerCase()).includes(email.toLowerCase())) {
    invitesCache.push(email.toLowerCase());
    writeLS(LS_INVITES, invitesCache);
    await addInviteFB(email);
  }
}
export async function removeInvite(email: string) {
  if (email.toLowerCase() === CREATOR_EMAIL) return;
  invitesCache = invitesCache.filter(x => x.toLowerCase() !== email.toLowerCase());
  writeLS(LS_INVITES, invitesCache);
  await removeInviteFB(email);
}

// Slots (9 couple slots, synced via Firebase)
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

// Payments
export function paymentsOn(): boolean { return paymentsOnCache; }
export function privateMode(): boolean { return privateModeCache; }
export function isCreatorEmail(email: string) { return email.toLowerCase() === CREATOR_EMAIL; }
export function isVipOrCreator(email: string): boolean {
  const em = email.toLowerCase();
  if (isCreatorEmail(em)) return true;
  if (isInvited(em)) return true;
  const u = allUsers()[em];
  if (u?.partnerEmail) {
    const p = u.partnerEmail.toLowerCase();
    if (isCreatorEmail(p) || isInvited(p)) return true;
  }
  return false;
}
export function siteAllows(email: string): boolean {
  if (isVipOrCreator(email)) return true;
  if (!privateModeCache) return true;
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
// Bundle: payer covers partner -> claim auto-applied on partner register/login
export async function claimBundle(partnerEmail: string, by: string) {
  await setBundleClaimFB(partnerEmail, by);
}
export async function consumeBundleClaim(email: string): Promise<boolean> {
  const c = await getBundleClaimFB(email);
  if (!c) return false;
  await clearBundleClaimFB(email);
  return true;
}
export function bankInfo(): BankInfo { return bankInfoCache; }
export async function setBankInfo(text: string, qr: string, wise: string) {
  bankInfoCache = { text, qr, wise };
  writeLS(LS_BANK, bankInfoCache);
  await setBankInfoFB(text, qr, wise);
}

// Couple data
export function coupleData(code: string): CoupleData {
  if (currentCoupleCode !== code) setupCoupleListener(code);
  return coupleCache;
}

export async function saveCouple(code: string, data: CoupleData) {
  if (code === "HLUBIA-DEMO") return;
  coupleCache = { ...data, updatedAt: Date.now() };
  const lsKey = `${LS_COUPLE_PREFIX}${code}_v1`;
  writeLS(lsKey, coupleCache);
  await saveCoupleFB(code, coupleCache);
}

// Helpers
export function makeCode(): string { return "HLUBIA-" + Math.random().toString(36).slice(2, 7).toUpperCase(); }
export function calcAge(birthday: string): number {
  const b = new Date(birthday); if (isNaN(b.getTime())) return 21;
  const now = new Date(); let a = now.getFullYear() - b.getFullYear();
  const m = now.getMonth() - b.getMonth(); if (m < 0 || (m === 0 && now.getDate() < b.getDate())) a--;
  return a;
}

export function canUseApp(u: User): boolean {
  if (isVipOrCreator(u.email)) return true;
  if (!paymentsOn()) return true;
  return u.paid;
}