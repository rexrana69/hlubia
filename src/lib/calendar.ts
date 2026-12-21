// Soren calendar engine — real dates underneath the 13x28 fantasy grid,
// plus recurrence, reminders, .ics interop and the no-fap streak tracker.

export const CELLS_PER_MONTH = 28;
export const MONTHS = 13;
export const YEAR_CELLS = CELLS_PER_MONTH * MONTHS; // 364

export const pad = (n: number) => String(n).padStart(2, "0");
export const dateKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const parseKey = (k: string) => {
  const [y, m, d] = k.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
};
export const addDays = (d: Date, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
};
export const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate());
export const todayKey = () => dateKey(new Date());

// ---- map a 13x28 grid cell to a real date ----
// The Soren year starts on the user's birthday month (1st) so their birthday
// always lands on a meaningful cell.
export function cellToDate(mIdx: number, day: number, birthDate: Date): Date {
  const ordinal = mIdx * CELLS_PER_MONTH + (day - 1); // 0..363
  const anchorMonth = birthDate.getMonth();
  const anchorYear = new Date().getFullYear();
  const anchor = new Date(anchorYear, anchorMonth, 1);
  return addDays(anchor, ordinal);
}

export function dateToCell(date: Date, birthDate: Date): { m: number; d: number } {
  const anchorMonth = birthDate.getMonth();
  const anchorYear = new Date().getFullYear();
  const anchor = new Date(anchorYear, anchorMonth, 1);
  const diff = Math.round(
    (startOfDay(date).getTime() - anchor.getTime()) / 86400000
  );
  const ordinal = ((diff % YEAR_CELLS) + YEAR_CELLS) % YEAR_CELLS;
  return { m: Math.floor(ordinal / CELLS_PER_MONTH), d: (ordinal % CELLS_PER_MONTH) + 1 };
}

// ---- events ----
export type EventCategory = "date" | "plan" | "festival" | "birthday" | "task" | "other";
export type Recurrence = "none" | "daily" | "weekly" | "monthly" | "yearly";

export type EventItem = {
  id: string;
  title: string;
  notes?: string;
  date: string;        // YYYY-MM-DD
  time?: string;       // HH:MM (24h)
  durationMin?: number;
  endDate?: string;    // for multi-day spans
  cat: EventCategory;
  recur: Recurrence;
  reminder?: boolean;  // browser notification
  done?: boolean;
  by?: string;
};

export const CATEGORIES: { k: EventCategory; label: string; emoji: string; color: string }[] = [
  { k: "date", label: "Date", emoji: "💑", color: "#f472b6" },
  { k: "plan", label: "Plan", emoji: "🗓️", color: "#a78bfa" },
  { k: "festival", label: "Festival", emoji: "🎉", color: "#fb923c" },
  { k: "birthday", label: "Birthday", emoji: "🎂", color: "#facc15" },
  { k: "task", label: "Task", emoji: "✅", color: "#34d399" },
  { k: "other", label: "Other", emoji: "📌", color: "#60a5fa" },
];
export const catMeta = (k: EventCategory) => CATEGORIES.find((c) => c.k === k) ?? CATEGORIES[5];

export function occursOn(ev: EventItem, key: string): boolean {
  const end = ev.endDate && ev.endDate > ev.date ? ev.endDate : ev.date;
  if (key < ev.date || key > end) return false;
  if (ev.recur === "none" || key === ev.date) return true;
  const start = parseKey(ev.date);
  const cur = parseKey(key);
  const diffDays = Math.round((cur.getTime() - start.getTime()) / 86400000);
  switch (ev.recur) {
    case "daily": return true;
    case "weekly": return diffDays % 7 === 0;
    case "monthly": return cur.getDate() === start.getDate();
    case "yearly": return cur.getDate() === start.getDate() && cur.getMonth() === start.getMonth();
    default: return false;
  }
}

export function eventsOnDay(events: EventItem[], key: string): EventItem[] {
  return events.filter((e) => occursOn(e, key)).sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"));
}

export function upcoming(events: EventItem[], days = 30): EventItem[] {
  const out: { ev: EventItem; key: string }[] = [];
  const start = startOfDay(new Date());
  for (let i = 0; i < days; i++) {
    const k = dateKey(addDays(start, i));
    for (const ev of events) if (occursOn(ev, k)) out.push({ ev, key: k });
  }
  return out.sort((a, b) => ((a.ev.time || "99:99") + a.key).localeCompare((b.ev.time || "99:99") + b.key))
    .map((x) => x.ev);
}

// ---- .ics export / import (works with Google Calendar) ----
const icsEsc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");

