// Firebase client initialization — runs in browser only
import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import {
  getDatabase,
  Database,
  ref,
  child,
  onValue,
  set,
  remove,
  get,
  query,
  serverTimestamp,
  update,
  DatabaseReference,
} from "firebase/database";
import {
  getAuth,
  Auth,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  deleteUser,
  User as FirebaseUser,
} from "firebase/auth";
import { firebaseConfig } from "./firebase";

let app: FirebaseApp | null = null;
let db: Database | null = null;
let auth: Auth | null = null;

export type BankInfo = { text: string; qr: string; wise: string };
export type Slot = { a: string; b: string };

export type EntitlementRecord = {
  paid: boolean;
  payType?: "free" | "separate" | "together";
  paidAt?: number;
  reqId?: string;
  giftedBy?: string;
  updatedAt: number;
};

export type InviteCodeRecord = {
  code: string;
  ownerUid: string;
  ownerEmail: string;
  ownerName?: string;
  partnerUid?: string | null;
  partnerEmail?: string | null;
  createdAt: number;
};

export type PaymentRequestRecord = {
  id: string;
  uid: string;
  email: string;
  userName?: string;
  plan: "separate" | "together";
  currency: string;
  amount: number;
  method: "global_ime_qr" | "international_link";
  refId: string;
  payerName?: string;
  partnerEmail?: string;
  status: "pending" | "approved" | "rejected";
  reviewNote?: string;
  createdAt: number;
  reviewedAt?: number;
};

export type BundleClaimRecord = {
  by: string;
  at: number;
  reqId?: string;
};

export type SponsoredSpot = {
  id: string;
  title: string;
  city: string;
  lat: number;
  lng: number;
  promoCode: string;
  note?: string;
  active: boolean;
};

export function getFirebaseApp(): FirebaseApp {
  if (typeof window === "undefined") throw new Error("Firebase only runs in browser");
  if (!app) {
    app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
  }
  return app;
}

export function getFirebaseDB(): Database {
  if (!db) db = getDatabase(getFirebaseApp());
  return db;
}

export function getFirebaseAuth(): Auth {
  if (!auth) auth = getAuth(getFirebaseApp());
  return auth;
}

export function getCurrentUid(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return getFirebaseAuth().currentUser?.uid ?? null;
  } catch {
    return null;
  }
}

// ---- Realtime Database paths (private trees keyed by auth.uid) ----
export const r = {
  users: () => ref(getFirebaseDB(), "users"),
  userByUid: (uid: string) => ref(getFirebaseDB(), `users/${uid}`),
  entitlements: () => ref(getFirebaseDB(), "entitlements"),
  entitlement: (uid: string) => ref(getFirebaseDB(), `entitlements/${uid}`),
  inviteCode: (code: string) => ref(getFirebaseDB(), `inviteCodes/${code}`),
  paymentRequests: () => ref(getFirebaseDB(), "paymentRequests"),
  paymentRequest: (reqId: string) => ref(getFirebaseDB(), `paymentRequests/${reqId}`),
  invites: () => ref(getFirebaseDB(), "invites"),
  couple: (code: string) => ref(getFirebaseDB(), `couples/${code}`),
  coupleMember: (code: string, uid: string) => ref(getFirebaseDB(), `roomMembers/${code}/${uid}`),
  coupleMoods: (code: string) => ref(getFirebaseDB(), `couples/${code}/moods`),
  paymentsOn: () => ref(getFirebaseDB(), "settings/paymentsOn"),
  privateMode: () => ref(getFirebaseDB(), "settings/privateMode"),
  bankInfo: () => ref(getFirebaseDB(), "settings/bankInfo"),
  slots: () => ref(getFirebaseDB(), "settings/slots"),
  bundleClaims: () => ref(getFirebaseDB(), "settings/bundleClaims"),
  sponsoredSpots: () => ref(getFirebaseDB(), "settings/sponsoredSpots"),
};

