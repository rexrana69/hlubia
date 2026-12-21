"use client";

import React, { useEffect, useState } from "react";
import { Download, WifiOff } from "lucide-react";

export default function PWAStatus() {
  const [isOffline, setIsOffline] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);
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

    setIsOffline(!navigator.onLine);
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      setIsInstallable(true);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);

    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  async function handleInstallClick() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    const { outcome } = await deferredPrompt.userChoice;
    if (outcome === "accepted") setIsInstallable(false);
    setDeferredPrompt(null);
  }

  return (
    <>
      {isOffline && (
        <div className="fixed top-0 left-0 right-0 z-50 bg-[#C4786A] text-[#0A0714] text-xs py-2 px-4 text-center font-medium shadow-md flex items-center justify-center gap-2">
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>Offline mode — Hlubia is keeping your notes safely on this device.</span>
        </div>
      )}

      {isInstallable && (
        <button
          onClick={handleInstallClick}
          className="fixed bottom-20 sm:bottom-5 left-4 z-40 px-3.5 py-2 rounded-full bg-[#171233]/90 hover:bg-[#3A2148] text-[#F6EFE6] border border-white/[0.08] shadow-xl text-xs font-medium flex items-center gap-2 backdrop-blur-xl transition cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-[#F3D7A1]" />
          <span>Install Hlubia</span>
        </button>
      )}
    </>
  );
}
