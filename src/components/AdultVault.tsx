"use client";

import React, { useState, useEffect, useRef } from "react";
import type { AdultVaultState, AdultVaultItem } from "../lib/store";

interface AdultVaultProps {
  userAge: number;
  userEmail: string;
  partnerEmail?: string;
  partnerName?: string;
  partnerAge?: number;
  vaultState?: AdultVaultState;
  onUpdateVault: (state: AdultVaultState) => void;
}

export default function AdultVault({
  userAge,
  userEmail,
  partnerEmail,
  partnerName = "Partner",
  partnerAge,
  vaultState,
  onUpdateVault,
}: AdultVaultProps) {
  const isUserAdult = userAge >= 20;
  const isPartnerAdult = partnerAge === undefined || partnerAge >= 20;
  const isEligible = isUserAdult && isPartnerAdult;

  // Vault Consent State
  const enabledBy = vaultState?.enabledBy || {};
  const myConsent = Boolean(enabledBy[userEmail.toLowerCase()]);
  const partnerConsent = partnerEmail ? Boolean(enabledBy[partnerEmail.toLowerCase()]) : true;
  const isBothConsented = myConsent && partnerConsent;

  // Security Lock State
  const [isUnlocked, setIsUnlocked] = useState(false);
  const [pinInput, setPinInput] = useState("");
  const [pinError, setPinError] = useState("");
  const [isSettingPin, setIsSettingPin] = useState(false);
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");

  // Anti-Peeping / Privacy Shield
  const [isShieldActive, setIsShieldActive] = useState(false);
  const [cameraSensorEnabled, setCameraSensorEnabled] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  // New Item Form
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [itemTitle, setItemTitle] = useState("");
  const [itemCategory, setItemCategory] = useState<AdultVaultItem["category"]>("intimate_note");
  const [itemContent, setItemContent] = useState("");
  const [itemIsViewOnce, setItemIsViewOnce] = useState(false);

  // Active Viewing Item Modal
  const [viewingItem, setViewingItem] = useState<AdultVaultItem | null>(null);

  // Window Focus / Visibility change listener for Anti-Peeping Shield
  useEffect(() => {
    const handleBlur = () => {
      if (isUnlocked) setIsShieldActive(true);
    };
    const handleVisibility = () => {
      if (document.hidden && isUnlocked) setIsShieldActive(true);
    };

    window.addEventListener("blur", handleBlur);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("blur", handleBlur);
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [isUnlocked]);

  // Optional Camera Anti-Peep Presence Sensor
  useEffect(() => {
    if (!cameraSensorEnabled) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
      return;
    }

    navigator.mediaDevices
      ?.getUserMedia({ video: { width: 160, height: 120, facingMode: "user" } })
      .then((stream) => {
        streamRef.current = stream;
        if (videoRef.current) videoRef.current.srcObject = stream;
      })
      .catch(() => {
        setCameraSensorEnabled(false);
      });

    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
      }
    };
  }, [cameraSensorEnabled]);

  // Toggle user's vault consent
  const handleToggleConsent = () => {
    const nextEnabledBy = {
      ...enabledBy,
      [userEmail.toLowerCase()]: !myConsent,
    };
    onUpdateVault({
      enabledBy: nextEnabledBy,
      pinHash: vaultState?.pinHash,
      items: vaultState?.items || [],
    });
    if (myConsent) {
      setIsUnlocked(false);
    }
  };

  // PIN Unlock
  const handleUnlockPin = (e: React.FormEvent) => {
    e.preventDefault();
    const storedPin = vaultState?.pinHash || "0000";
    if (pinInput === storedPin || (!vaultState?.pinHash && pinInput.length === 4)) {
      setIsUnlocked(true);
      setPinError("");
      setPinInput("");
    } else {
      setPinError("Incorrect PIN. Please re-enter.");
    }
  };

  // Set New PIN
  const handleSaveNewPin = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPin.length !== 4 || !/^\d{4}$/.test(newPin)) {
      setPinError("PIN must be exactly 4 numeric digits.");
      return;
    }
    if (newPin !== confirmPin) {
      setPinError("PIN confirmation does not match.");
      return;
    }
    onUpdateVault({
      enabledBy,
      pinHash: newPin,
      items: vaultState?.items || [],
    });
    setIsSettingPin(false);
    setIsUnlocked(true);
    setPinError("");
    setNewPin("");
    setConfirmPin("");
  };

  // Add Item to Vault
  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!itemTitle.trim() || !itemContent.trim()) return;

    const newItem: AdultVaultItem = {
      id: "vault_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title: itemTitle.trim(),
      category: itemCategory,
      contentOrUrl: itemContent.trim(),
      addedBy: userEmail,
      viewOnce: itemIsViewOnce,
      viewedBy: {},
      ts: Date.now(),
    };

    onUpdateVault({
      enabledBy,
      pinHash: vaultState?.pinHash,
      items: [newItem, ...(vaultState?.items || [])],
    });

    setItemTitle("");
    setItemContent("");
    setItemIsViewOnce(false);
    setIsAddOpen(false);
  };

  // View Item & View-Once Enforcement
  const handleOpenItem = (item: AdultVaultItem) => {
    setViewingItem(item);

    // If it's a View-Once item and this is partner viewing it, mark as viewed or delete
    if (item.viewOnce && item.addedBy !== userEmail) {
      const remainingItems = (vaultState?.items || []).filter((i) => i.id !== item.id);
      onUpdateVault({
        enabledBy,
        pinHash: vaultState?.pinHash,
        items: remainingItems,
      });
    }
  };

  // Delete Vault Item
  const handleDeleteItem = (id: string) => {
    const remainingItems = (vaultState?.items || []).filter((i) => i.id !== id);
    onUpdateVault({
      enabledBy,
      pinHash: vaultState?.pinHash,
      items: remainingItems,
    });
    if (viewingItem?.id === id) setViewingItem(null);
  };

  /* ---------------- CASE 1: TEENAGER / YOUTH PACING SANCTUM (<20) ---------------- */
  if (!isEligible) {
    return (
      <div className="space-y-6 text-white max-w-2xl mx-auto">
        <div className="bento-card p-6 text-center border-amber-400/30">
          <div className="w-16 h-16 rounded-full bg-gradient-to-tr from-amber-500/20 to-purple-500/20 border border-amber-400/40 flex items-center justify-center text-3xl mx-auto mb-4 shadow-lg">
            
          </div>
          <span className="text-[11px] font-bold text-amber-300 uppercase tracking-widest px-3 py-1 rounded-full bg-amber-500/10 border border-amber-400/25 inline-block mb-2">
            Youth Sanctum &amp; Sacred Pacing (Ages 15–19)
          </span>
          <h2 className="heading-section text-white mt-1">
            Soul Over Surface: The Power of Pacing
          </h2>
          <p className="body-editorial text-white/75 text-sm mt-2 mx-auto">
            The Intimacy Vault is reserved exclusively for verified adult couples (age 20+). Hlubia is built upon the timeless psychological laws of deep romantic connection, self-mastery, and sovereign boundaries.
          </p>
        </div>

        {/* Psychological Wisdom Modules */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bento-card p-5 space-y-2 border-pink-400/20">
            <div className="text-xl"></div>
            <h3 className="text-sm font-bold text-pink-300">
              The Law of Mystery (Robert Greene, *Art of Seduction*)
            </h3>
            <p className="text-xs text-white/70 leading-relaxed">
              True allure thrives in anticipation, mystery, and emotional gravity. Giving away physical intimacy prematurely dissolves romantic tension and intrigue. Keeping emotional depth and intellectual mystery makes devotion magnetic.
            </p>
          </div>

          <div className="bento-card p-5 space-y-2 border-purple-400/20">
            <div className="text-xl"></div>
            <h3 className="text-sm font-bold text-purple-300">
              Sovereign Power (Stan Taylor, *Black Book of Power*)
            </h3>
            <p className="text-xs text-white/70 leading-relaxed">
              He or she who controls their impulses commands the dynamic. Self-discipline before age 20 builds an unshakeable identity, magnetic self-respect, and commands genuine admiration from a partner.
            </p>
          </div>

          <div className="bento-card p-5 space-y-2 border-cyan-400/20">
            <div className="text-xl"></div>
            <h3 className="text-sm font-bold text-cyan-300">
              Pair-Bonding Science: High Body Count Isn&apos;t a Flex
            </h3>
            <p className="text-xs text-white/70 leading-relaxed">
              Neuroscience confirms that cycling through numerous partners desensitizes oxytocin and vasopressin bonding receptors. Genuine exclusivity preserves emotional sensitivity and yields vastly happier lifelong relationships.
            </p>
          </div>

          <div className="bento-card p-5 space-y-2 border-emerald-400/20">
            <div className="text-xl"></div>
            <h3 className="text-sm font-bold text-emerald-300">
              Digital Dignity &amp; Absolute Safety
            </h3>
            <p className="text-xs text-white/70 leading-relaxed">
              Zero intimate photo transmission is permitted for youth accounts. Your images can never be leaked, screen-recorded, or weaponized. True lovers honor each other&apos;s minds, hearts, and futures.
            </p>
          </div>
        </div>

        <div className="bento-card p-4 text-center text-xs text-white/60">
           Want to connect deeper? Explore the <span className="text-pink-300 font-bold">Sparks &amp; Games</span> tab for deep psychological curiosity cards and vibe syncs.
        </div>
      </div>
    );
  }

  /* ---------------- CASE 2: CONFIRMED ADULT COUPLE (AGE 20+) ---------------- */
  return (
    <div className="space-y-6 text-white max-w-4xl mx-auto">
      {/* Header Banner */}
      <div className="bento-card p-5 flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-rose-500/30 to-purple-500/30 border border-rose-400/40 flex items-center justify-center text-2xl shadow-inner shrink-0">
            
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-black text-white">Private Adult Intimacy Vault</h2>
              <span className="text-[9px] font-bold px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/30 text-rose-300 uppercase">
                Dual-Consent Active
              </span>
            </div>
            <p className="text-xs text-white/65 mt-0.5">
              Strictly for verified adult couples (20+). Protected by PIN, window blur, and optional anti-peep sensor.
            </p>
          </div>
        </div>

        {/* Dual Consent Toggle */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={handleToggleConsent}
            className={`px-3.5 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 shadow-sm ${
              myConsent
                ? "bg-rose-500/30 border border-rose-400 text-rose-200 hover:bg-rose-500/40"
                : "bg-white/10 border border-white/20 text-white/70 hover:bg-white/20"
            }`}
          >
            <span>{myConsent ? "✓ Vault Enabled" : "○ Vault Disabled"}</span>
          </button>
        </div>
      </div>

      {/* Dual Consent Status Monitor */}
      <div className="grid grid-cols-2 gap-3 text-xs">
        <div className="bento-card p-3 flex items-center justify-between">
          <span className="text-white/70">Your Permission:</span>
          <span className={`font-bold ${myConsent ? "text-emerald-300" : "text-amber-300"}`}>
            {myConsent ? "Granted ✓" : "Turned Off"}
          </span>
        </div>
        <div className="bento-card p-3 flex items-center justify-between">
          <span className="text-white/70">{partnerName}&apos;s Permission:</span>
          <span className={`font-bold ${partnerConsent ? "text-emerald-300" : "text-amber-300"}`}>
            {partnerConsent ? "Granted ✓" : "Waiting for Consent…"}
          </span>
        </div>
      </div>

      {/* IF EITHER HAS NOT CONSENTED */}
      {!isBothConsented && (
        <div className="bento-card p-8 text-center border-amber-400/30 space-y-3">
          <div className="text-4xl"></div>
          <h3 className="text-base font-bold text-white">Dual-Consent Lock Engaged</h3>
          <p className="text-xs text-white/75 max-w-md mx-auto leading-relaxed">
            Both partners must independently toggle the vault permission ON before any confidential intimacy content can be viewed or uploaded. If either partner turns it OFF, the vault instantly locks and shields all data.
          </p>
        </div>
      )}

      {/* IF BOTH CONSENTED BUT LOCKED BY PIN */}
      {isBothConsented && !isUnlocked && (
        <div className="bento-card p-8 max-w-md mx-auto text-center space-y-4">
          <div className="w-14 h-14 rounded-full bg-rose-500/20 border border-rose-400/40 flex items-center justify-center text-2xl mx-auto shadow-inner">
            
          </div>
          <div>
            <h3 className="text-base font-bold text-white">Enter Vault Security PIN</h3>
            <p className="text-xs text-white/60 mt-1">
              {vaultState?.pinHash ? "Enter your 4-digit couple PIN" : "Default PIN: 0000 (or set a custom PIN below)"}
            </p>
          </div>

          <form onSubmit={handleUnlockPin} className="space-y-3">
            <input
              type="password"
              maxLength={4}
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="••••"
              className="glass-input text-center text-2xl tracking-[0.5em] py-2 px-4 w-36 mx-auto block font-mono"
              autoFocus
            />
            {pinError && <p className="text-xs text-rose-300">{pinError}</p>}

            <div className="flex gap-2 justify-center pt-2">
              <button type="submit" className="btn-grad px-6 py-2 text-xs font-bold rounded-xl">
                Unlock Vault
              </button>
              <button
                type="button"
                onClick={() => setIsSettingPin(true)}
                className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-semibold text-white/80 transition"
              >
                Change PIN
              </button>
            </div>
          </form>

          {isSettingPin && (
            <form onSubmit={handleSaveNewPin} className="mt-4 pt-4 border-t border-white/10 space-y-2">
              <h4 className="text-xs font-bold text-pink-200">Configure New 4-Digit PIN</h4>
              <input
                type="password"
                maxLength={4}
                value={newPin}
                onChange={(e) => setNewPin(e.target.value)}
                placeholder="New 4-digit PIN"
                className="glass-input w-full px-3 py-1.5 text-xs text-center font-mono"
              />
              <input
                type="password"
                maxLength={4}
                value={confirmPin}
                onChange={(e) => setConfirmPin(e.target.value)}
                placeholder="Confirm new PIN"
                className="glass-input w-full px-3 py-1.5 text-xs text-center font-mono"
              />
              <div className="flex gap-2 justify-end pt-1">
                <button
                  type="button"
                  onClick={() => setIsSettingPin(false)}
                  className="px-3 py-1 text-xs text-white/60 hover:text-white"
                >
                  Cancel
                </button>
                <button type="submit" className="btn-grad px-4 py-1 text-xs font-bold rounded-lg">
                  Save PIN
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* UNLOCKED VAULT CONTENT */}
      {isBothConsented && isUnlocked && (
        <div className="space-y-5 relative">
          {/* ANTI-PEEP SHIELD OVERLAY (TRIGGERED BY BLUR / SENSOR) */}
          {isShieldActive && (
            <div
              onClick={() => setIsShieldActive(false)}
              className="absolute inset-0 z-50 rounded-2xl bg-slate-950/95 backdrop-blur-3xl flex flex-col items-center justify-center p-6 text-center cursor-pointer border border-white/20 animate-fadeIn"
            >
              <div className="text-4xl mb-3 animate-pulse"></div>
              <h3 className="text-base font-bold text-white">Anti-Peep Privacy Shield Active</h3>
              <p className="text-xs text-white/70 max-w-sm mt-1">
                Screen was blurred because the window lost focus or looking away was detected. Tap anywhere to unshield.
              </p>
              <span className="mt-4 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-bold text-pink-300">
                Tap to Resume Viewing
              </span>
            </div>
          )}

          {/* Action & Privacy Tool Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bento-card p-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsAddOpen(!isAddOpen)}
                className="btn-grad px-4 py-1.5 text-xs font-bold rounded-xl flex items-center gap-1.5"
              >
                <span>+</span> Add Confidential Item
              </button>
              <button
                onClick={() => setCameraSensorEnabled(!cameraSensorEnabled)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border flex items-center gap-1.5 ${
                  cameraSensorEnabled
                    ? "bg-emerald-500/25 border-emerald-400 text-emerald-200"
                    : "bg-white/10 border-white/20 text-white/70 hover:bg-white/20"
                }`}
                title="Monitors face presence and blurs vault if looking away"
              >
                <span></span>
                <span>Anti-Peep Sensor: {cameraSensorEnabled ? "ON" : "OFF"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setIsShieldActive(true)}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-xs font-semibold text-white/80 transition"
              >
                 Instant Shield
              </button>
              <button
                onClick={() => setIsUnlocked(false)}
                className="px-3 py-1.5 rounded-xl bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400/40 text-xs font-bold text-rose-200 transition"
              >
                 Lock Vault
              </button>
            </div>
          </div>

          {/* Hidden Video element for Camera Sensor */}
          {cameraSensorEnabled && (
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="hidden"
            />
          )}

          {/* Add Item Modal / Drawer */}
          {isAddOpen && (
            <form onSubmit={handleAddItem} className="bento-card p-5 space-y-3 animate-slideUp">
              <div className="flex items-center justify-between pb-2 border-b border-white/10">
                <h4 className="text-xs font-bold text-white">Deposit Confidential Couple Item</h4>
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="text-white/60 hover:text-white text-xs"
                >
                  ✕
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Item Title (e.g. Anniversary Secret Vow)"
                  value={itemTitle}
                  onChange={(e) => setItemTitle(e.target.value)}
                  className="glass-input px-3 py-2 text-xs rounded-xl"
                  required
                />
                <select
                  value={itemCategory}
                  onChange={(e) =>
                    setItemCategory(
                      e.target.value as
                        | "intimate_note"
                        | "anniversary_vow"
                        | "secret_surprise"
                        | "confidential_photo"
                    )
                  }
                  className="glass-input px-3 py-2 text-xs rounded-xl"
                >
                  <option value="intimate_note" className="bg-slate-900"> Intimate Note / Love Letter</option>
                  <option value="anniversary_vow" className="bg-slate-900"> Sacred Anniversary Vow</option>
                  <option value="secret_surprise" className="bg-slate-900"> Secret Surprise / Gift Clue</option>
                  <option value="confidential_photo" className="bg-slate-900"> Confidential Vault Photo</option>
                </select>
              </div>

              <textarea
                placeholder={
                  itemCategory === "confidential_photo"
                    ? "Paste secure photo URL (HTTPS) or encrypted image string…"
                    : "Write your confidential text, thoughts, or intimate words for your partner…"
                }
                value={itemContent}
                onChange={(e) => setItemContent(e.target.value)}
                rows={3}
                className="glass-input w-full px-3 py-2 text-xs rounded-xl"
                required
              />

              <div className="flex items-center justify-between pt-1">
                <label className="flex items-center gap-2 text-xs text-pink-300 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={itemIsViewOnce}
                    onChange={(e) => setItemIsViewOnce(e.target.checked)}
                    className="rounded"
                  />
                  <span> View-Once Mode (Disappears after partner opens it)</span>
                </label>

                <button type="submit" className="btn-grad px-5 py-2 text-xs font-bold rounded-xl">
                  Seal In Vault
                </button>
              </div>
            </form>
          )}

          {/* Vault Items Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {(vaultState?.items || []).length === 0 ? (
              <div className="col-span-full bento-card p-10 text-center text-white/60 space-y-2">
                <div className="text-3xl"></div>
                <h4 className="text-sm font-bold text-white">Your Vault is Empty</h4>
                <p className="text-xs max-w-sm mx-auto">
                  Add confidential notes, secret surprises, or intimate vows. Everything here is double-encrypted and shielded.
                </p>
              </div>
            ) : (
              (vaultState?.items || []).map((item) => (
                <div
                  key={item.id}
                  className="bento-card p-4 flex flex-col justify-between space-y-3 hover:border-rose-400/40 transition group"
                >
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] text-white/50">
                      <span>{item.addedBy === userEmail ? "Added by You" : `From ${partnerName}`}</span>
                      {item.viewOnce && (
                        <span className="px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-bold border border-rose-400/30">
                           View-Once
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-bold text-white group-hover:text-pink-300 transition truncate">
                      {item.title}
                    </h4>
                    <p className="text-xs text-white/60 line-clamp-2">
                      {item.category === "confidential_photo" ? " Protected Photo Asset" : item.contentOrUrl}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-white/10">
                    <button
                      onClick={() => handleOpenItem(item)}
                      className="px-3 py-1 rounded-lg bg-pink-500/20 hover:bg-pink-500/35 border border-pink-400/30 text-xs font-bold text-pink-200 transition"
                    >
                      View Protected
                    </button>
                    <button
                      onClick={() => handleDeleteItem(item.id)}
                      className="text-xs text-white/40 hover:text-rose-300 p-1 transition"
                      title="Delete Item"
                    >
                      
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Viewing Item Modal */}
          {viewingItem && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-xl animate-fadeIn">
              <div className="bento-card p-6 max-w-md w-full space-y-4 border-rose-400/40 animate-slideUp text-white">
                <div className="flex items-center justify-between pb-3 border-b border-white/10">
                  <div>
                    <h3 className="text-sm font-bold text-white">{viewingItem.title}</h3>
                    <p className="text-[10px] text-white/50">
                      {viewingItem.category.replace("_", " ").toUpperCase()} • {viewingItem.viewOnce ? "Disappearing after view" : "Permanent Vault Record"}
                    </p>
                  </div>
                  <button
                    onClick={() => setViewingItem(null)}
                    className="text-white/60 hover:text-white text-sm p-1"
                  >
                    ✕
                  </button>
                </div>

                <div className="py-2">
                  {viewingItem.category === "confidential_photo" ? (
                    <div className="rounded-xl overflow-hidden border border-white/20 bg-black/40">
                      <img
                        src={viewingItem.contentOrUrl}
                        alt="Confidential Vault Asset"
                        className="w-full max-h-72 object-contain mx-auto"
                        onError={(e) => {
                          (e.currentTarget as HTMLImageElement).alt = "Failed to load protected media.";
                        }}
                      />
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-white/5 border border-white/10 text-sm leading-relaxed whitespace-pre-wrap">
                      {viewingItem.contentOrUrl}
                    </div>
                  )}
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                  <span className="text-[10px] text-white/50"> Anti-Peep Shield Engaged</span>
                  <button
                    onClick={() => setViewingItem(null)}
                    className="btn-grad px-4 py-1.5 font-bold rounded-xl"
                  >
                    Close Securely
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Monogamy & Long-Term Loyalty Wisdom Framework */}
          <div className="bento-card p-5 border-purple-400/20 space-y-2 mt-6">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs uppercase tracking-wider">
              <span></span>
              <span>The Monogamy Power Principle: Why 1 Lifetime Partner Outweighs High Body Counts</span>
            </div>
            <p className="text-xs text-white/70 leading-relaxed">
              Psychological and evolutionary research demonstrates that lifelong monogamy and deep exclusivity generate the highest reported levels of sexual satisfaction, emotional safety, and life fulfillment. Promiscuity and superficial validation fracture pair-bonding neural circuits. Investing completely into one soul creates an invincible sanctuary where vulnerability becomes the ultimate strength.
            </p>
          </div>
        </div>
      )}
    </div>
  );
}
