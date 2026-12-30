"use client";

import React, { useEffect } from "react";
import { X } from "lucide-react";
import type { ComponentType } from "react";

export type LauncherTabDef<T extends string = string> = {
  k: T;
  label: string;
  group: "core" | "spark" | "life" | "more";
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
};

export default function LauncherSheet<T extends string>({
  isOpen,
  onClose,
  sections,
  tabs,
  activeTab,
  isAdminAllowed,
  onSelect,
}: {
  isOpen: boolean;
  onClose: () => void;
  sections: { title: string; keys: T[] }[];
  tabs: LauncherTabDef<T>[];
  activeTab: T;
  isAdminAllowed: boolean;
  onSelect: (tab: T) => void;
}) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 bg-[#0A0714]/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Hlubia Launcher"
    >
      <div
        className="w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl bg-[#171233] border border-white/[0.08] p-5 pb-8 space-y-5 max-h-[82vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
          <div>
            <span className="font-serif text-xl text-[#F3D7A1]">Hlubia Launcher</span>
            <p className="text-[11px] text-[#F6EFE6]/55 mt-0.5">Everything in your space, neatly grouped.</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-[#F6EFE6]/70 flex items-center justify-center cursor-pointer"
            aria-label="Close launcher"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {sections.map((sec) => {
          const items = sec.keys
            .map((key) => tabs.find((t) => t.k === key))
            .filter((t): t is LauncherTabDef<T> => Boolean(t && (t.k !== "admin" || isAdminAllowed)));
          if (items.length === 0) return null;
          return (
            <div key={sec.title} className="space-y-2">
              <div className="text-[11px] uppercase tracking-[0.14em] text-[#F3D7A1]/70 font-medium">
                {sec.title}
              </div>
              <div className="grid grid-cols-3 gap-2">
                {items.map((t) => (
                  <button
                    key={t.k}
                    type="button"
                    onClick={() => {
                      onSelect(t.k);
                      onClose();
                    }}
                    className={`p-3 rounded-xl border text-center text-[11px] font-medium flex flex-col items-center gap-1.5 transition cursor-pointer ${
                      activeTab === t.k
                        ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1]"
                        : "bg-[#0A0714]/45 border-white/[0.07] text-[#F6EFE6]/75 hover:border-white/[0.16]"
                    }`}
                  >
                    <t.icon className="w-4 h-4" strokeWidth={1.5} />
                    <span>{t.label}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
