"use client";

import React, { useEffect, useState } from "react";
import { Check, Crown, Users, X } from "lucide-react";
import { BUNDLE_PRICE_NPR, CREATOR_EMAIL, LINK_PRICE_NPR } from "@/lib/soren-core";
import { firebaseReady } from "@/lib/firebase";
import {
  SLOT_COUNT,
  addInvite,
  allBundleClaims,
  allEntitlements,
  allPaymentRequests,
  allUsers,
  approvePaymentRequest,
  assignBundleClaimToUser,
  grantVipEntitlement,
  invites,
  paymentsOn,
  privateMode,
  rejectPaymentRequest,
  removeInvite,
  setSlots,
  slots,
  saveSponsoredSpots,
  sponsoredSpots,
  type BundleClaimRecord,
  type PaymentRequestRecord,
  type Slot,
  type SponsoredSpot,
  type User,
} from "@/lib/store";
import { toast } from "@/components/LuxDialogs";

const SLOT_LABELS = [
  "You + your partner",
  "Friend + partner",
  "Slot 3",
  "Slot 4",
  "Slot 5",
  "Slot 6",
  "Slot 7",
  "Slot 8",
  "Slot 9",
];

export default function AdminPanel({ me, onRefresh }: { me: User; onRefresh: () => void }) {
  const isCreator = me.email.toLowerCase() === CREATOR_EMAIL;
  const [list, setList] = useState<string[]>(invites());
  const [pairSlots, setPairSlots] = useState<Slot[]>(slots());
  const [drafts, setDrafts] = useState<Slot[]>(slots());
  const [spots, setSpots] = useState<SponsoredSpot[]>(() => sponsoredSpots());
  const [spotDraft, setSpotDraft] = useState({
    title: "",
    city: "Kathmandu",
    lat: "27.7172",
    lng: "85.3240",
    promoCode: "HLUBIA2",
    note: "",
  });
  const [requests, setRequests] = useState<PaymentRequestRecord[]>(allPaymentRequests());
  const [claims, setClaims] = useState<Record<string, BundleClaimRecord>>(allBundleClaims());
  const [rejectNote, setRejectNote] = useState<Record<string, string>>({});
  const [usersCount, setUsersCount] = useState<number>(Object.keys(allUsers()).length);
  const [paidCount, setPaidCount] = useState<number>(
    Object.values(allEntitlements()).filter((e) => e.paid && e.payType !== "free").length
  );

  useEffect(() => {
    const sync = () => {
      setList([...invites()]);
      setPairSlots(slots());
      setDrafts(slots());
      setRequests(allPaymentRequests());
      setClaims({ ...allBundleClaims() });
      setUsersCount(Object.keys(allUsers()).length);
      setPaidCount(
        Object.values(allEntitlements()).filter((e) => e.paid && e.payType !== "free").length
      );
      setSpots(sponsoredSpots());
    };
    const evts = [
      "soren-invites-updated",
      "soren-payments-updated",
      "soren-slots-updated",
      "soren-users-updated",
      "hlubia-payments-requests-updated",
      "hlubia-spots-updated",
    ];
    evts.forEach((e) => window.addEventListener(e, sync));
    return () => evts.forEach((e) => window.removeEventListener(e, sync));
  }, []);

  if (!isCreator) {
    return (
      <div className="p-6 text-center text-sm text-[#F6EFE6]/70">
        Only <span className="text-[#F3D7A1]">{CREATOR_EMAIL}</span> can open Creator Admin.
      </div>
    );
  }

  const pendingReqs = requests.filter((r) => r.status === "pending");
  const approvedReqs = requests.filter((r) => r.status === "approved");
  const nprTotal = approvedReqs
    .filter((r) => r.currency === "NPR")
    .reduce((sum, r) => sum + (Number(r.amount) || 0), 0);

  const saveSlot = async (i: number) => {
    const d = { a: drafts[i].a.trim().toLowerCase(), b: drafts[i].b.trim().toLowerCase() };
    if (d.a && !d.a.includes("@")) {
      toast("First email looks invalid.", "warn");
      return;
    }
    if (d.b && !d.b.includes("@")) {
      toast("Second email looks invalid.", "warn");
      return;
    }
    const old = pairSlots[i] || { a: "", b: "" };
    for (const x of [old.a, old.b]) {
      if (x && x !== d.a && x !== d.b) await removeInvite(x);
    }
    for (const x of [d.a, d.b]) {
      if (!x) continue;
      await addInvite(x);
      await grantVipEntitlement(x);
    }
    const next = slots();
    next[i] = d;
    await setSlots(next);
    setPairSlots(next);
    setDrafts(next);
    setList([...invites()]);
    toast(`Slot ${i + 1} saved`);
    onRefresh();
  };

  const clearSlot = async (i: number) => {
    const old = pairSlots[i] || { a: "", b: "" };
    for (const x of [old.a, old.b]) if (x) await removeInvite(x);
    const next = slots();
    next[i] = { a: "", b: "" };
    await setSlots(next);
    setPairSlots(next);
    setDrafts(next);
    setList([...invites()]);
    toast(`Slot ${i + 1} cleared`);
    onRefresh();
  };

  const handleApprove = async (req: PaymentRequestRecord) => {
    try {
      await approvePaymentRequest(req);
      toast(`Approved ${req.email} — lifetime unlocked`);
      onRefresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Approve failed", "warn");
    }
  };

  const handleReject = async (reqId: string) => {
    try {
      await rejectPaymentRequest(reqId, rejectNote[reqId] || "");
      toast("Payment request rejected");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Reject failed", "warn");
    }
  };

  const addSpot = async () => {
    const lat = Number(spotDraft.lat);
    const lng = Number(spotDraft.lng);
    const title = spotDraft.title.trim();
    const city = spotDraft.city.trim();
    const promoCode = spotDraft.promoCode.trim().toUpperCase();
    const note = spotDraft.note.trim();
    if (!title || !city || !spotDraft.lat.trim() || !spotDraft.lng.trim() || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      toast("Add a name and city, with latitude from -90 to 90 and longitude from -180 to 180.", "warn");
      return;
    }
    if (title.length > 100 || city.length > 80 || promoCode.length > 32 || note.length > 240 || (promoCode && !/^[A-Z0-9_-]+$/.test(promoCode))) {
      toast("Keep the spot text within its limits and use letters or numbers in the promo code.", "warn");
      return;
    }
    const next: SponsoredSpot[] = [
      ...spots,
      {
        id: `sp_${Date.now()}`,
        title,
        city,
        lat,
        lng,
        promoCode,
        note,
        active: true,
      },
    ];
    try {
      await saveSponsoredSpots(next);
      setSpots(next);
      setSpotDraft({ ...spotDraft, title: "", note: "" });
      toast("Sponsored spot saved");
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not save spot", "warn");
    }
  };

  const filled = pairSlots.filter((s) => s.a || s.b).length;
  const claimEntries = Object.entries(claims);

  return (
    <div className="space-y-5 text-sm text-[#F6EFE6]">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crown className="w-5 h-5 text-[#F3D7A1]" strokeWidth={1.5} />
          <h2 className="font-serif text-2xl text-[#F3D7A1]">Creator Admin</h2>
        </div>
        <div className="text-xs text-[#F6EFE6]/60">
          {privateMode() ? "Invite-only ON" : "Public signup ON"} ·{" "}
          {paymentsOn() ? "Payments ON" : "Payments OFF"} · Firebase{" "}
          {firebaseReady ? "connected" : "local"}
        </div>
      </div>

      {/* Metrics row */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[
          { label: "Registered Users", val: String(usersCount) },
          { label: "Lifetime Paid", val: String(paidCount) },
          { label: "Pending Queue", val: String(pendingReqs.length) },
          { label: "Verified NPR", val: `Rs ${nprTotal.toLocaleString()}` },
        ].map((m) => (
          <div
            key={m.label}
            className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-3.5"
          >
            <div className="text-[11px] text-[#F6EFE6]/55">{m.label}</div>
            <div className="text-xl font-serif text-[#F3D7A1] mt-0.5 tabular-nums">{m.val}</div>
          </div>
        ))}
      </div>

      {/* Pending Payment Verification Queue */}
      <section className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-3">
        <h3 className="text-sm font-semibold text-[#F3D7A1]">
          Pending Lifetime Payments ({pendingReqs.length})
        </h3>
        {pendingReqs.length === 0 ? (
          <p className="text-xs text-[#F6EFE6]/55">No pending Global IME QR or international references.</p>
        ) : (
          <div className="space-y-2.5">
            {pendingReqs.map((req) => (
              <div
                key={req.id}
                className="rounded-xl bg-[#171233] border border-white/[0.08] p-3.5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#F6EFE6]">{req.userName || req.email}</span>
                    <span className="text-[#F6EFE6]/55"> · {req.email}</span>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-[#3A2148] text-[#F3D7A1] text-[10px] font-medium">
                    {req.currency} {req.amount} · {req.plan === "together" ? "Pair Bundle" : "Single"}
                  </span>
                </div>
                <div className="text-[11px] text-[#F6EFE6]/70">
                  Ref: <span className="font-mono text-[#E7A0B6]">{req.refId}</span> · Sender: {req.payerName || "—"}
                  {req.partnerEmail ? ` · Partner: ${req.partnerEmail}` : ""}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleApprove(req)}
                    className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve lifetime
                  </button>
                  <input
                    value={rejectNote[req.id] || ""}
                    onChange={(e) => setRejectNote((p) => ({ ...p, [req.id]: e.target.value }))}
                    placeholder="Optional reject reason"
                    className="glass-input px-2.5 py-1.5 text-xs flex-1 min-w-[140px]"
                  />
                  <button
                    type="button"
                    onClick={() => void handleReject(req.id)}
                    className="px-3 py-1.5 rounded-lg bg-[#C4786A]/20 hover:bg-[#C4786A]/35 border border-[#C4786A]/45 text-[#F6EFE6] text-xs font-medium flex items-center gap-1 cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Unclaimed Pair Bundles */}
      {claimEntries.length > 0 && (
        <section className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-2">
          <h3 className="text-sm font-semibold text-[#F3D7A1]">
            Unclaimed Pair Bundles ({claimEntries.length})
          </h3>
          {claimEntries.map(([key, c]) => {
            const partnerGuess = key.replace(/_/g, ".");
            return (
              <div key={key} className="flex flex-wrap items-center justify-between gap-2 text-xs py-1.5 border-b border-white/[0.06] last:border-b-0">
                <span className="text-[#F6EFE6]/75">
                  Key: <span className="font-mono">{key}</span> · gifted by {c.by}
                </span>
                <button
                  type="button"
                  onClick={async () => {
                    const matched = Object.values(allUsers()).find(
                      (u) => u.email.replace(/[.#$/[\]]/g, "_") === key
                    );
                    if (!matched) {
                      toast("Partner has not registered yet.", "warn");
                      return;
                    }
                    const ok = await assignBundleClaimToUser(matched.email, c.by, c.reqId);
                    toast(ok ? `Unlocked partner ${matched.email}` : "Could not assign claim", ok ? "ok" : "warn");
                  }}
                  className="px-3 py-1 rounded-lg bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold cursor-pointer"
                >
                  Assign ({partnerGuess})
                </button>
              </div>
            );
          })}
        </section>
      )}

      {/* 9 VIP Free Couple Slots */}
      <section className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-[#F3D7A1] flex items-center gap-1.5">
            <Users className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.5} />
            VIP Free Slots ({filled}/{SLOT_COUNT})
          </h3>
          <span className="text-[11px] text-[#F6EFE6]/55">
            Public pricing: NPR {LINK_PRICE_NPR} / {BUNDLE_PRICE_NPR}
          </span>
        </div>
        <div className="space-y-2">
          {Array.from({ length: SLOT_COUNT }, (_, i) => {
            const active = Boolean(pairSlots[i]?.a || pairSlots[i]?.b);
            return (
              <div
                key={i}
                className={`rounded-xl p-2.5 border ${
                  active
                    ? "bg-[#3A2148]/35 border-emerald-400/25"
                    : "bg-[#171233]/75 border-white/[0.07]"
                }`}
              >
                <div className="font-medium text-[11px] text-[#F3D7A1]/85 mb-1.5">
                  Slot {i + 1} · {SLOT_LABELS[i]}
                </div>
                <div className="flex flex-col sm:flex-row gap-1.5">
                  <input
                    value={drafts[i]?.a || ""}
                    onChange={(e) =>
                      setDrafts((d) => d.map((s, j) => (j === i ? { ...s, a: e.target.value } : s)))
                    }
                    placeholder="person 1 email"
                    className="glass-input flex-1 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={drafts[i]?.b || ""}
                    onChange={(e) =>
                      setDrafts((d) => d.map((s, j) => (j === i ? { ...s, b: e.target.value } : s)))
                    }
                    placeholder="person 2 email"
                    className="glass-input flex-1 px-2.5 py-1.5 text-xs"
                  />
                  <div className="flex gap-1">
                    <button
                      type="button"
                      onClick={() => void saveSlot(i)}
                      className="bg-[#E7A0B6] text-[#0A0714] rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer"
                    >
                      Save
                    </button>
                    {active && (
                      <button
                        type="button"
                        onClick={() => void clearSlot(i)}
                        className="bg-[#C4786A]/25 border border-[#C4786A]/45 text-[#F6EFE6] rounded-lg px-3 py-1.5 text-xs font-medium cursor-pointer"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
        <div className="text-[11px] text-[#F6EFE6]/55 break-words pt-1">
          Free VIP emails ({list.length}): {list.join(", ")}
        </div>
      </section>

      <section className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-3">
        <h3 className="text-sm font-semibold text-[#F3D7A1]">Sponsored Date Spots</h3>
        <p className="text-[11px] text-[#F6EFE6]/55">
          Shown on the map only when the city or the current view matches. Labeled Sponsored. No background location.
        </p>
        <div className="grid sm:grid-cols-2 gap-2">
          <input value={spotDraft.title} onChange={(e) => setSpotDraft({ ...spotDraft, title: e.target.value })} placeholder="Cafe name" className="glass-input px-3 py-2 text-xs" />
          <input value={spotDraft.city} onChange={(e) => setSpotDraft({ ...spotDraft, city: e.target.value })} placeholder="City" className="glass-input px-3 py-2 text-xs" />
          <input value={spotDraft.lat} onChange={(e) => setSpotDraft({ ...spotDraft, lat: e.target.value })} placeholder="Latitude" className="glass-input px-3 py-2 text-xs" />
          <input value={spotDraft.lng} onChange={(e) => setSpotDraft({ ...spotDraft, lng: e.target.value })} placeholder="Longitude" className="glass-input px-3 py-2 text-xs" />
          <input value={spotDraft.promoCode} onChange={(e) => setSpotDraft({ ...spotDraft, promoCode: e.target.value })} placeholder="Promo code (HLUBIA2)" className="glass-input px-3 py-2 text-xs" />
          <input value={spotDraft.note} onChange={(e) => setSpotDraft({ ...spotDraft, note: e.target.value })} placeholder="Note" className="glass-input px-3 py-2 text-xs" />
        </div>
        <button type="button" onClick={() => void addSpot()} className="px-3 py-1.5 rounded-lg bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold cursor-pointer">
          Add sponsored spot
        </button>
        <div className="space-y-1.5">
          {spots.length === 0 && <p className="text-xs text-[#F6EFE6]/45">No sponsored spots yet.</p>}
          {spots.map((spot) => (
            <div key={spot.id} className="flex items-center justify-between gap-2 text-xs rounded-lg bg-[#171233] border border-white/[0.06] px-3 py-2">
              <span>
                <span className="text-[10px] uppercase tracking-wide text-[#E7A0B6]">Sponsored</span>{" "}
                {spot.title} · {spot.city} · <span className="font-mono text-[#F3D7A1]">{spot.promoCode}</span>
              </span>
              <button
                type="button"
                className="text-[#F6EFE6]/60 hover:text-[#F6EFE6] cursor-pointer"
                onClick={() => {
                  const next = spots.map((s) => (s.id === spot.id ? { ...s, active: !s.active } : s));
                  setSpots(next);
                  void saveSponsoredSpots(next);
                }}
              >
                {spot.active ? "Hide" : "Show"}
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
