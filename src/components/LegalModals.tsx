"use client";
import { useState, useEffect } from "react";
import { CREATOR_EMAIL } from "@/lib/soren-core";

type ModalType = "privacy" | "terms" | "refund" | "cookie" | "deletion" | null;

export function LegalModals({
  activeModal,
  onClose,
  onConfirmDeletion,
}: {
  activeModal: ModalType;
  onClose: () => void;
  onConfirmDeletion?: () => void;
}) {
  if (!activeModal) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn"
      onClick={onClose}
    >
      <div
        className="glass rounded-3xl max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-2xl border border-white/20"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-xl"></span>
            <h2 className="text-lg font-bold text-white">
              {activeModal === "privacy" && "Privacy Policy & COPPA Compliance"}
              {activeModal === "terms" && "Terms of Service & DMCA"}
              {activeModal === "refund" && "Refund & Cancellation Policy"}
              {activeModal === "cookie" && "Cookie & Local Storage Policy"}
              {activeModal === "deletion" && "Request Complete Data Deletion"}
            </h2>
          </div>
          <button
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-white/70 hover:text-white flex items-center justify-center transition text-sm"
          >
            ✕
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm text-white/80 leading-relaxed">
          {activeModal === "privacy" && (
            <>
              <div className="bg-pink-500/10 border border-pink-500/30 rounded-xl p-3 text-pink-200 text-xs">
                 <b>Privacy-First Guarantee:</b> We never sell your data, use invasive keystroke recorders, or leak IP addresses through external font CDNs.
              </div>
              <h3 className="font-semibold text-white">1. Age Requirement &amp; Eligibility</h3>
              <p>
                Soren is dedicated exclusively to couples. Users must be at least 15 years of age (age ≥ 15) to register, access, or maintain an account. We strictly enforce this threshold and do not allow anyone under 15 years old to access the application.
              </p>

              <h3 className="font-semibold text-white">2. Font &amp; Resource Privacy (Munich Court Standard)</h3>
              <p>
                In compliance with EU and international privacy rulings (including the LG Munich decision), all fonts (Geist Sans / Mono) are bundled and served directly from our origin server. Zero visitor IP addresses or font telemetry are transmitted to third-party font servers.
              </p>

              <h3 className="font-semibold text-white">3. Zero Keystroke Logging or Session Replay (Anti-Wiretapping)</h3>
              <p>
                In strict compliance with the California Invasion of Privacy Act (CIPA) and federal wiretapping statutes, Soren contains <b>zero</b> third-party session replay SDKs, keystroke recorders, or invasive trackers. What you write stays between you and your partner.
              </p>

              <h3 className="font-semibold text-white">4. Data Storage &amp; Encryption</h3>
              <p>
                Your messages, todos, medical notes, and diary entries are secured via Firebase and stored locally on your device using encrypted browser storage. We collect only what is strictly necessary to provide our service (email, pairing code, and profile metadata).
              </p>

              <h3 className="font-semibold text-white">5. Right to Erasure / Data Deletion</h3>
              <p>
                You have the full right to delete all your account and couple data at any time. You can trigger instant data deletion directly from the Soren interface or by emailing our designated privacy contact at{" "}
                <a href={`mailto:${CREATOR_EMAIL}`} className="text-pink-300 underline font-medium">
                  {CREATOR_EMAIL}
                </a>.
              </p>
            </>
          )}

          {activeModal === "terms" && (
            <>
              <h3 className="font-semibold text-white">1. Agreement to Terms</h3>
              <p>
                By accessing or using Soren, you agree to be bound by these Terms of Service. If you do not agree with any part of these terms, you must not use our service.
              </p>

              <h3 className="font-semibold text-white">2. Registered DMCA Copyright Agent</h3>
              <p>
                Under Section 512(c) of the Digital Millennium Copyright Act (17 U.S.C. § 512), Soren respects intellectual property rights. If you believe any material accessible on Soren infringes your copyright, notify our designated copyright agent immediately:
              </p>
              <div className="bg-white/5 border border-white/10 rounded-xl p-3 text-xs space-y-1">
                <div><b>Designated Copyright Agent:</b> Soren Administration</div>
                <div>
                  <b>Email:</b>{" "}
                  <a href={`mailto:${CREATOR_EMAIL}`} className="text-pink-300 underline">
                    {CREATOR_EMAIL}
                  </a>
                </div>
                <div><b>Service Notice:</b> Digital DMCA Takedown Division</div>
              </div>

              <h3 className="font-semibold text-white">3. Clear Renewal &amp; Payment Terms</h3>
              <p>
                In accordance with California Auto-Renewal Law (SB 313) and consumer protection acts, all one-time link payments (NPR 260 / NPR 492 bundle) or subscription options clearly display payment amounts, terms, and billing intervals before payment confirmation. No automatic renewals occur without prior affirmative consent.
              </p>

              <h3 className="font-semibold text-white">4. User Content &amp; Conduct</h3>
              <p>
                Users are solely responsible for content shared in their private spaces. You agree not to upload copyrighted images without authorization, abusive material, or malicious code. Sexually explicit material or imagery involving minors is strictly prohibited and subject to immediate account termination and reporting under international child protection laws.
              </p>

              <h3 className="font-semibold text-white">5. Strict Age Truthfulness &amp; Misrepresentation Penalties</h3>
              <p>
                Accurate age declaration during registration is mandatory. Any account discovered to have provided false age credentials (e.g., a minor claiming adult status or vice-versa) is subject to immediate enforcement:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-white/80">
                <li>Option A: Automatic reassignment to the verified minor account status with all adult features permanently restricted.</li>
                <li>Option B: Immediate account closure with a 50 NPR administrative refund issued.</li>
              </ul>
              <p className="text-xs text-rose-300 font-medium">
                False age input is strictly penalized to maintain platform safety, emotional integrity, and child protection compliance.
              </p>
            </>
          )}

          {activeModal === "refund" && (
            <>
              <h3 className="font-semibold text-white">1. 14-Day Money-Back Guarantee</h3>
              <p>
                We stand behind Soren. If you or your partner are unsatisfied with the couple pairing or features for any reason, you are entitled to a full refund within 14 days of purchase.
              </p>

              <h3 className="font-semibold text-white">2. Transparent Cancellation</h3>
              <p>
                There are no hidden cancellation fees. If a recurring pass is active, you can cancel at any time with a single click in your profile settings. Your access will remain active until the end of the billing period without further billing.
              </p>

              <h3 className="font-semibold text-white">3. How to Claim a Refund</h3>
              <p>
                Simply email{" "}
                <a href={`mailto:${CREATOR_EMAIL}?subject=Refund%20Request`} className="text-pink-300 underline font-medium">
                  {CREATOR_EMAIL}
                </a>{" "}
                with your registered account email and payment reference. Refunds are processed within 1–3 business days.
              </p>
            </>
          )}

          {activeModal === "cookie" && (
            <>
              <h3 className="font-semibold text-white">1. Essential Local Storage Only</h3>
              <p>
                Soren uses minimal cookies and HTML5 local storage solely for authentication tokens, session keep-alive, and theme preferences.
              </p>

              <h3 className="font-semibold text-white">2. No Ad-Tracking or Cross-Site Profiling</h3>
              <p>
                We do not use advertising tracking cookies, data broker beacons, or cross-site tracking technologies. Your intimate conversations and couple activities remain 100% private to you.
              </p>
            </>
          )}

          {activeModal === "deletion" && (
            <>
              <div className="bg-red-500/15 border border-red-500/30 rounded-xl p-4 text-red-200">
                 <b>Permanent Action Warning:</b> This will irrevocably erase your user account, couple messages, checklist items, medical records, and diary logs from our database and local device storage.
              </div>
              <p>
                Under GDPR Article 17 (&quot;Right to be forgotten&quot;) and CCPA regulations, you have full sovereignty over your data.
              </p>
              <div className="pt-2 flex gap-3">
                <button
                  onClick={() => {
                    if (onConfirmDeletion) onConfirmDeletion();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-500 text-white font-bold transition shadow-lg"
                >
                  Confirm &amp; Delete All My Data
                </button>
                <button
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white transition"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 border-t border-white/10 flex justify-end">
          <button
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white font-semibold transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export function CookieConsentBanner({ onOpenPolicy }: { onOpenPolicy: () => void }) {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const consented = localStorage.getItem("soren_cookie_consent");
      if (!consented) setVisible(true);
    }
  }, []);

  const handleAccept = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("soren_cookie_consent", "all");
      setVisible(false);
    }
  };

  const handleEssential = () => {
    if (typeof window !== "undefined") {
      localStorage.setItem("soren_cookie_consent", "essential");
      setVisible(false);
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-3 inset-x-3 sm:bottom-4 sm:inset-x-4 max-w-3xl mx-auto z-40 px-3.5 py-3 sm:p-4 rounded-2xl glass border border-white/25 shadow-2xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 animate-slideUp">
      <div className="text-[11px] sm:text-xs text-white/85 leading-snug">
         <b>Soren Privacy Notice:</b>{" "}
        <span className="sm:hidden">Essential storage only. No trackers.</span>
        <span className="hidden sm:inline">We use strictly essential local storage for authentication and couple synchronization. We never use ad trackers or keystroke surveillance.</span>{" "}
        <button
          onClick={onOpenPolicy}
          className="underline text-pink-300 hover:text-pink-200 font-medium"
        >
          Details
        </button>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          onClick={handleEssential}
          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs text-white/90 font-medium transition"
        >
          Essential Only
        </button>
        <button
          onClick={handleAccept}
          className="flex-1 sm:flex-none px-4 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-400 text-xs font-bold transition shadow-md"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
