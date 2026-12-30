"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  BadgeCheck,
  Flame,
  Frown,
  Heart,
  HeartHandshake,
  MessageSquare,
  Shield,
  Skull,
  Smile,
  Sparkles,
  Zap,
} from "lucide-react";
import { normalizeBrokenEnglish } from "@/lib/soren-core";
import type { CoupleData, Msg, User } from "@/lib/store";
import DailyCheckInCard from "@/components/hub/DailyCheckInCard";
import RepairModeModal from "@/components/hub/RepairModeModal";

const CHAT_REACTIONS = ["❤️", "🔥", "😂", "😭", "💀", "✨", "🥺", "💯"];

function ReactionIcon({ r, className = "w-3.5 h-3.5" }: { r: string; className?: string }) {
  switch (r) {
    case "❤️":
      return <Heart className={className} strokeWidth={1.6} />;
    case "🔥":
      return <Flame className={className} strokeWidth={1.6} />;
    case "😂":
      return <Smile className={className} strokeWidth={1.6} />;
    case "😭":
      return <Frown className={className} strokeWidth={1.6} />;
    case "💀":
      return <Skull className={className} strokeWidth={1.6} />;
    case "✨":
      return <Sparkles className={className} strokeWidth={1.6} />;
    case "🥺":
      return <HeartHandshake className={className} strokeWidth={1.6} />;
    case "💯":
      return <BadgeCheck className={className} strokeWidth={1.6} />;
    default:
      return <Heart className={className} strokeWidth={1.6} />;
  }
}

function BrokenHint({ text }: { text: string }) {
  if (!text) return null;
  const { normalized, detected } = normalizeBrokenEnglish(text);
  if (!detected.length) return null;
  return (
    <div className="text-[11px] text-[#F3D7A1] bg-[#3A2148]/60 border border-white/[0.08] rounded-xl px-3 py-1.5 mt-2">
      Detected mix: {detected.join(", ")} → “{normalized}”
    </div>
  );
}