export function toICS(events: EventItem[], calName = "Soren"): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, "").split(".")[0] + "Z";
  const lines = [
    "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Soren//Couple Calendar//EN",
    `X-WR-CALNAME:${icsEsc(calName)}`, "CALSCALE:GREGORIAN",
  ];
  for (const e of events) {
    const [y, m, d] = e.date.split("-").map(Number);
    const dur = Math.max(5, e.durationMin || 60);
    const [hh, mm] = (e.time || "09:00").split(":").map(Number);
    const dt = new Date(y, m - 1, d, hh, mm);
    const end = new Date(dt.getTime() + dur * 60000);
    lines.push(
      "BEGIN:VEVENT",
      `UID:${e.id}@soren`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${dateKey(dt).replace(/-/g, "")}T${pad(hh)}${pad(mm)}00`,
      `DTEND:${dateKey(end).replace(/-/g, "")}T${pad(end.getHours())}${pad(end.getMinutes())}00`,
      `SUMMARY:${icsEsc(e.title)}`,
      ...(e.notes ? [`DESCRIPTION:${icsEsc(e.notes)}`] : []),
      ...(e.recur !== "none"
        ? [`RRULE:FREQ=${({ daily: "DAILY", weekly: "WEEKLY", monthly: "MONTHLY", yearly: "YEARLY" } as const)[e.recur]}`]
        : []),
      "BEGIN:VALARM", "TRIGGER:-PT30M", "ACTION:DISPLAY", `DESCRIPTION:${icsEsc(e.title)}`, "END:VALARM",
      "END:VEVENT"
    );
  }
  lines.push("END:VCALENDAR");
  return lines.join("\r\n");
}

export function parseICS(text: string): EventItem[] {
  const unesc = (s: string) => s.replace(/\\n/g, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
  const out: EventItem[] = [];
  const blocks = text.split("BEGIN:VEVENT").slice(1);
  for (const b of blocks) {
    const seg = b.split("END:VEVENT")[0];
    const pick = (k: string) => {
      const line = seg.split(/\r?\n/).find((l) => l.startsWith(k));
      return line ? unesc(line.slice(line.indexOf(":") + 1)) : "";
    };
    const dstart = pick("DTSTART");
    if (!dstart) continue;
    const dmatch = dstart.match(/^(\d{4})(\d{2})(\d{2})(?:T(\d{2})(\d{2}))?/);
    if (!dmatch) continue;
    const durLine = seg.split(/\r?\n/).find((l) => l.startsWith("DURATION:")) || "";
    const durMin = durLine.includes("PT")
      ? Math.max(5, (parseInt(durLine.replace(/^DURATION:P/, ""), 10) || 60))
      : 60;
    const rrule = pick("RRULE");
    const recur: Recurrence = rrule.includes("DAILY") ? "daily"
      : rrule.includes("WEEKLY") ? "weekly"
      : rrule.includes("MONTHLY") ? "monthly"
      : rrule.includes("YEARLY") ? "yearly" : "none";
    out.push({
      id: pick("UID").split("@")[0] || `ics-${out.length}`,
      title: pick("SUMMARY") || "(no title)",
      notes: pick("DESCRIPTION") || undefined,
      date: `${dmatch[1]}-${dmatch[2]}-${dmatch[3]}`,
      time: dmatch[4] ? `${dmatch[4]}:${dmatch[5]}` : undefined,
      durationMin: durMin,
      cat: "other",
      recur,
      reminder: seg.includes("BEGIN:VALARM"),
    });
  }
  return out;
}

// ---- no-fap streak tracker (male users only) ----
export type Tracker = { start: string; logs: Record<string, "clean" | "slip">; best: number };

export function emptyTracker(): Tracker {
  return { start: todayKey(), logs: {}, best: 0 };
}

export function streakInfo(t: Tracker): { current: number; best: number; total: number; relapses: number } {
  const start = parseKey(t.start);
  const today = startOfDay(new Date());
  const span = Math.max(0, Math.round((today.getTime() - start.getTime()) / 86400000) + 1);
  let current = 0;
  let relapses = 0;
  for (let i = 0; i < span; i++) {
    const k = dateKey(addDays(start, i));
    const s = t.logs[k];
    if (s === "slip") { relapses++; if (i < span - 1) current = 0; }
    else current++;
  }
  const best = Math.max(t.best || 0, current);
  const total = Object.values(t.logs).filter((s) => s === "clean").length;
  return { current, best, total, relapses };
}

export function markDay(t: Tracker, key: string, status: "clean" | "slip"): Tracker {
  const logs = { ...t.logs, [key]: status };
  const next: Tracker = { ...t, logs };
  // recompute best across whole span
  const start = parseKey(t.start);
  const today = startOfDay(new Date());
  const span = Math.max(0, Math.round((today.getTime() - start.getTime()) / 86400000) + 1);
  let run = 0, b = 0;
  for (let i = 0; i < span; i++) {
    const k = dateKey(addDays(start, i));
    if (logs[k] === "slip") run = 0;
    else { run++; b = Math.max(b, run); }
  }
  next.best = b;
  return next;
}

// ---- nudges by streak length ----
export function streakMessage(current: number): string {
  if (current <= 0) return "Day 1 is a fresh start. Reset and rebuild — one day at a time 💪";
  if (current < 3) return "Early days. Keep busy, keep sleep tight, keep her close.";
  if (current < 7) return `${current} days. You're past the hardest hurdle — the habit is loosening.`;
  if (current < 14) return `${current} days. Focus, taste and energy start returning. Sharpen yourself.`;
  if (current < 30) return `${current} days 🔥 Real discipline now. Confidence is visibly higher.`;
  if (current < 60) return `${current} days. You're becoming the man you want to be.`;
  if (current < 90) return `${current} days 🏆 Elite range. Protect this hard.`;
  return `${current} days 👑 You are unstoppable. Keep the same routine for life.`;
}
