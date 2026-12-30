"use client";

import React, { useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";
import { pendingOutboxCount } from "@/lib/store";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export default function PWAStatus() {
  const [isOffline, setIsOffline] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isInstallable, setIsInstallable] = useState(false);

  useEffect(() => {
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker
        .register("/sw.js")
        .then((reg) => {
          reg.update().catch(() => {});
        })
        .catch((err) => {
          console.warn("Hlubia SW registration skipped:", err);
        });
    }

    const syncNet = () => {
      setIsOffline(!navigator.onLine);
      setPendingCount(pendingOutboxCount());
    };
    const timer = window.setTimeout(syncNet, 0);

    window.addEventListener("online", syncNet);
    window.addEventListener("offline", syncNet);
    window.addEventListener("hlubia-outbox-updated", syncNet);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setIsInstallable(true);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("online", syncNet);
      window.removeEventListener("offline", syncNet);
      window.removeEventListener("hlubia-outbox-updated", syncNet);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setIsInstallable(false);
    setDeferredPrompt(null);
  }

  return (
    <>
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-[#C4786A] text-[#0A0714] text-xs py-2 px-4 text-center font-medium shadow-md flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>
            Offline — mirrored locally on this device
            {pendingCount > 0 ? ` (${pendingCount} queued to sync on reconnect).` : " and will sync when reconnected."}
          </span>
        </div>
      )}

      {isInstallable && (
        <button
          type="button"
          onClick={() => void handleInstallClick()}
          className="fixed bottom-20 sm:bottom-5 left-4 z-40 px-3.5 py-2 rounded-full bg-[#171233]/90 hover:bg-[#3A2148] text-[#F6EFE6] border border-white/[0.08] shadow-xl text-xs font-medium flex items-center gap-2 backdrop-blur-xl transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#F3D7A1]" />
          <span>Install Hlubia</span>
        </button>
      )}
    </>
  );
}
