"use client";
import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface LuxuryOption<T extends string> {
  value: T;
  label: string;
  icon?: React.ReactNode;
}

interface LuxurySelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: LuxuryOption<T>[];
  className?: string;
}

export default function LuxurySelect<T extends string>({
  value,
  onChange,
  options,
  className = "",
}: LuxurySelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const active = options.find((o) => o.value === value) || options[0];

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  return (
    <div ref={rootRef} className={`relative ${className}`}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`w-full flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl text-xs font-medium transition border ${
          open
            ? "bg-[#DFC49D]/12 border-[#DFC49D]/45 text-[#F7E8D0]"
            : "bg-white/[0.04] border-white/12 text-zinc-200 hover:border-white/25"
        }`}
      >
        <span className="flex items-center gap-2 truncate">
          {active?.icon && <span className="text-[#DFC49D] shrink-0">{active.icon}</span>}
          <span className="truncate">{active?.label}</span>
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-zinc-400 shrink-0 transition-transform ${open ? "rotate-180 text-[#DFC49D]" : ""}`}
        />
      </button>

      {open && (
        <div className="absolute left-0 right-0 mt-1.5 z-50 rounded-2xl bg-[#111118]/98 backdrop-blur-2xl border border-white/12 shadow-[0_24px_50px_rgba(0,0,0,0.8)] p-1.5 space-y-0.5 min-w-[190px]">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-xs text-left transition ${
                  selected
                    ? "bg-[#DFC49D]/15 text-[#F7E8D0] font-semibold"
                    : "text-zinc-300 hover:bg-white/[0.05] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  {opt.icon && (
                    <span className={selected ? "text-[#DFC49D]" : "text-zinc-400"}>{opt.icon}</span>
                  )}
                  <span className="truncate">{opt.label}</span>
                </span>
                {selected && <Check className="w-3.5 h-3.5 text-[#DFC49D] shrink-0" />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
