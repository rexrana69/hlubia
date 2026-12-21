// Firebase client initialization — runs in browser only
import { initializeApp, getApps, FirebaseApp } from "firebase/app";
import { getDatabase, Database, ref, child, onValue, set, push, remove, get, query, serverTimestamp } from "firebase/database";
import { getAuth, Auth, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut, onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import { firebaseConfig } from "./firebase";

let app: FirebaseApp | null = null;
let db: Database | null = null;
let auth: Auth | null = null;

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

// ---- Realtime Database helpers ----
export const r = {
  users: () => ref(getFirebaseDB(), "users"),
  user: (email: string) => ref(getFirebaseDB(), `users/${encodeEmail(email)}`),
  invites: () => ref(getFirebaseDB(), "invites"),
  couple: (code: string) => ref(getFirebaseDB(), `couples/${code}`),
  coupleMsgs: (code: string) => ref(getFirebaseDB(), `couples/${code}/msgs`),
  coupleTodos: (code: string) => ref(getFirebaseDB(), `couples/${code}/todos`),
  coupleDiary: (code: string) => ref(getFirebaseDB(), `couples/${code}/diary`),
  coupleLinks: (code: string) => ref(getFirebaseDB(), `couples/${code}/links`),
  coupleMoods: (code: string) => ref(getFirebaseDB(), `couples/${code}/moods`),
  paymentsOn: () => ref(getFirebaseDB(), "settings/paymentsOn"),
  privateMode: () => ref(getFirebaseDB(), "settings/privateMode"),
  bankInfo: () => ref(getFirebaseDB(), "settings/bankInfo"),
  slots: () => ref(getFirebaseDB(), "settings/slots"),
  bundleClaims: () => ref(getFirebaseDB(), "settings/bundleClaims"),
};

export function encodeEmail(email: string): string {
  return email.toLowerCase().replace(/[.#$/[\]]/g, "_");
}

export function decodeEmail(key: string): string {
  // not perfectly reversible but good enough for our use
  return key.replace(/_/g, ".");
}

// ---- Auth ----
export async function fbSignUp(email: string, password: string) {
  const a = getFirebaseAuth();
  return createUserWithEmailAndPassword(a, email, password);
}
export async function fbSignIn(email: string, password: string) {
  const a = getFirebaseAuth();
  return signInWithEmailAndPassword(a, email, password);
}
export async function fbSignOut() {
  const a = getFirebaseAuth();
  return signOut(a);
}
export function fbOnAuth(cb: (u: FirebaseUser | null) => void) {
  const a = getFirebaseAuth();
  return onAuthStateChanged(a, cb);
}

// ---- Realtime listeners ----
export function onUsers(cb: (users: Record<string, any>) => void) {
  const q = query(r.users());
  return onValue(q, (snap) => cb(snap.val() || {}));
}
export function onCouple(code: string, cb: (data: any) => void) {
  const q = query(r.couple(code));
  return onValue(q, (snap) => cb(snap.val() || {}));
}
export function onInvites(cb: (invites: string[]) => void) {
  const q = query(r.invites());
  return onValue(q, (snap) => cb(Object.values(snap.val() || {})));
}
export function onPaymentsOn(cb: (on: boolean) => void) {
  return onValue(r.paymentsOn(), (snap) => cb(snap.val() === true));
}
export function onPrivateMode(cb: (on: boolean) => void) {
  // default ON (invite-only) until the creator flips it
  return onValue(r.privateMode(), (snap) => cb(snap.val() !== false));
}
export async function setPrivateModeFB(on: boolean) {
  await set(r.privateMode(), on);
}
// Bundle claim: payer covers partner -> partner auto-unlocks on register/login
export async function setBundleClaimFB(partnerEmail: string, by: string) {
  await set(child(r.bundleClaims(), encodeEmail(partnerEmail)), { by: by.toLowerCase(), at: Date.now() });
}
export async function getBundleClaimFB(partnerEmail: string): Promise<{ by: string; at: number } | null> {
  const snap = await get(child(r.bundleClaims(), encodeEmail(partnerEmail)));
  return snap.exists() ? (snap.val() as { by: string; at: number }) : null;
}
export async function clearBundleClaimFB(partnerEmail: string) {
  await remove(child(r.bundleClaims(), encodeEmail(partnerEmail)));
}
export type BankInfo = { text: string; qr: string; wise: string };
export function onBankInfo(cb: (info: BankInfo) => void) {
  return onValue(r.bankInfo(), (snap) => cb(snap.val() || { text: "", qr: "", wise: "" }));
}
export type Slot = { a: string; b: string };
export function onSlots(cb: (slots: Slot[]) => void) {
  return onValue(r.slots(), (snap) => cb(snap.val() || []));
}
export async function setSlotsFB(slots: Slot[]) {
  await set(r.slots(), slots);
}

// ---- Writes ----
export async function saveUserFB(email: string, data: any) {
  await set(r.user(email), { ...data, updatedAt: serverTimestamp() });
}
export async function saveCoupleFB(code: string, data: any) {
  await set(r.couple(code), { ...data, updatedAt: serverTimestamp() });
}
export async function pushMsg(code: string, msg: any) {
  await push(r.coupleMsgs(code), { ...msg, ts: serverTimestamp() });
}
export async function pushTodo(code: string, todo: any) {
  await push(r.coupleTodos(code), { ...todo, ts: serverTimestamp() });
}
export async function pushDiary(code: string, entry: any) {
  await push(r.coupleDiary(code), { ...entry, ts: serverTimestamp() });
}
export async function pushLink(code: string, link: any) {
  await push(r.coupleLinks(code), { ...link, ts: serverTimestamp() });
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

export async function getOnce<T>(path: ReturnType<typeof ref>): Promise<T | null> {
  const snap = await get(path);
  return snap.exists() ? snap.val() : null;
}