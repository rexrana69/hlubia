"use client";

import React, { useMemo, useState } from "react";
import { Trash2 } from "lucide-react";
import {
  CREATOR_EMAIL,
  MOOD_THEMES,
  digitalRoot,
  normalizeBrokenEnglish,
  numerologyAdvice,
  relationshipInsights,
  todayNumber,
  type MoodKey,
} from "@/lib/soren-core";
import { encodeEmail } from "@/lib/firebase-client";
import {
  isInvited,
  joinInviteCode,
  paymentsOn,
  saveCouple,
  saveUser,
  setupCoupleListener,
  type CoupleData,
  type LinkItem,
  type Msg,
  type User,
} from "@/lib/store";
import { luxConfirm, toast } from "@/components/LuxDialogs";

export function TodosTab({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [t, setT] = useState("");
  const add = () => {
    if (!t.trim()) return;
    void persist({
      ...data,
      todos: [{ id: String(Date.now()), text: t.trim(), done: false, by: me.email, ts: Date.now() }, ...data.todos],
    });
    setT("");
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Shared Tasks</h2>
      <div className="flex gap-2">
        <input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add task… e.g. Plan date night" className="glass-input flex-1 px-3 py-2 text-sm" />
        <button type="button" onClick={add} className="btn-grad px-4 text-sm font-semibold cursor-pointer">Add</button>
      </div>
      <div className="space-y-1.5">
        {data.todos.map((x) => (
          <div key={x.id} className="flex items-center gap-2.5 bg-[#0A0714]/45 border border-white/[0.08] rounded-xl px-3 py-2 text-sm text-[#F6EFE6]">
            <input type="checkbox" checked={x.done} onChange={() => void persist({ ...data, todos: data.todos.map((y) => (y.id === x.id ? { ...y, done: !y.done } : y)) })} />
            <span className={x.done ? "line-through opacity-45" : ""}>{x.text}</span>
            <span className="text-[10px] opacity-45 ml-auto">{x.by.split("@")[0]}</span>
            <button type="button" onClick={() => void persist({ ...data, todos: data.todos.filter((y) => y.id !== x.id) })} className="text-[#C4786A] hover:brightness-125 cursor-pointer" aria-label={`Delete ${x.text}`}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        ))}
        {data.todos.length === 0 && <p className="text-xs text-[#F6EFE6]/55">No tasks yet.</p>}
      </div>
    </div>
  );
}

export function DiaryTab({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [title, setTitle] = useState("");
  const [txt, setTxt] = useState("");
  const add = () => {
    if (!txt.trim()) return;
    void persist({
      ...data,
      diary: [{ id: String(Date.now()), title: title || "Untitled", text: txt, by: me.email, ts: Date.now() }, ...data.diary],
    });
    setTitle("");
    setTxt("");
    toast("Diary entry saved");
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Shared Diary</h2>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="glass-input w-full px-3 py-2 text-sm" />
      <textarea value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Today we…" rows={3} className="glass-input w-full px-3 py-2 text-sm" />
      <button type="button" onClick={add} className="btn-grad px-4 py-2 text-sm font-semibold cursor-pointer">Save entry</button>
      <div className="space-y-2.5 mt-3">
        {data.diary.map((d) => (
          <div key={d.id} className="bg-[#0A0714]/45 border border-white/[0.08] rounded-xl p-3.5 text-sm text-[#F6EFE6]">
            <div className="font-semibold text-[#F3D7A1] flex flex-wrap items-center justify-between gap-2">
              <span>{d.title}</span>
              <span className="text-[10px] font-normal text-[#F6EFE6]/50">
                {d.by.split("@")[0]} · {new Date(d.ts).toLocaleString()}
              </span>
            </div>
            <div className="whitespace-pre-wrap text-xs text-[#F6EFE6]/85 mt-1.5 leading-relaxed">{d.text}</div>
            <button type="button" onClick={() => void persist({ ...data, diary: data.diary.filter((x) => x.id !== d.id) })} className="text-[11px] text-[#C4786A] hover:underline mt-2 cursor-pointer">
              Delete
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

export function MoodTab({
  me,
  setMe,
  data,
  persist,
  aiMood,
}: {
  me: User;
  setMe: (u: User) => void;
  data: CoupleData;
  persist: (d: CoupleData) => Promise<void>;
  aiMood: { mood: MoodKey; confidence: number };
}) {
  const setManual = (m: MoodKey) => {
    const u = { ...me, manualMood: m };
    setMe(u);
    void saveUser(u);
    void persist({ ...data, moods: { ...data.moods, [encodeEmail(me.email)]: m } });
    toast(`Mood updated: ${MOOD_THEMES[m].label}`);
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Mood &amp; Room Tone</h2>
      <p className="text-xs text-[#F6EFE6]/65">Pick your mood. Local AI reads recent chat tone and blends softly — your pick is never overridden.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(MOOD_THEMES) as MoodKey[]).map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => setManual(k)}
            className={`rounded-xl p-3 text-xs font-semibold text-[#F6EFE6] border transition cursor-pointer ${
              me.manualMood === k ? "border-[#F3D7A1]" : "border-white/[0.1]"
            }`}
            style={{ background: MOOD_THEMES[k].bg }}
          >
            {MOOD_THEMES[k].label}
            <div className="font-normal text-[10px] opacity-75 mt-0.5">{MOOD_THEMES[k].effect}</div>
          </button>
        ))}
      </div>
      <div className="rounded-xl bg-[#0A0714]/45 border border-white/[0.08] p-3 text-xs space-y-1 text-[#F6EFE6]/85">
        <div>You: <b>{MOOD_THEMES[(me.manualMood as MoodKey) || "loving"].label}</b></div>
        <div>Partner: <b>{data.moods[encodeEmail(me.partnerEmail ?? "")] ? MOOD_THEMES[data.moods[encodeEmail(me.partnerEmail ?? "")] as MoodKey]?.label : "—"}</b></div>
        <div>Room tone from chat: <b>{MOOD_THEMES[aiMood.mood].label}</b> ({Math.round(aiMood.confidence * 100)}%)</div>
      </div>
    </div>
  );
}

export function LinksTab({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [url, setUrl] = useState("");
  const [note, setNote] = useState("");
  const [src, setSrc] = useState("Other");
  const add = () => {
    if (!url.trim()) return;
    const l: LinkItem = { id: String(Date.now()), url: url.trim(), note, by: me.email, ts: Date.now(), source: src };
    void persist({ ...data, links: [l, ...data.links] });
    setUrl("");
    setNote("");
    toast("Link shared");
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Saved Links</h2>
      <div className="flex flex-col sm:flex-row gap-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="glass-input flex-1 px-3 py-2 text-sm" />
        <select value={src} onChange={(e) => setSrc(e.target.value)} className="px-2.5 py-2 rounded-xl text-sm">
          {["TikTok", "Instagram", "Messenger", "WhatsApp", "YouTube", "Other"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Short note…" className="glass-input w-full px-3 py-2 text-sm" />
      <button type="button" onClick={add} className="btn-grad px-4 py-2 text-sm font-semibold cursor-pointer">Share link</button>
      <div className="space-y-1.5 mt-2">
        {data.links.map((l) => (
          <div key={l.id} className="bg-[#0A0714]/45 border border-white/[0.08] rounded-xl p-2.5 text-sm flex flex-wrap gap-2 items-center text-[#F6EFE6]">
            <span className="text-[10px] bg-[#3A2148] text-[#F3D7A1] rounded px-1.5 py-0.5">{l.source}</span>
            <a href={l.url} target="_blank" rel="noopener noreferrer" className="text-[#E7A0B6] underline break-all flex-1 text-xs">{l.url}</a>
            <span className="text-xs text-[#F6EFE6]/55">{l.note} · {l.by.split("@")[0]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

export function InsightsTab({ data, me }: { data: CoupleData; me: User }) {
  const ins = useMemo(() => relationshipInsights(data.msgs.map((m) => ({ from: m.from, text: m.text }))), [data.msgs]);
  const [q, setQ] = useState("");
  const [ans, setAns] = useState<string[]>([]);
  const ask = () => {
    if (!q.trim()) return;
    const { normalized } = normalizeBrokenEnglish(q);
    const low = (q + " " + normalized).toLowerCase();
    let a = "";
    if (low.includes("miss") || low.includes("lack") || low.includes("problem")) a = `What's missing: ${ins.missing.join(" ")}`;
    else if (low.includes("sex") || low.includes("travel")) a = `Check Numerology tab — age-gated advice applies (your age: ${me.age}).`;
    else if (low.includes("fight") || low.includes("angry")) a = "Try Repair Mode in Chat: 10-min pause, then write what you felt, need, and one step forward.";
    else if (low.includes("date") || low.includes("plan")) a = "Pin one low-cost shared plan this week inside Calendar or Map.";
    else if (low.includes("mood") || low.includes("theme") || low.includes("color")) a = "Theme blends your manual mood and local chat tone over the last ~15 messages.";
    else a = `Hlubia Insights (on-device): ${ins.summary} Try asking "what is missing?" or "we fought, what now?".`;
    setAns([`You: ${q}`, `Hlubia: ${a}`, ...ans]);
    setQ("");
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Relationship Insights</h2>
      <div className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 text-xs space-y-2 text-[#F6EFE6]">
        <div className="font-semibold text-sm text-[#F3D7A1] tabular-nums">Bond score: {ins.score}/100</div>
        <div className="text-[#F6EFE6]/75">{ins.summary}</div>
        <div><b className="text-[#E7A0B6]">What&apos;s missing:</b><ul className="list-disc ml-4 mt-1 space-y-0.5">{ins.missing.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
        <div><b className="text-[#F3D7A1]">Do more:</b><ul className="list-disc ml-4 mt-1 space-y-0.5">{ins.doMore.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
      </div>
      <div className="flex gap-2">
        <input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} placeholder="Ask Hlubia…" className="glass-input flex-1 px-3 py-2 text-sm" />
        <button type="button" onClick={ask} className="btn-grad px-4 text-sm font-semibold cursor-pointer">Ask</button>
      </div>
      <div className="space-y-1.5 text-xs">
        {ans.map((a, i) => (
          <div key={i} className={`rounded-xl p-2.5 border border-white/[0.08] ${a.startsWith("You:") ? "bg-[#0A0714]/45" : "bg-[#3A2148]/55 text-[#F6EFE6]"}`}>{a}</div>
        ))}
      </div>
    </div>
  );
}

export function NumerologyTab({ me }: { me: User }) {
  const bd = new Date(me.realBirthday);
  const n = todayNumber(bd.getDate() || 6, (bd.getMonth() || 5) + 1);
  const adv = numerologyAdvice(digitalRoot(n), me.age);
  const [showAlert, setShowAlert] = useState(false);
  const [msg, setMsg] = useState("");
  const [talk, setTalk] = useState("");

  const checkSexTalk = (t: string) => {
    if (me.age < 21 && /sex|bed|kiss you hard|come over night/i.test(t)) {
      setMsg("Under-21 guardrail: keeping conversations focused on trust, shared goals, and pacing.");
      setShowAlert(true);
    } else {
      toast("Tone check looks steady.");
    }
  };

  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Daily Numerology &amp; Timing</h2>
      <p className="text-[11px] text-[#F6EFE6]/60">Current year + birth day + birth month → digital root (keeps Master 11 / 22 / 33).</p>
      <div className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 text-sm space-y-2 text-[#F6EFE6]">
        <div>Birthday: <b>{me.realBirthday}</b> (age {me.age}) · Personal number: <b className="text-lg text-[#F3D7A1] tabular-nums">{n}</b> · <b>{adv.mode}</b></div>
        <ul className="list-disc ml-4 text-xs space-y-0.5 text-[#F6EFE6]/80">{adv.advice.map((a, i) => <li key={i}>{a}</li>)}</ul>
        <div className="pt-2 border-t border-white/[0.08] text-xs space-y-1">
          <div><b className="text-[#F3D7A1]">Money &amp; Growth Move:</b> {adv.moneyMove}</div>
          <div><b className="text-[#C4786A]">Avoid today:</b> {adv.avoid}</div>
        </div>
      </div>
      <div className="text-xs space-y-1.5">
        <div className="font-medium text-[#F6EFE6]/85">Partner-talk pacing check (under-21 guard)</div>
        <div className="flex gap-2">
          <input value={talk} onChange={(e) => setTalk(e.target.value)} placeholder="Check a draft message…" className="glass-input flex-1 px-3 py-2" />
          <button type="button" onClick={() => checkSexTalk(talk)} className="tabpill px-3.5 font-medium cursor-pointer">Check</button>
        </div>
      </div>
      {showAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/80 backdrop-blur-sm" onClick={() => setShowAlert(false)}>
          <div className="bg-[#171233] text-[#F6EFE6] rounded-2xl p-6 max-w-sm text-center border border-[#F3D7A1]/35" onClick={(e) => e.stopPropagation()}>
            <div className="font-serif text-xl text-[#F3D7A1]">Pacing Notice</div>
            <p className="text-xs mt-2 text-[#F6EFE6]/80 leading-relaxed">{msg}</p>
            <button type="button" onClick={() => setShowAlert(false)} className="mt-4 bg-[#E7A0B6] text-[#0A0714] rounded-xl px-4 py-2 font-semibold text-xs cursor-pointer">Understood</button>
          </div>
        </div>
      )}
    </div>
  );
}

export function SocialImportTab({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [txt, setTxt] = useState("");
  const [done, setDone] = useState("");
  const go = () => {
    if (!txt.trim()) return;
    const lines = txt.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 30);
    const msgs: Msg[] = lines.map((l, i) => {
      const { normalized } = normalizeBrokenEnglish(l.replace(/^(him|her|me|you):/i, "").trim());
      return { id: `${Date.now()}-${i}`, from: me.email, text: l, norm: normalized !== l ? normalized : undefined, ts: Date.now() + i };
    });
    void persist({ ...data, msgs: [...data.msgs, ...msgs] });
    setDone(`Imported ${msgs.length} lines into your Hlubia chat.`);
    setTxt("");
    toast(`Imported ${msgs.length} messages`);
  };
  return (
    <div className="space-y-3">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Import Chat Lines</h2>
      <p className="text-xs text-[#F6EFE6]/65">Paste up to 30 lines from TikTok, Instagram, Messenger, or WhatsApp.</p>
      <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={5} placeholder={"Paste chat lines…\njanu timilai dherai maya garchu\ntum bahut cute ho"} className="glass-input w-full p-3 text-sm" />
      <button type="button" onClick={go} className="btn-grad px-4 py-2 text-sm font-semibold cursor-pointer">Import into chat</button>
      {done && <p className="text-xs text-emerald-300">{done}</p>}
    </div>
  );
}

export function CoupleLinkTab({ me, setMe, data, onRefresh }: { me: User; setMe: (u: User) => void; data: CoupleData; onRefresh: () => void }) {
  const [join, setJoin] = useState("");
  const [linking, setLinking] = useState(false);

  const unlink = async () => {
    const ok = await luxConfirm("Unlink partner? Your lifetime payment stays yours — relink anytime without paying again.");
    if (!ok) return;
    const u: User = { ...me, partnerEmail: null, partnerUid: null };
    await saveUser(u);
    setMe(u);
    toast("Partner unlinked. Lifetime access preserved.");
    onRefresh();
  };

  const linkWith = async () => {
    if (!join.trim()) return;
    if (paymentsOn() && me.email.toLowerCase() !== CREATOR_EMAIL && !isInvited(me.email) && !me.paid) {
      toast("One-time lifetime payment required (Profile & Plan tab).", "warn");
      return;
    }
    setLinking(true);
    try {
      const rec = await joinInviteCode(join, me);
      const u: User = {
        ...me,
        partnerEmail: rec.ownerEmail,
        partnerUid: rec.ownerUid,
        coupleCode: rec.code,
        linkCount: me.linkCount + 1,
      };
      await saveUser(u);
      setMe(u);
      setupCoupleListener(rec.code);
      setJoin("");
      toast(`Linked with ${rec.ownerEmail}`);
      onRefresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Could not link invite code.", "warn");
    } finally {
      setLinking(false);
    }
  };

  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ code: me.coupleCode, data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hlubia-${me.coupleCode}.json`;
    a.click();
    toast("Backup exported");
  };

  const importJSON = (file: File) => {
    file.text().then((t) => {
      try {
        const j = JSON.parse(t) as { data: CoupleData };
        void saveCouple(me.coupleCode, j.data);
        onRefresh();
        toast("Backup restored!");
      } catch {
        toast("Invalid backup JSON file.", "warn");
      }
    });
  };

  return (
    <div className="space-y-4 text-sm text-[#F6EFE6]">
      <h2 className="font-serif text-2xl text-[#F3D7A1]">Invite &amp; Room Link</h2>
      <div className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-1.5">
        <div>
          Your room code: <b className="font-mono text-base text-[#F3D7A1]">{me.coupleCode}</b>{" "}
          <button
            type="button"
            onClick={() => {
              navigator.clipboard?.writeText(me.coupleCode);
              toast("Room code copied");
            }}
            className="text-xs bg-white/[0.08] rounded-lg px-2.5 py-0.5 ml-1 cursor-pointer"
          >
            Copy
          </button>
        </div>
        <div className="text-xs text-[#F6EFE6]/75">Partner: <b>{me.partnerEmail ?? "solo — waiting for your person"}</b></div>
        <div className="text-xs text-[#F6EFE6]/60">Links used: {me.linkCount} · Lifetime active: {me.paid ? "Yes" : "Pending"}</div>
      </div>

      <div className="flex gap-2">
        <input value={join} onChange={(e) => setJoin(e.target.value)} placeholder="Paste partner code (HLUBIA-XXXXX)" className="glass-input flex-1 px-3 py-2 text-xs" />
        <button type="button" disabled={linking} onClick={() => void linkWith()} className="btn-grad px-4 text-xs font-semibold cursor-pointer disabled:opacity-50">
          {linking ? "Linking..." : "Link"}
        </button>
      </div>

      <button type="button" onClick={() => void unlink()} className="bg-[#C4786A]/25 border border-[#C4786A]/45 text-[#F6EFE6] rounded-xl px-4 py-2 text-xs font-medium cursor-pointer">
        Unlink partner (keeps lifetime access)
      </button>

      <div className="rounded-2xl bg-[#0A0714]/45 border border-white/[0.08] p-4 space-y-2">
        <div className="font-semibold text-xs text-[#F3D7A1]">Offline Backup &amp; Export</div>
        <p className="text-[11px] text-[#F6EFE6]/65">Realtime sync is active when online; edits queue offline and flush when reconnected. Export JSON anytime for a personal copy.</p>
        <div className="flex gap-2">
          <button type="button" onClick={exportJSON} className="text-xs bg-[#3A2148] border border-white/[0.1] rounded-lg px-3 py-1.5 cursor-pointer">Export JSON</button>
          <label className="text-xs bg-white/[0.06] border border-white/[0.1] rounded-lg px-3 py-1.5 cursor-pointer">
            Import JSON
            <input type="file" className="hidden" accept=".json" onChange={(e) => e.target.files?.[0] && importJSON(e.target.files[0])} />
          </label>
        </div>
      </div>
    </div>
  );
}
