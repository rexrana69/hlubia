"use client";
// Hlubia Candlelight dialog & toast system — replaces every native alert()/confirm().
import React, { useEffect, useState, useCallback, useRef } from "react";
import { AlertTriangle, Check, X } from "lucide-react";

type ToastKind = "ok" | "warn";
let pushToast: ((msg: string, kind: ToastKind) => void) | null = null;
let pushConfirm: ((msg: string, resolve: (v: boolean) => void) => void) | null = null;

export function toast(msg: string, kind: ToastKind = "ok") {
  pushToast?.(msg, kind);
}

/** Candlelight replacement for native browser confirm — resolves true/false with zero native popups. */
export function luxConfirm(msg: string): Promise<boolean> {
  return new Promise((resolve) => {
    if (!pushConfirm) {
      // Safe non-blocking fallback if dialog host isn't mounted yet
      resolve(false);
      return;
    }
    pushConfirm(msg, resolve);
  });
}

export default function LuxDialogs() {
  const [toasts, setToasts] = useState<{ id: number; msg: string; kind: ToastKind }[]>([]);
  const [confirmState, setConfirmState] = useState<{ msg: string; resolve: (v: boolean) => void } | null>(null);
  const confirmBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    pushToast = (msg, kind) => {
      const id = Date.now() + Math.random();
      setToasts((t) => [...t.slice(-2), { id, msg, kind }]);
      window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 3600);
    };
    pushConfirm = (msg, resolve) => setConfirmState({ msg, resolve });
    return () => {
      pushToast = null;
      pushConfirm = null;
    };
  }, []);

  const closeConfirm = useCallback((v: boolean) => {
    setConfirmState((s) => {
      s?.resolve(v);
      return null;
    });
  }, []);

  useEffect(() => {
    if (!confirmState) return;
    confirmBtnRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeConfirm(false);
      if (e.key === "Enter") closeConfirm(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmState, closeConfirm]);

  return (
    <>
      <div
        aria-live="polite"
        className="fixed top-4 left-1/2 -translate-x-1/2 z-[90] flex flex-col gap-2 pointer-events-none w-max max-w-[92vw]"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className="animate-slideUp pointer-events-auto flex items-center gap-2.5 px-4 py-2.5 rounded-2xl bg-[#171233]/96 backdrop-blur-xl border shadow-[0_18px_42px_rgba(0,0,0,0.65)] text-xs font-medium"
            style={{
              borderColor: t.kind === "warn" ? "rgba(196,120,106,0.55)" : "rgba(243,215,161,0.35)",
              color: t.kind === "warn" ? "#F6D5CE" : "#F6EFE6",
            }}
          >
            {t.kind === "warn" ? (
              <AlertTriangle className="w-4 h-4 text-[#C4786A] shrink-0" strokeWidth={1.6} />
            ) : (
              <Check className="w-4 h-4 text-[#F3D7A1] shrink-0" strokeWidth={1.8} />
            )}
            <span className="truncate">{t.msg}</span>
          </div>
        ))}
      </div>

      {confirmState && (
        <div
          className="fixed inset-0 z-[95] flex items-center justify-center p-4 bg-[#0A0714]/78 backdrop-blur-sm animate-fadeIn"
          onClick={() => closeConfirm(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Confirmation"
        >
          <div
            className="w-full max-w-sm rounded-2xl bg-[#171233] border border-white/[0.1] shadow-[0_28px_64px_rgba(0,0,0,0.75)] p-6 animate-slideUp"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-10 h-10 rounded-xl bg-[#3A2148] border border-[#F3D7A1]/25 flex items-center justify-center mb-4">
              <AlertTriangle className="w-5 h-5 text-[#F3D7A1]" strokeWidth={1.5} />
            </div>
            <p className="text-sm text-[#F6EFE6] leading-relaxed mb-6 whitespace-pre-wrap">{confirmState.msg}</p>
            <div className="flex gap-2.5">
              <button
                type="button"
                onClick={() => closeConfirm(false)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#F6EFE6]/80 transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" /> Cancel
              </button>
              <button
                ref={confirmBtnRef}
                type="button"
                onClick={() => closeConfirm(true)}
                className="flex-1 px-4 py-2.5 rounded-xl bg-[#E7A0B6] hover:brightness-105 text-[#0A0714] text-xs font-semibold transition flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" /> Confirm
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
