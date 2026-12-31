"use client";

import React, { useEffect, useState } from "react";
import { CheckCircle2, Clock, ExternalLink, Lock, ShieldCheck, XCircle } from "lucide-react";
import {
  BUNDLE_PRICE_NPR,
  CREATOR_EMAIL,
  CURRENCY_RATES,
  LINK_PRICE_NPR,
} from "@/lib/soren-core";
import {
  bankInfo,
  getMyEntitlement,
  hasLifetimeAccess,
  getMyLastPaymentRequest,
  isCreatorEmail,
  paymentsOn,
  privateMode,
  saveUser,
  setBankInfo,
  setPaymentsOn,
  setPrivateMode,
  submitPaymentRequest,
  type PaymentRequestRecord,
  type User,
} from "@/lib/store";
import { encodeEmail } from "@/lib/firebase-client";
import { emptyTracker } from "@/lib/calendar";
import { toast } from "@/components/LuxDialogs";

export function formatCurVal(cur: string, val: number): string {
  const r = CURRENCY_RATES[cur] || CURRENCY_RATES.NPR;
  const dec = r.decimals ?? 0;
  return `${r.symbol} ${dec > 0 ? val.toFixed(dec) : Math.round(val).toLocaleString()}`;
}

export function BankBox({ compact }: { compact?: boolean }) {
  const b = bankInfo();
  const [imgErr, setImgErr] = useState(false);

  return (
    <div className={`text-xs rounded-2xl bg-[#0A0714]/55 border border-white/[0.08] p-4 ${compact ? "" : "mt-3"} text-left`}>
      <div className="font-semibold text-[#F3D7A1] flex items-center gap-1.5">
        <ShieldCheck className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
        <span>Global IME Bank QR · Nepal Instant Pay</span>
      </div>
      <div className="flex flex-col sm:flex-row gap-4 mt-3 items-center sm:items-start">
        {!imgErr ? (
          <div className="bg-white rounded-xl p-2 shrink-0 border border-white/20">
            <img
              src={b.qr || "/qr.jpg"}
              alt="Global IME Bank QR code for Hlubia lifetime payment"
              className="w-40 h-40 object-contain"
              onError={() => setImgErr(true)}
            />
          </div>
        ) : (
          <div className="w-40 h-40 rounded-xl bg-white/[0.04] border border-white/[0.1] flex items-center justify-center text-center text-[11px] text-[#F6EFE6]/55 p-3 shrink-0">
            QR preview unavailable. Refresh or email {CREATOR_EMAIL}.
          </div>
        )}
        <div className="flex-1 space-y-2 text-[#F6EFE6]/80">
          <div className="whitespace-pre-wrap text-xs leading-relaxed">
            {b.text ||
              `Scan with Global IME Bank, eSewa, Khalti, or ConnectIPS. Send NPR ${LINK_PRICE_NPR} (Single lifetime) or NPR ${BUNDLE_PRICE_NPR} (Pair bundle lifetime — save NPR ${LINK_PRICE_NPR * 2 - BUNDLE_PRICE_NPR}). Then submit your transaction reference below for verification.`}
          </div>
          <div className="text-[11px] text-[#F6EFE6]/60 pt-1 border-t border-white/[0.06]">
            <span className="text-[#F3D7A1] font-medium">Paying from outside Nepal?</span>{" "}
            {b.wise && /^https?:\/\//i.test(b.wise.trim()) ? (
              <a
                href={b.wise.trim()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-[#E7A0B6] underline hover:text-[#F3D7A1]"
              >
                Open international one-time checkout <ExternalLink className="w-3 h-3" />
              </a>
            ) : (
              <span>
                {b.wise || `Message ${CREATOR_EMAIL} for the Wise / international checkout link, then enter your receipt reference below.`}
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({ req }: { req: PaymentRequestRecord }) {
  if (req.status === "approved") {
    return (
      <div className="rounded-xl bg-emerald-500/12 border border-emerald-400/35 p-3 text-left text-xs text-emerald-100 flex items-start gap-2.5">
        <CheckCircle2 className="w-4 h-4 text-emerald-300 shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold">Lifetime Access Approved</div>
          <div className="text-[11px] opacity-80 mt-0.5">
            Ref <span className="font-mono">{req.refId}</span> · {req.currency} {req.amount} ({req.plan === "together" ? "Pair Bundle" : "Single"}).
          </div>
        </div>
      </div>
    );
  }
  if (req.status === "rejected") {
    return (
      <div className="rounded-xl bg-[#C4786A]/18 border border-[#C4786A]/50 p-3 text-left text-xs text-[#F6EFE6] flex items-start gap-2.5">
        <XCircle className="w-4 h-4 text-[#C4786A] shrink-0 mt-0.5" />
        <div>
          <div className="font-semibold text-[#F3D7A1]">Verification Needs Attention</div>
          <div className="text-[11px] opacity-85 mt-0.5">{req.reviewNote || "Reference ID could not be verified. Please double-check and resubmit."}</div>
        </div>
      </div>
    );
  }
  return (
    <div className="rounded-xl bg-[#3A2148]/70 border border-[#F3D7A1]/30 p-3 text-left text-xs text-[#F6EFE6] flex items-start gap-2.5">
      <Clock className="w-4 h-4 text-[#F3D7A1] shrink-0 mt-0.5" />
      <div>
        <div className="font-semibold text-[#F3D7A1]">Pending Creator Verification</div>
        <div className="text-[11px] text-[#F6EFE6]/75 mt-0.5">
          Ref <span className="font-mono">{req.refId}</span> · {req.currency} {req.amount} ({req.plan === "together" ? "Pair Bundle" : "Single"}). Your account unlocks automatically the moment it is verified.
        </div>
      </div>
    </div>
  );
}

export function PayOptions({ me }: { me: User }) {
  const [cur, setCur] = useState("NPR");
  const [plan, setPlan] = useState<"separate" | "together">("together");
  const [refId, setRefId] = useState("");
  const [payerName, setPayerName] = useState(me.name || "");
  const [partner, setPartner] = useState(me.partnerEmail || "");
  const [submitting, setSubmitting] = useState(false);
  const [lastReq, setLastReq] = useState<PaymentRequestRecord | null>(() => getMyLastPaymentRequest());

  useEffect(() => {
    const sync = () => setLastReq(getMyLastPaymentRequest());
    window.addEventListener("hlubia-payments-requests-updated", sync);
    return () => window.removeEventListener("hlubia-payments-requests-updated", sync);
  }, []);

  const rate = CURRENCY_RATES[cur] || CURRENCY_RATES.NPR;
  const singleStr = formatCurVal(cur, rate.single);
  const bundleStr = formatCurVal(cur, rate.bundle);
  const savingsStr = formatCurVal(cur, Math.max(0, Number((rate.single * 2 - rate.bundle).toFixed(2))));
  const selectedAmount = plan === "together" ? rate.bundle : rate.single;
  const isNepal = cur === "NPR";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refId.trim() || refId.trim().length < 4) {
      toast("Enter the transaction / receipt reference ID (4+ characters).", "warn");
      return;
    }
    if (!payerName.trim()) {
      toast("Enter the sender / account holder name used for payment.", "warn");
      return;
    }
    if (plan === "together" && partner.trim() && !partner.includes("@")) {
      toast("Partner email looks invalid.", "warn");
      return;
    }
    setSubmitting(true);
    try {
      const req = await submitPaymentRequest({
        user: me,
        plan,
        currency: cur,
        amount: selectedAmount,
        method: isNepal ? "global_ime_qr" : "international_link",
        refId,
        payerName,
        partnerEmail: plan === "together" ? partner : undefined,
      });
      setLastReq(req);
      setRefId("");
      toast("Submitted for verification — unlocks once confirmed.");
    } catch (err) {
      toast(err instanceof Error ? err.message : "Could not submit request. Check your connection.", "warn");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4 mt-3">
      {lastReq && <StatusPill req={lastReq} />}

      <div className="flex gap-2 justify-center items-center text-sm">
        <label htmlFor="hlubia-cur-select" className="text-xs text-[#F6EFE6]/65">Currency</label>
        <select
          id="hlubia-cur-select"
          value={cur}
          onChange={(e) => setCur(e.target.value)}
          className="glass-input px-3 py-1.5 text-xs"
        >
          {Object.keys(CURRENCY_RATES).map((k) => (
            <option key={k} value={k} className="bg-[#171233]">
              {k} — {CURRENCY_RATES[k].label}
            </option>
          ))}
        </select>
        <span className="text-[11px] text-[#F6EFE6]/60">One-time · Lifetime</span>
      </div>

      <div className="grid sm:grid-cols-2 gap-3 text-left">
        <button
          type="button"
          onClick={() => setPlan("together")}
          className={`rounded-2xl p-4 border text-left transition cursor-pointer ${
            plan === "together"
              ? "bg-[#3A2148]/85 border-[#E7A0B6]/70"
              : "bg-[#0A0714]/45 border-white/[0.08] hover:border-white/[0.2]"
          }`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-sm text-[#F6EFE6]">Pair Bundle</span>
            <span className="text-[10px] px-2 py-0.5 rounded-full bg-[#E7A0B6]/18 text-[#E7A0B6] border border-[#E7A0B6]/35 font-medium">
              Root 6 · Save {savingsStr}
            </span>
          </div>
          <div className="text-2xl font-serif mt-1 text-[#E7A0B6] tabular-nums">
            {bundleStr} <span className="font-sans text-[11px] text-[#F6EFE6]/60">once, for both</span>
          </div>
          <p className="text-[11px] text-[#F6EFE6]/65 mt-1">
            One lifetime payment covers both people. {rate.bundleRoot}.
          </p>
        </button>

        <button
          type="button"
          onClick={() => setPlan("separate")}
          className={`rounded-2xl p-4 border text-left transition cursor-pointer ${
            plan === "separate"
              ? "bg-[#3A2148]/70 border-[#F3D7A1]/55"
              : "bg-[#0A0714]/45 border-white/[0.08] hover:border-white/[0.2]"
          }`}
        >
          <div className="font-semibold text-sm text-[#F6EFE6]">Single Lifetime</div>
          <div className="text-2xl font-serif mt-1 text-[#F3D7A1] tabular-nums">
            {singleStr} <span className="font-sans text-[11px] text-[#F6EFE6]/60">once</span>
          </div>
          <p className="text-[11px] text-[#F6EFE6]/65 mt-1">
            Unlocks your account forever. Relink anytime without paying again.
          </p>
        </button>
      </div>

      <form onSubmit={(e) => void handleSubmit(e)} className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-3 text-left">
        <div className="text-xs font-medium text-[#F3D7A1]">
          Submit payment reference · {formatCurVal(cur, selectedAmount)} ({plan === "together" ? "Pair Bundle" : "Single"})
        </div>
        <div className="grid sm:grid-cols-2 gap-2.5">
          <input
            value={refId}
            onChange={(e) => setRefId(e.target.value)}
            placeholder="Transaction / Reference ID"
            className="glass-input px-3 py-2 text-xs"
            required
          />
          <input
            value={payerName}
            onChange={(e) => setPayerName(e.target.value)}
            placeholder="Sender / account holder name"
            className="glass-input px-3 py-2 text-xs"
            required
          />
        </div>
        {plan === "together" && (
          <input
            value={partner}
            onChange={(e) => setPartner(e.target.value)}
            placeholder="Partner email to unlock too (optional now)"
            type="email"
            className="glass-input w-full px-3 py-2 text-xs"
          />
        )}
        <button
          type="submit"
          disabled={submitting || lastReq?.status === "pending"}
          className="w-full py-2.5 rounded-xl bg-[#E7A0B6] hover:brightness-105 disabled:opacity-55 text-[#0A0714] text-xs font-semibold transition cursor-pointer"
        >
          {lastReq?.status === "pending"
            ? "Verification in progress"
            : submitting
              ? "Submitting..."
              : `Submit ${formatCurVal(cur, selectedAmount)} reference for verification`}
        </button>
        <p className="text-[10px] text-[#F6EFE6]/50 leading-relaxed">
          Manual verification prevents fake unlocks and protects real paying couples. Lifetime ownership stays yours even if you unlink and relink later.
        </p>
      </form>
    </div>
  );
}

export function Paywall({ me }: { me: User; onRefresh?: () => void }) {
  return (
    <div className="rounded-2xl bg-[#171233]/92 border border-white/[0.08] p-5 sm:p-6 text-center max-w-xl mx-auto space-y-3">
      <div className="w-10 h-10 rounded-xl bg-[#3A2148] border border-[#F3D7A1]/25 flex items-center justify-center mx-auto">
        <Lock className="w-5 h-5 text-[#F3D7A1]" strokeWidth={1.5} />
      </div>
      <h2 className="font-serif text-2xl text-[#F3D7A1]">One payment. Both of you. For life.</h2>
      <p className="text-xs text-[#F6EFE6]/65 max-w-md mx-auto">
        Pair Bundle is the room. Chat, the 13-month calendar, and your first 3 check-ins stay free. Everything else unlocks once, with no subscription.
      </p>
      <BankBox compact />
      <PayOptions me={me} />
    </div>
  );
}

export function PayProfile({
  me,
  setMe,
  onOpenDeletion,
}: {
  me: User;
  setMe: (u: User) => void;
  onRefresh?: () => void;
  onOpenDeletion?: () => void;
}) {
  const [bt, setBt] = useState(bankInfo().text);
  const [qr, setQr] = useState(bankInfo().qr);
  const [wise, setWise] = useState(bankInfo().wise);
  const [on, setOn] = useState(paymentsOn());
  const [priv, setPriv] = useState(privateMode());
  const isCreator = isCreatorEmail(me.email);
  const hasLifetime = hasLifetimeAccess(me);
  const payType = getMyEntitlement()?.payType;

  return (
    <div className="text-sm space-y-4">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Profile &amp; Lifetime Plan</h2>

      <div className="rounded-2xl bg-[#0A0714]/45 border border-white/[0.08] p-4 space-y-2.5 text-[#F6EFE6]">
        <div className="text-sm font-medium">{me.name} <span className="text-[#F6EFE6]/55">· {me.email}</span></div>
        <div className="text-xs text-[#F6EFE6]/70">
          Age {me.age} · Region {me.region} · Language {me.language}
        </div>
        <div className="text-xs text-[#F6EFE6]/80">
          Room code: <span className="font-mono text-[#F3D7A1]">{me.coupleCode}</span> · Links used: {me.linkCount}
        </div>
        <div className="pt-2 flex items-center gap-2 flex-wrap">
          <span className="text-xs text-[#F6EFE6]/70">I am a</span>
          {(["male", "female"] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => {
                const u: User = {
                  ...me,
                  gender: g,
                  trackers:
                    g === "male"
                      ? {
                          ...(me.trackers ?? {}),
                          [encodeEmail(me.email)]: me.trackers?.[encodeEmail(me.email)] ?? emptyTracker(),
                        }
                      : {},
                };
                setMe(u);
                void saveUser(u);
                toast("Profile updated");
              }}
              className={`text-xs px-3 py-1.5 rounded-lg font-medium border transition cursor-pointer ${
                me.gender === g
                  ? "bg-[#3A2148] border-[#E7A0B6]/50 text-[#F3D7A1]"
                  : "bg-white/[0.04] border-white/[0.08] text-[#F6EFE6]/70"
              }`}
            >
              {g === "male" ? "Man / Boy" : "Woman / Girl"}
            </button>
          ))}
        </div>
      </div>

      <div className="rounded-2xl bg-[#0A0714]/45 border border-white/[0.08] p-4 space-y-2 text-[#F6EFE6]">
        <div className="text-xs font-medium flex items-center gap-2">
          <span>Status:</span>
          {hasLifetime ? (
            <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-200 text-[11px]">
              Lifetime active {payType === "together" ? "(Pair Bundle)" : payType === "separate" ? "(Single)" : "(Creator / VIP)"}
            </span>
          ) : paymentsOn() ? (
            <span className="px-2.5 py-0.5 rounded-full bg-[#3A2148] border border-[#F3D7A1]/30 text-[#F3D7A1] text-[11px]">
              Awaiting lifetime payment verification
            </span>
          ) : (
            <span className="px-2.5 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] text-[#F6EFE6]/75 text-[11px]">
              Free during early access
            </span>
          )}
        </div>
        <BankBox />
        {!hasLifetime && paymentsOn() && <PayOptions me={me} />}
      </div>

      <div className="rounded-2xl bg-[#C4786A]/12 border border-[#C4786A]/35 p-4 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-[#F6EFE6]">
        <div>
          <div className="font-semibold text-[#F3D7A1]">Privacy &amp; Data Erasure</div>
          <div className="text-[11px] text-[#F6EFE6]/70 mt-0.5">
            Permanently remove your shared couple history, records, and local cache anytime.
          </div>
        </div>
        {onOpenDeletion && (
          <button
            type="button"
            onClick={onOpenDeletion}
            className="px-3.5 py-2 rounded-xl bg-[#C4786A] hover:brightness-105 text-[#0A0714] font-semibold transition text-xs shrink-0 cursor-pointer"
          >
            Request Data Deletion
          </button>
        )}
      </div>

      {isCreator && (
        <div className="rounded-2xl bg-[#3A2148]/45 border border-[#F3D7A1]/25 p-4 space-y-2.5 text-[#F6EFE6]">
          <div className="font-semibold text-xs text-[#F3D7A1]">Creator Payment Settings</div>
          <p className="text-[11px] text-[#F6EFE6]/65">
            Default QR points to <span className="font-mono">/qr.jpg</span> (Global IME Bank). Paste a Wise / Lemon Squeezy / Paddle one-time checkout URL below for overseas buyers.
          </p>
          <textarea
            value={bt}
            onChange={(e) => setBt(e.target.value)}
            rows={2}
            placeholder={`Global IME Bank / eSewa / Khalti — NPR ${LINK_PRICE_NPR} Single or NPR ${BUNDLE_PRICE_NPR} Pair Bundle lifetime.`}
            className="glass-input w-full p-2.5 text-xs"
          />
          <input
            value={qr}
            onChange={(e) => setQr(e.target.value)}
            placeholder="QR path (default /qr.jpg)"
            className="glass-input w-full px-3 py-2 text-xs"
          />
          <input
            value={wise}
            onChange={(e) => setWise(e.target.value)}
            placeholder="One-time international checkout URL (Wise / Lemon Squeezy / Paddle)"
            className="glass-input w-full px-3 py-2 text-xs"
          />
          <div className="flex flex-wrap gap-2 pt-1">
            <button
              type="button"
              onClick={() => {
                void setBankInfo(bt, qr || "/qr.jpg", wise);
                toast("Payment settings saved to Firebase");
              }}
              className="text-xs bg-[#E7A0B6] text-[#0A0714] rounded-xl px-3.5 py-2 font-semibold cursor-pointer"
            >
              Save payment info
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !on;
                void setPaymentsOn(next);
                setOn(next);
                toast(next ? "Payments enabled" : "Payments paused");
              }}
              className={`text-xs rounded-xl px-3.5 py-2 font-medium border cursor-pointer ${
                on
                  ? "bg-[#C4786A]/25 border-[#C4786A]/50 text-[#F6EFE6]"
                  : "bg-emerald-500/20 border-emerald-400/40 text-emerald-100"
              }`}
            >
              {on ? "Payments: ON" : "Payments: OFF"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !priv;
                void setPrivateMode(next);
                setPriv(next);
                toast(next ? "Invite-only mode ON" : "Open public signup ON");
              }}
              className={`text-xs rounded-xl px-3.5 py-2 font-medium border cursor-pointer ${
                priv
                  ? "bg-[#3A2148] border-[#F3D7A1]/40 text-[#F3D7A1]"
                  : "bg-white/[0.06] border-white/[0.15] text-[#F6EFE6]"
              }`}
            >
              {priv ? "Private: ON (invite-only)" : "Private: OFF (public)"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
