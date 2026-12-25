"use client";

import { useEffect, useSyncExternalStore } from "react";
import { Cookie, FileText, RotateCcw, ShieldCheck, Trash2, X } from "lucide-react";
import { CREATOR_EMAIL } from "@/lib/soren-core";

type ModalType = "privacy" | "terms" | "refund" | "cookie" | "deletion" | null;

const MODAL_META: Record<Exclude<ModalType, null>, { title: string; Icon: React.ComponentType<{ className?: string; strokeWidth?: number }> }> = {
  privacy: { title: "Privacy Policy & Eligibility", Icon: ShieldCheck },
  terms: { title: "Terms of Service & DMCA", Icon: FileText },
  refund: { title: "Refund & Cancellation Policy", Icon: RotateCcw },
  cookie: { title: "Cookie & Local Storage Policy", Icon: Cookie },
  deletion: { title: "Request Complete Data Deletion", Icon: Trash2 },
};

export function LegalModals({
  activeModal,
  onClose,
  onConfirmDeletion,
}: {
  activeModal: ModalType;
  onClose: () => void;
  onConfirmDeletion?: () => void;
}) {
  useEffect(() => {
    if (!activeModal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [activeModal, onClose]);

  if (!activeModal) return null;

  const { title, Icon } = MODAL_META[activeModal];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="hlubia-legal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/82 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
      onClick={onClose}
    >
      <div
        className="rounded-[24px] bg-[#171233] border border-white/[0.1] max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden shadow-[0_32px_80px_rgba(4,2,12,0.85)] animate-slideUp motion-reduce:animate-none"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/[0.08] flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-9 h-9 rounded-xl bg-[#3A2148]/70 border border-white/[0.08] flex items-center justify-center text-[#F3D7A1] shrink-0">
              <Icon className="w-4.5 h-4.5" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <h2
              id="hlubia-legal-title"
              className="font-serif text-lg sm:text-xl font-medium text-[#F3D7A1] truncate"
            >
              {title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] text-[#F6EFE6]/70 hover:text-[#F6EFE6] flex items-center justify-center transition-colors shrink-0 cursor-pointer"
          >
            <X className="w-4 h-4" strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-6 overflow-y-auto space-y-4 text-sm text-[#F6EFE6]/78 leading-relaxed">
          {activeModal === "privacy" && (
            <>
              <div className="bg-[#3A2148]/45 border border-[#E7A0B6]/25 rounded-xl p-3.5 text-[#F6EFE6]/90 text-xs">
                <strong className="text-[#F3D7A1]">Privacy-first promise:</strong> We never sell your data, run session replay or keystroke loggers, or share silent background location data.
              </div>

              <h3 className="font-semibold text-[#F6EFE6]">1. Age Requirement &amp; Eligibility</h3>
              <p>
                Hlubia is built for two-person private spaces (partners and best friends). Users must be at least 15 years old to register, access, or maintain an account.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">2. Bundled Fonts &amp; Local-First Storage</h3>
              <p>
                Typography is bundled by Next.js at build time, and modules like Hluu Dairy and HluLoader store study cards and saved media directly in your browser&apos;s IndexedDB on your device.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">3. Zero Keystroke Logging or Session Replay</h3>
              <p>
                Hlubia contains <strong className="text-[#F6EFE6]">zero</strong> third-party session replay SDKs, keystroke recorders, or ad-tech trackers. What you write stays inside your private space.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">4. Data Storage &amp; Sync</h3>
              <p>
                Shared messages, todos, health notes, and diary entries sync via Firebase strictly for your paired account. We collect only what is required for authentication, pairing, and profile settings.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">5. Right to Erasure / Data Deletion</h3>
              <p>
                You can delete your account and synced space data anytime from the Hlubia interface or by emailing our privacy contact at{" "}
                <a href={`mailto:${CREATOR_EMAIL}`} className="text-[#F3D7A1] underline underline-offset-2">
                  {CREATOR_EMAIL}
                </a>.
              </p>
            </>
          )}

          {activeModal === "terms" && (
            <>
              <h3 className="font-semibold text-[#F6EFE6]">1. Agreement to Terms</h3>
              <p>
                By accessing or using Hlubia, you agree to these Terms of Service. If you do not agree, please discontinue use of the service.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">2. Designated DMCA Copyright Agent</h3>
              <p>
                Hlubia respects intellectual property rights. If you believe material accessible through Hlubia infringes your copyright, contact our designated agent:
              </p>
              <div className="bg-[#0A0714]/55 border border-white/[0.08] rounded-xl p-3.5 text-xs space-y-1">
                <div><strong className="text-[#F6EFE6]">Designated Agent:</strong> Hlubia Administration</div>
                <div>
                  <strong className="text-[#F6EFE6]">Email:</strong>{" "}
                  <a href={`mailto:${CREATOR_EMAIL}`} className="text-[#F3D7A1] underline underline-offset-2">
                    {CREATOR_EMAIL}
                  </a>
                </div>
                <div><strong className="text-[#F6EFE6]">Notice:</strong> Digital DMCA Takedown Division</div>
              </div>

              <h3 className="font-semibold text-[#F6EFE6]">3. Clear Pricing &amp; Renewal Terms</h3>
              <p>
                All one-time link fees (e.g., NPR 260 / NPR 420 pair bundle, or fixed local-currency equivalents shown at checkout) and optional passes clearly display amounts and terms before confirmation. No silent auto-renewals occur without your affirmative consent.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">4. User Content &amp; Media Rules</h3>
              <p>
                Users are solely responsible for content shared in their private space or saved via HluLoader (direct, user-owned, public-domain, or Creative Commons media). Abusive, illegal, or harmful material involving minors is strictly prohibited and triggers immediate account termination.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">5. Age Accuracy</h3>
              <p>
                Accurate age declaration during registration is required. Accounts found to misrepresent age credentials may be restricted to appropriate safety status or closed with a 50 NPR administrative refund where applicable.
              </p>
            </>
          )}

          {activeModal === "refund" && (
            <>
              <h3 className="font-semibold text-[#F6EFE6]">1. 14-Day Money-Back Guarantee</h3>
              <p>
                If you or your person are unsatisfied with Hlubia for any reason, you are entitled to a full refund within 14 days of purchase.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">2. Transparent Cancellation</h3>
              <p>
                There are no hidden cancellation fees. Active passes can be cancelled anytime in profile settings and remain accessible through the end of the current period.
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">3. How to Claim a Refund</h3>
              <p>
                Email{" "}
                <a
                  href={`mailto:${CREATOR_EMAIL}?subject=Hlubia%20Refund%20Request`}
                  className="text-[#F3D7A1] underline underline-offset-2"
                >
                  {CREATOR_EMAIL}
                </a>{" "}
                with your registered email and payment reference. Refunds are processed within 1–3 business days.
              </p>
            </>
          )}

          {activeModal === "cookie" && (
            <>
              <h3 className="font-semibold text-[#F6EFE6]">1. Essential Local Storage Only</h3>
              <p>
                Hlubia uses strictly essential browser storage for authentication tokens, session continuity, theme preferences, and optional offline study/media databases (IndexedDB).
              </p>

              <h3 className="font-semibold text-[#F6EFE6]">2. Zero Ad Tracking or Cross-Site Profiling</h3>
              <p>
                We do not set advertising cookies, data-broker pixels, or cross-site tracking identifiers. Your private space stays private.
              </p>
            </>
          )}

          {activeModal === "deletion" && (
            <>
              <div className="bg-[#C4786A]/15 border border-[#C4786A]/40 rounded-xl p-4 text-[#F6EFE6]/90 text-xs sm:text-sm">
                <strong className="text-[#C4786A]">Permanent action:</strong> This irrevocably removes your account, messages, checklists, health notes, and diary logs from synced storage and this device.
              </div>
              <p>
                Under GDPR Article 17 (&quot;Right to be forgotten&quot;) and applicable privacy regulations, you have full control over your data.
              </p>
              <div className="pt-2 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => {
                    if (onConfirmDeletion) onConfirmDeletion();
                    onClose();
                  }}
                  className="px-4 py-2.5 rounded-xl bg-[#C4786A] text-[#0A0714] font-semibold text-sm hover:brightness-105 transition-[filter] cursor-pointer"
                >
                  Confirm &amp; Delete All Data
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-[#F6EFE6] text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-white/[0.08] flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] font-semibold text-sm hover:brightness-105 transition-[filter] cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

const CONSENT_SYNC_EVENT = "hlubia-consent-sync";

function subscribeConsent(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener("storage", callback);
  window.addEventListener(CONSENT_SYNC_EVENT, callback);
  return () => {
    window.removeEventListener("storage", callback);
    window.removeEventListener(CONSENT_SYNC_EVENT, callback);
  };
}

function getConsentBannerVisible(): boolean {
  try {
    return !(
      localStorage.getItem("hlubia_cookie_consent") ||
      localStorage.getItem("soren_cookie_consent")
    );
  } catch {
    return false;
  }
}

function getConsentBannerServer(): boolean {
  return false;
}

export function CookieConsentBanner({ onOpenPolicy }: { onOpenPolicy: () => void }) {
  const visible = useSyncExternalStore(
    subscribeConsent,
    getConsentBannerVisible,
    getConsentBannerServer
  );

  const handleAccept = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("hlubia_cookie_consent", "all");
      } catch {}
      window.dispatchEvent(new Event(CONSENT_SYNC_EVENT));
    }
  };

  const handleEssential = () => {
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("hlubia_cookie_consent", "essential");
      } catch {}
      window.dispatchEvent(new Event(CONSENT_SYNC_EVENT));
    }
  };

  if (!visible) return null;

  return (
    <div className="fixed bottom-3 inset-x-3 sm:bottom-4 sm:inset-x-4 max-w-3xl mx-auto z-40 px-4 py-3 rounded-2xl bg-[#171233]/94 backdrop-blur-md border border-white/[0.1] shadow-[0_20px_48px_rgba(4,2,12,0.7)] flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 sm:gap-4 animate-slideUp motion-reduce:animate-none">
      <div className="text-[11px] sm:text-xs text-[#F6EFE6]/78 leading-snug">
        <strong className="text-[#F3D7A1]">Hlubia Privacy:</strong>{" "}
        <span className="sm:hidden">Essential local storage only. Zero ad trackers.</span>
        <span className="hidden sm:inline">
          We use strictly essential local storage for authentication, offline study, and sync. Zero ad trackers or keystroke logging.
        </span>{" "}
        <button
          type="button"
          onClick={onOpenPolicy}
          className="underline underline-offset-2 text-[#F3D7A1] hover:text-[#E7A0B6] font-medium cursor-pointer"
        >
          Details
        </button>
      </div>
      <div className="flex items-center gap-2 shrink-0">
        <button
          type="button"
          onClick={handleEssential}
          className="flex-1 sm:flex-none px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.08] text-xs text-[#F6EFE6]/85 font-medium transition-colors cursor-pointer"
        >
          Essential Only
        </button>
        <button
          type="button"
          onClick={handleAccept}
          className="flex-1 sm:flex-none px-4 py-1.5 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold hover:brightness-105 transition-[filter] cursor-pointer"
        >
          Accept All
        </button>
      </div>
    </div>
  );
}