export default function ChatTab({
  me,
  setMe,
  data,
  persist,
  onSendPulse,
}: {
  me: User;
  setMe: (u: User) => void;
  data: CoupleData;
  persist: (d: CoupleData) => Promise<void>;
  onSendPulse: () => void;
}) {
  const [text, setText] = useState("");
  const [repairOpen, setRepairOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    box.current?.scrollTo({ top: box.current.scrollHeight });
  }, [data.msgs.length]);

  const send = () => {
    if (!text.trim()) return;
    const { normalized } = normalizeBrokenEnglish(text.trim());
    const m: Msg = {
      id: String(Date.now()),
      from: me.email,
      text: text.trim(),
      norm: normalized !== text.trim() ? normalized : undefined,
      ts: Date.now(),
      likes: [],
      reactions: {},
    };
    void persist({ ...data, msgs: [...data.msgs, m] });
    setText("");
  };

  const react = (msgId: string, emoji: string) => {
    const msgs = data.msgs.map((m) => {
      if (m.id !== msgId) return m;
      const current = { ...(m.reactions || {}) };
      const users = current[emoji] || [];
      if (users.includes(me.email)) {
        current[emoji] = users.filter((e) => e !== me.email);
        if (current[emoji].length === 0) delete current[emoji];
      } else {
        current[emoji] = [...users, me.email];
      }
      return { ...m, reactions: current };
    });
    void persist({ ...data, msgs });
  };

  const handleSaveResolution = async (resolutionText: string) => {
    const entry = {
      id: `rep_${Date.now()}`,
      title: `Repair Note · ${new Date().toLocaleDateString()}`,
      text: resolutionText,
      by: me.email,
      ts: Date.now(),
    };
    await persist({ ...data, diary: [entry, ...(data.diary || [])] });
  };

  return (
    <div>
      <DailyCheckInCard
        me={me}
        setMe={setMe}
        data={data}
        persist={persist}
        onSendPulse={onSendPulse}
      />

      <div className="flex flex-wrap items-center justify-between gap-2 mb-2.5">
        <h2 className="font-semibold text-[#F6EFE6] text-base flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#F3D7A1]" strokeWidth={1.5} />
          Private Room Chat
        </h2>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setRepairOpen(true)}
            className="text-[11px] text-[#F6EFE6]/75 hover:text-[#F3D7A1] px-2.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.08] flex items-center gap-1 transition cursor-pointer"
          >
            <Shield className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.6} />
            Repair Mode
          </button>
          <span className="text-[10px] text-emerald-300 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 flex items-center gap-1">
            <Zap className="w-3 h-3" strokeWidth={1.5} /> Live
          </span>
        </div>
      </div>

      <div ref={box} className="h-84 overflow-y-auto space-y-3 glass-soft rounded-2xl p-4">
        {data.msgs.length === 0 && (
          <p className="text-xs text-[#F6EFE6]/65 text-center py-8">
            No messages yet. Write in your own mix — Hlubia understands Nepali, Hindi, Malay, Vietnamese, and Chinese phrases in English.
          </p>
        )}
        {data.msgs.map((m) => {
          const mine = m.from === me.email;
          const activeReactions = Object.entries(m.reactions || {}).filter(([, u]) => u.length > 0);
          return (
            <div
              key={m.id}
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm shadow-lg group relative ${
                mine ? "ml-auto bubble-me" : "bubble-them"
              }`}
            >
              <div className="text-[10px] opacity-75 mb-0.5">
                {mine ? "You" : m.from.split("@")[0]} ·{" "}
                {new Date(m.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
              <div className="leading-relaxed">{m.text}</div>
              {m.norm && (
                <div className="text-[11px] mt-1 opacity-80 italic">
                  → understood as: “{m.norm}”
                </div>
              )}

              {activeReactions.length > 0 && (
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  {activeReactions.map(([em, users]) => {
                    const hasMe = users.includes(me.email);
                    return (
                      <button
                        key={em}
                        type="button"
                        onClick={() => react(m.id, em)}
                        className={`text-xs px-2 py-0.5 rounded-full border transition flex items-center gap-1 cursor-pointer ${
                          hasMe
                            ? "bg-[#F3D7A1]/20 border-[#F3D7A1]/50 text-[#F3D7A1] font-semibold"
                            : "bg-black/20 border-white/10 text-white/80 hover:bg-black/40"
                        }`}
                      >
                        <ReactionIcon r={em} />
                        <span className="text-[10px]">{users.length}</span>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="opacity-0 group-hover:opacity-100 focus-within:opacity-100 transition-opacity duration-200 flex items-center gap-1 mt-2 pt-1.5 border-t border-white/10">
                <span className="text-[10px] text-white/50 mr-1">React:</span>
                {CHAT_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    type="button"
                    onClick={() => react(m.id, emoji)}
                    className="hover:scale-125 transition transform p-1 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-[#F3D7A1] cursor-pointer"
                    title="React"
                  >
                    <ReactionIcon r={emoji} />
                  </button>
                ))}
              </div>
            </div>
          );
        })}
      </div>

      <BrokenHint text={text} />
      <div className="flex gap-2 mt-3">
        <input
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && send()}
          placeholder="Type… timilai maya garchu / tumse pyar / sayang…"
          className="glass-input flex-1 px-4 py-2.5 text-sm rounded-xl"
        />
        <button type="button" onClick={send} className="btn-grad px-6 text-sm rounded-xl font-semibold cursor-pointer">
          Send
        </button>
      </div>
      <p className="text-[11px] text-[#F6EFE6]/55 mt-2">
        Mood detection watches the last ~15 messages locally — never flips on one word, never leaves your device.
      </p>

      <RepairModeModal
        isOpen={repairOpen}
        onClose={() => setRepairOpen(false)}
        onSaveResolution={handleSaveResolution}
      />
    </div>
  );
}