export function encodeEmail(email: string): string {
  return email.toLowerCase().replace(/[.#$/[\]]/g, "_");
}

// ---- Auth ----
export async function fbSignUp(email: string, password: string) {
  return createUserWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function fbDeleteUser(user: FirebaseUser) {
  await deleteUser(user);
}

export async function fbSignIn(email: string, password: string) {
  return signInWithEmailAndPassword(getFirebaseAuth(), email, password);
}

export async function fbSignOut() {
  return signOut(getFirebaseAuth());
}

export function fbOnAuth(cb: (u: FirebaseUser | null) => void) {
  return onAuthStateChanged(getFirebaseAuth(), cb);
}

// ---- Realtime listeners (scoped — no global /users enumeration for non-creators) ----
export function onUsers(cb: (users: Record<string, Record<string, unknown>>) => void) {
  return onValue(query(r.users()), (snap) => cb((snap.val() as Record<string, Record<string, unknown>>) || {}));
}

export function onUserByUid(uid: string, cb: (user: Record<string, unknown> | null) => void) {
  return onValue(r.userByUid(uid), (snap) => cb(snap.exists() ? (snap.val() as Record<string, unknown>) : null));
}

export function onEntitlement(uid: string, cb: (ent: EntitlementRecord | null) => void) {
  return onValue(r.entitlement(uid), (snap) => cb(snap.exists() ? (snap.val() as EntitlementRecord) : null));
}

export function onEntitlements(cb: (ents: Record<string, EntitlementRecord>) => void) {
  return onValue(query(r.entitlements()), (snap) => cb((snap.val() as Record<string, EntitlementRecord>) || {}));
}

export function onPaymentRequests(cb: (reqs: Record<string, PaymentRequestRecord>) => void) {
  return onValue(query(r.paymentRequests()), (snap) => cb((snap.val() as Record<string, PaymentRequestRecord>) || {}));
}

export function onPaymentRequest(reqId: string, cb: (req: PaymentRequestRecord | null) => void) {
  return onValue(r.paymentRequest(reqId), (snap) => cb(snap.exists() ? (snap.val() as PaymentRequestRecord) : null));
}

export function onBundleClaims(cb: (claims: Record<string, BundleClaimRecord>) => void) {
  return onValue(query(r.bundleClaims()), (snap) => cb((snap.val() as Record<string, BundleClaimRecord>) || {}));
}

export function onCouple(code: string, cb: (data: Record<string, unknown>) => void) {
  return onValue(query(r.couple(code)), (snap) => cb((snap.val() as Record<string, unknown>) || {}));
}

export function onInvites(cb: (invites: string[]) => void) {
  return onValue(query(r.invites()), (snap) => {
    const raw = snap.val() as Record<string, string> | null;
    cb(raw ? Object.values(raw) : []);
  });
}

export function onPaymentsOn(cb: (on: boolean) => void) {
  return onValue(r.paymentsOn(), (snap) => cb(snap.val() === true));
}

export function onPrivateMode(cb: (on: boolean) => void) {
  return onValue(r.privateMode(), (snap) => cb(snap.val() !== false));
}

export function onBankInfo(cb: (info: BankInfo) => void) {
  return onValue(r.bankInfo(), (snap) => cb((snap.val() as BankInfo) || { text: "", qr: "", wise: "" }));
}

export function onSlots(cb: (slots: Slot[]) => void) {
  return onValue(r.slots(), (snap) => {
    const val = snap.val();
    cb(Array.isArray(val) ? (val as Slot[]) : []);
  });
}

// ---- Writes ----
const USER_BILLING_KEYS = ["pass", "paid", "payType", "paidAt"] as const;

function profilePatch(data: Record<string, unknown>): Record<string, unknown> {
  const clean: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(data)) {
    if ((USER_BILLING_KEYS as readonly string[]).includes(k) || v === undefined) continue;
    clean[k] = v;
  }
  return clean;
}

/** update(), never set(): omitted keys must not delete paid / payType / paidAt. */
export async function saveUserByUidFB(uid: string, data: Record<string, unknown>) {
  await update(r.userByUid(uid), { ...profilePatch(data), updatedAt: serverTimestamp() });
}

/** Stamp auth.uid and remove the legacy plaintext password from a pre-UID profile. */
export async function linkLegacyUidFB(legacyKey: string, uid: string) {
  await update(r.userByUid(legacyKey), { uid, pass: null });
}

export function onSponsoredSpots(cb: (spots: SponsoredSpot[]) => void) {
  return onValue(r.sponsoredSpots(), (snap) => {
    const val = snap.val() as Record<string, SponsoredSpot> | SponsoredSpot[] | null;
    if (Array.isArray(val)) {
      cb(val.filter((s) => s && typeof s === "object" && s.id));
      return;
    }
    cb(val ? Object.values(val).filter((s) => s && s.id) : []);
  });
}

export async function setSponsoredSpotsFB(spots: SponsoredSpot[]) {
  const map: Record<string, SponsoredSpot> = {};
  for (const spot of spots) {
    if (!spot.id) continue;
    map[spot.id] = spot;
  }
  await set(r.sponsoredSpots(), map);
}

export async function setEntitlementFB(uid: string, ent: Omit<EntitlementRecord, "updatedAt">) {
  await set(r.entitlement(uid), { ...ent, updatedAt: Date.now() });
}

export async function setInviteCodeFB(record: InviteCodeRecord) {
  await set(r.inviteCode(record.code), record);
}

export async function getInviteCodeFB(code: string): Promise<InviteCodeRecord | null> {
  const snap = await get(r.inviteCode(code.trim().toUpperCase()));
  return snap.exists() ? (snap.val() as InviteCodeRecord) : null;
}

export async function submitPaymentRequestFB(req: PaymentRequestRecord) {
  await set(r.paymentRequest(req.id), req);
}

export async function updatePaymentRequestFB(reqId: string, patch: Partial<PaymentRequestRecord>) {
  const existing = await getOnce<PaymentRequestRecord>(r.paymentRequest(reqId));
  if (!existing) throw new Error("Payment request not found");
  await set(r.paymentRequest(reqId), { ...existing, ...patch });
}

export async function saveCoupleFB(code: string, data: Record<string, unknown>) {
  const payload = { ...data };
  delete payload.members;
  await set(r.couple(code), { ...payload, updatedAt: serverTimestamp() });
}

export async function setCoupleMemberFB(code: string, uid: string) {
  await set(r.coupleMember(code, uid), true);
}

export async function setPrivateModeFB(on: boolean) {
  await set(r.privateMode(), on);
}

export async function setBundleClaimFB(partnerEmail: string, by: string, reqId?: string) {
  await set(child(r.bundleClaims(), encodeEmail(partnerEmail)), {
    by: by.toLowerCase(),
    at: Date.now(),
    ...(reqId ? { reqId } : {}),
  });
}

export async function clearBundleClaimFB(partnerEmail: string) {
  await remove(child(r.bundleClaims(), encodeEmail(partnerEmail)));
}

export async function setSlotsFB(slots: Slot[]) {
  await set(r.slots(), slots);
}

export async function setMood(code: string, email: string, mood: string) {
  await set(child(r.coupleMoods(code), encodeEmail(email)), mood);
}

export async function addInviteFB(email: string) {
  const key = encodeEmail(email);
  await set(child(r.invites(), key), email.toLowerCase());
}

export async function removeInviteFB(email: string) {
  const key = encodeEmail(email);
  if (email.toLowerCase() === "rexrana69@gmail.com") return;
  await remove(child(r.invites(), key));
}

export async function setPaymentsOnFB(on: boolean) {
  await set(r.paymentsOn(), on);
}

export async function setBankInfoFB(text: string, qr: string, wise: string) {
  await set(r.bankInfo(), { text, qr, wise });
}

export async function getOnce<T>(path: DatabaseReference): Promise<T | null> {
  const snap = await get(path);
  return snap.exists() ? (snap.val() as T) : null;
}
