// Hlubia core logic — free, local, zero API keys needed
// "Your world, shared with your person."

export const CREATOR_EMAIL = "rexrana69@gmail.com";
export const APP_NAME = "Hlubia";
export const APP_TAGLINE = "Your world, shared with your person.";
export const LINK_PRICE_NPR = 260;      // per person (separate)
export const BUNDLE_PRICE_NPR = 492;    // both partners, one payment (save 28)

// Candlelight Night-Room Palette (no neon, no pure white)
export const HLUBIA_PALETTE = {
  ink: "#0A0714",        // Page base
  sanctuary: "#171233",  // Cards, theme color
  velvet: "#3A2148",     // Raised surfaces
  rose: "#E7A0B6",       // The one thing the eye hits (heart, send, "today")
  candle: "#F3D7A1",     // Headlines, the word Hlubia
  paper: "#F6EFE6",      // Body text, never pure white
  glass: "rgba(255,255,255,0.08)", // Borders only
  terracotta: "#C4786A", // Health & alerts, never clinic red
} as const;

export type MoodKey =
  | "calm" | "loving" | "happy" | "playful" | "flirty"
  | "passionate" | "sad" | "tense";

export const MOOD_THEMES: Record<MoodKey, {
  label: string; primary: string; secondary: string; accent: string;
  bg: string; text: string; effect: string;
}> = {
  calm:       { label: "Still / Peaceful", primary: "#6D7C99", secondary: "#1E1938", accent: "#E7A0B6", bg: "linear-gradient(135deg,#1E1938 0%,#2A2142 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Quiet, grounded, unhurried" },
  loving:     { label: "Warm / Devoted", primary: "#E7A0B6", secondary: "#3A2148", accent: "#F3D7A1", bg: "linear-gradient(135deg,#3A2148 0%,#241536 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Candlelit, close, steady" },
  happy:      { label: "Bright / Easy", primary: "#F3D7A1", secondary: "#3A2642", accent: "#E7A0B6", bg: "linear-gradient(135deg,#3A2642 0%,#261B38 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Warm gold, lighthearted" },
  playful:    { label: "Light / Playful", primary: "#DFB88C", secondary: "#341F40", accent: "#E7A0B6", bg: "linear-gradient(135deg,#341F40 0%,#211430 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Curious, teasing, relaxed" },
  flirty:     { label: "Close / Drawn", primary: "#E7A0B6", secondary: "#401E3D", accent: "#F3D7A1", bg: "linear-gradient(135deg,#401E3D 0%,#25132C 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Soft rose, unhurried spark" },
  passionate: { label: "Deep / Candlelit", primary: "#C4786A", secondary: "#3B1B36", accent: "#F3D7A1", bg: "linear-gradient(135deg,#3B1B36 0%,#231026 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Deep amber, focused warmth" },
  sad:        { label: "Soft / Tender", primary: "#7D7B9B", secondary: "#1C1830", accent: "#E7A0B6", bg: "linear-gradient(135deg,#1C1830 0%,#141126 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Gentle, low contrast, safe" },
  tense:      { label: "Reset / Steady", primary: "#8B8078", secondary: "#211B2E", accent: "#C4786A", bg: "linear-gradient(135deg,#211B2E 0%,#161224 55%,#0A0714 100%)", text: "#F6EFE6", effect: "Muted tones to slow down" },
};

// ---------- Free AI mood detection (rule-based NLP, runs 100% free in browser) ----------
const WORD_BANK: Record<MoodKey, string[]> = {
  calm: ["calm", "peace", "okay", "ok", "fine", "relax", "sleep", "good night", "take care", "rest"],
  loving: ["love", "miss you", "care", "sweet", "darling", "honey", "baby", "hug", "cuddle", "❤", "💖", "💕", "😘", "❤️", "maya", "timilai", "hlub"],
  happy: ["happy", "yay", "haha", "great", "awesome", "amazing", "party", "congrats", "lol", "smile"],
  playful: ["haha", "tease", "game", "play", "funny", "joke", "prank", "tickle"],
  flirty: ["sexy", "hot", "beautiful", "handsome", "kiss", "date", "cute", "attractive", "janu", "babu", "sona"],
  passionate: ["passion", "forever", "always", "soulmate", "marry", "wedding", "romance", "desire", "bihe"],
  sad: ["sad", "cry", "hurt", "miss", "lonely", "sorry", "maaf", "dukha", "rona", "tired", "upset"],
  tense: ["angry", "hate", "stupid", "idiot", "shut up", "fight", "argue", "divorce", "breakup", "jerk", "pagal", "ris"],
};

export function detectMoodFree(messages: string[]): { mood: MoodKey; confidence: number; scores: Record<MoodKey, number> } {
  const last = messages.slice(-15);
  const scores: Record<MoodKey, number> = { calm: 0, loving: 0, happy: 0, playful: 0, flirty: 0, passionate: 0, sad: 0, tense: 0 };
  if (last.length === 0) return { mood: "calm", confidence: 0, scores };
  const joined = last.join(" ").toLowerCase();
  (Object.keys(WORD_BANK) as MoodKey[]).forEach((m) => {
    let s = 0;
    for (const w of WORD_BANK[m]) {
      const c = joined.split(w.toLowerCase()).length - 1;
      if (c > 0) s += c * (w.length > 3 ? 2 : 1);
    }
    scores[m] = s;
  });
  const excl = (joined.match(/!/g) || []).length;
  scores.happy += excl * 0.5;
  const capsRatio = (joined.match(/[A-Z]{3,}/g) || []).length;
  scores.tense += capsRatio * 2;
  const hearts = (joined.match(/❤|💖|💕|😍|🥰|😘/g) || []).length;
  scores.loving += hearts * 1.5;
  scores.flirty += hearts * 1.0;

  let best: MoodKey = "calm";
  let bestScore = 0;
  let total = 0;
  (Object.keys(scores) as MoodKey[]).forEach((k) => { total += scores[k]; if (scores[k] > bestScore) { bestScore = scores[k]; best = k; } });
  const confidence = total === 0 ? 0 : bestScore / Math.max(total, 1);
  if (bestScore < 3 || confidence < 0.25) return { mood: "calm", confidence, scores };
  return { mood: best, confidence, scores };
}

export function blendThemes(manual: MoodKey, ai: MoodKey): { css: string; note: string } {
  if (manual === ai) return { css: MOOD_THEMES[manual].bg, note: `Aligned · ${MOOD_THEMES[manual].label}` };
  const m = MOOD_THEMES[manual]; const a = MOOD_THEMES[ai];
  return {
    css: `linear-gradient(135deg, ${m.secondary} 0%, #171233 52%, ${a.secondary} 100%)`,
    note: `You: ${m.label} · Room tone: ${a.label}`,
  };
}

// ---------- Broken-English normalizer ----------
const BROKEN_MAP: Record<string, string> = {
  "timilai": "you", "malai": "me", "mero": "my", "timi": "you", "ma ": "I ", "garchu": "do", "gar": "do", "khaana": "food",
  "maya": "love", "babu": "baby", "janu": "sweetheart", "momo": "momo", "bihe": "marriage", "keta": "boy", "keti": "girl",
  "ramro": "good", "naramro": "bad", "dukha": "sadness", "khusi": "happy", "sathi": "friend",
  "tum": "you", "main": "I", "mera": "my", "pyar": "love", "shadi": "marriage", "khana": "food", "acha": "good",
  "sayang": "love", "cinta": "love", "makan": "eat",
  "yeu": "love", "em oi": "hey", "ai ni": "love you", "bao bei": "baby",
};
export function normalizeBrokenEnglish(input: string): { normalized: string; detected: string[] } {
  let out = input; const detected: string[] = [];
  for (const [k, v] of Object.entries(BROKEN_MAP)) {
    const re = new RegExp(k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi");
    if (re.test(out)) { detected.push(k); out = out.replace(re, v); }
  }
  return { normalized: out, detected };
}

// ---------- Numerology + Wealth Timing ----------
export function digitalRoot(n: number): number {
  while (n > 9 && n !== 11 && n !== 22 && n !== 33) n = String(n).split("").reduce((a, d) => a + Number(d), 0);
  return n;
}
export function todayNumber(birthDay: number, birthMonth: number, year = new Date().getFullYear()): number {
  return digitalRoot(year + birthDay + birthMonth);
}
export function numerologyAdvice(n: number, age: number): {
  mode: string;
  advice: string[];
  moneyMove: string;
  avoid: string;
  intimate: boolean;
} {
  if ([1, 8, 22].includes(n)) {
    return {
      mode: "Build & Execute",
      advice: [
        "High leverage day. Start one concrete project or close a lingering decision.",
        n === 22 ? "Master 22: think 3–5 years ahead — lock a shared asset or plan." : "Momentum favors direct action over overthinking.",
      ],
      moneyMove: n === 8 ? "Negotiate rates, send invoices, or review high-return allocations." : "Launch one offer or automate a recurring savings transfer.",
      avoid: "Waiting for perfect conditions before shipping.",
      intimate: false,
    };
  }
  if (n === 4) {
    return {
      mode: "Systems & Discipline",
      advice: ["Organize schedules, clear debt clutter, and simplify your shared routines."],
      moneyMove: "Audit subscriptions, update NPR/USD budget split, and top up emergency reserves.",
      avoid: "Speculative bets or rushed spending.",
      intimate: false,
    };
  }
  if ([2, 3, 5, 11, 33, 20].includes(n)) {
    const extra = n === 11 ? "Master 11: deep intuition and honest dialogue." : n === 33 ? "Master 33: generous, steady support." : n === 20 ? "20/2: calm outside, sharp insight inside." : "Best spent talking, sharing, and keeping energy light.";
    return {
      mode: "Together & Create",
      advice: ["Prioritize real conversation, shared ideas, or one short outing.", extra],
      moneyMove: n === 3 || n === 5 ? "Create content, pitch collaborations, or test a quick marketing hook." : "Align on joint goals before splitting major purchases.",
      avoid: "Impulse dining or shopping just to chase a mood.",
      intimate: age >= 21,
    };
  }
  if (n === 6) {
    return {
      mode: "Home & Harmony",
      advice: ["Care for your space, cook something simple, and check in with your person."],
      moneyMove: "Invest in home utility, health reserves, or durable items that cut recurring costs.",
      avoid: "Over-spending to impress people outside your circle.",
      intimate: age >= 21,
    };
  }
  if ([7, 9].includes(n)) {
    return {
      mode: "Quiet & Reset",
      advice: [n === 7 ? "7: Protect quiet thinking hours and read deeply." : "9: Finish loose ends and drop what drains attention."],
      moneyMove: n === 7 ? "Research investments calmly — read terms, compare fees, hold cash." : "Cancel dead commitments and sell or donate unused gear.",
      avoid: "Emotional trades or signing rushed agreements.",
      intimate: false,
    };
  }
  return {
    mode: "Together & Steady",
    advice: ["Keep things simple and present."],
    moneyMove: "Stick to your automated weekly savings rule.",
    avoid: "Unplanned impulse buys.",
    intimate: false,
  };
}

// ---------- Founder Numerology Pricing Lock (DOB: 2009-06-16 -> Birth 7 · Life Path 24/6) ----------
// Every currency has FIXED explicit Single (root 8 = Money/Cash-Flow) and Bundle (root 6 / 24/6 = Founder Life Path)
// prices so global FX fluctuations never shift prices onto unfavorable roots.
export const FOUNDER_NUMEROLOGY = {
  birthday: "2009-06-16",
  birthNumber: 7,       // 16 -> 1 + 6 = 7
  monthNumber: 6,       // June = 6 (Venus / luxury / pairs)
  yearNumber: 11,       // 2009 -> 2 + 0 + 0 + 9 = 11 (Master 11)
  lifePathCompound: 24, // 1 + 6 + 0 + 6 + 2 + 0 + 0 + 9 = 24
  lifePath: 6,          // 24 -> 6 (Wealth through beauty & shared bonds)
} as const;

export const CURRENCY_RATES: Record<string, {
  label: string;
  symbol: string;
  amount: number;
  single: number;
  bundle: number;
  decimals?: number;
  singleRoot: string;
  bundleRoot: string;
}> = {
  NPR: { label: "Nepali Rupee",      symbol: "Rs",   amount: 260,   single: 260,   bundle: 492,   decimals: 0, singleRoot: "2+6+0 = 8",     bundleRoot: "4+9+2 = 15 → 6" },
  INR: { label: "Indian Rupee",      symbol: "₹",    amount: 161,   single: 161,   bundle: 294,   decimals: 0, singleRoot: "1+6+1 = 8",     bundleRoot: "2+9+4 = 15 → 6" },
  USD: { label: "US Dollar",         symbol: "$",    amount: 2.60,  single: 2.60,  bundle: 4.92,  decimals: 2, singleRoot: "2+6+0 = 8",     bundleRoot: "4+9+2 = 15 → 6" },
  EUR: { label: "Euro",              symbol: "€",    amount: 2.42,  single: 2.42,  bundle: 4.29,  decimals: 2, singleRoot: "2+4+2 = 8",     bundleRoot: "4+2+9 = 15 → 6" },
  GBP: { label: "British Pound",     symbol: "£",    amount: 2.15,  single: 2.15,  bundle: 3.93,  decimals: 2, singleRoot: "2+1+5 = 8",     bundleRoot: "3+9+3 = 15 → 6" },
  AUD: { label: "Australian Dollar", symbol: "A$",   amount: 3.95,  single: 3.95,  bundle: 6.99,  decimals: 2, singleRoot: "3+9+5 = 17 → 8",bundleRoot: "6+9+9 = 24 → 6" },
  CNY: { label: "Chinese Yuan",      symbol: "¥",    amount: 17,    single: 17,    bundle: 28.5,  decimals: 1, singleRoot: "1+7 = 8",       bundleRoot: "2+8+5 = 15 → 6" },
  MYR: { label: "Malaysian Ringgit", symbol: "RM",   amount: 8.90,  single: 8.90,  bundle: 15.90, decimals: 2, singleRoot: "8+9+0 = 17 → 8",bundleRoot: "1+5+9 = 15 → 6" },
  VND: { label: "Vietnamese Dong",   symbol: "₫",    amount: 53000, single: 53000, bundle: 96000, decimals: 0, singleRoot: "5+3 = 8",       bundleRoot: "9+6 = 15 → 6" },
  PKR: { label: "Pakistani Rupee",   symbol: "Rs",   amount: 530,   single: 530,   bundle: 960,   decimals: 0, singleRoot: "5+3+0 = 8",     bundleRoot: "9+6+0 = 15 → 6" },
  BDT: { label: "Bangladeshi Taka",  symbol: "৳",    amount: 233,   single: 233,   bundle: 429,   decimals: 0, singleRoot: "2+3+3 = 8",     bundleRoot: "4+2+9 = 15 → 6" },
  AED: { label: "UAE Dirham",        symbol: "د.إ",  amount: 8,     single: 8,     bundle: 15,    decimals: 0, singleRoot: "8",             bundleRoot: "1+5 = 6" },
};

// ---------- Hlubia 13-Month Calendar (Exact user specification) ----------
export const WORLD_13 = [
  "Ōkaraku",
  "Sely",
  "Fesma",
  "Sol",
  "Kiremt",
  "Trisacra",
  "September",
  "October",
  "November",
  "December",
  "Nunsai",
  "Mechun",
  "Lachar",
] as const;

export const NEPALI_13 = [
  "Baisakh", "Jestha", "Ashadh", "Shrawan", "Bhadra", "Ashwin",
  "Kartik", "Mangsir", "Poush", "Magh", "Falgun", "Chaitra",
  "Adhik Maas",
] as const;

export interface HlubiaMonthMeta {
  index: number;      // 1..13
  name: string;
  days: number;
  gregorianHint: string;
  seasonNote: string;
  specialDay?: { day: number; label: string };
}

export const HLUBIA_MONTHS: HlubiaMonthMeta[] = [
  { index: 1,  name: "Ōkaraku",   days: 28, gregorianHint: "Late Mar – Apr",  seasonNote: "New year energy · Spring thaw" },
  { index: 2,  name: "Sely",      days: 28, gregorianHint: "Apr – May",       seasonNote: "Bloom & momentum" },
  { index: 3,  name: "Fesma",     days: 28, gregorianHint: "May – Jun",       seasonNote: "Early warmth · Long light" },
  { index: 4,  name: "Sol",       days: 28, gregorianHint: "Jul (incl. Jul 6)", seasonNote: "High summer · Peak glow", specialDay: { day: 6, label: "Valentine's Day (July 6 · Sol 6)" } },
  { index: 5,  name: "Kiremt",    days: 28, gregorianHint: "Jul – Aug",       seasonNote: "Monsoon rains · Cozy indoors" },
  { index: 6,  name: "Trisacra",  days: 28, gregorianHint: "Aug – Sep",       seasonNote: "Late summer · Harvest prep" },
  { index: 7,  name: "September", days: 31, gregorianHint: "Sep",             seasonNote: "Equinox · Clear skies" },
  { index: 8,  name: "October",   days: 30, gregorianHint: "Oct",             seasonNote: "Festive autumn · Golden leaves" },
  { index: 9,  name: "November",  days: 28, gregorianHint: "Nov",             seasonNote: "Ophiuchus season · Lanterns" },
  { index: 10, name: "December",  days: 28, gregorianHint: "Dec",             seasonNote: "Solstice · Candlelight nights" },
  { index: 11, name: "Nunsai",    days: 28, gregorianHint: "Jan",             seasonNote: "Quiet winter · Reset & plan" },
  { index: 12, name: "Mechun",    days: 28, gregorianHint: "Feb",             seasonNote: "Late winter · Lunar celebrations" },
  { index: 13, name: "Lachar",    days: 28, gregorianHint: "Early Mar",       seasonNote: "Threshold · Spring return" },
];

export const HLUBIA_ZODIAC_13: { sign: string; range: string; months: string[]; trait: string }[] = [
  { sign: "Aries",       range: "Ōkaraku 1 – Sely 13",      months: ["Ōkaraku", "Sely"],       trait: "Bold start, direct energy" },
  { sign: "Taurus",      range: "Sely 14 – Fesma 19",       months: ["Sely", "Fesma"],         trait: "Grounded, loyal, patient" },
  { sign: "Gemini",      range: "Fesma 20 – Sol 20",        months: ["Fesma", "Sol"],          trait: "Curious, quick, conversational" },
  { sign: "Cancer",      range: "Sol 21 – Kiremt 9",        months: ["Sol", "Kiremt"],         trait: "Protective, warm, intuitive" },
  { sign: "Leo",         range: "Kiremt 10 – Trisacra 15",  months: ["Kiremt", "Trisacra"],    trait: "Radiant, confident, generous" },
  { sign: "Virgo",       range: "Trisacra 16 – September 30", months: ["Trisacra", "September"], trait: "Sharp, thoughtful, refined" },
  { sign: "Libra",       range: "September 31 – October 22", months: ["September", "October"], trait: "Balanced, aesthetic, fair" },
  { sign: "Scorpio",     range: "October 23 – October 29",  months: ["October"],               trait: "Intense, private, magnetic" },
  { sign: "Ophiuchus",   range: "October 30 – November 17", months: ["October", "November"],   trait: "Healer, truth-seeker, rare 13th" },
  { sign: "Sagittarius", range: "November 18 – December 18", months: ["November", "December"], trait: "Free, adventurous, honest" },
  { sign: "Capricorn",   range: "December 19 – Nunsai 15",  months: ["December", "Nunsai"],    trait: "Strategic, steady, ambitious" },
  { sign: "Aquarius",    range: "Nunsai 16 – Mechun 11",    months: ["Nunsai", "Mechun"],      trait: "Original, calm, future-focused" },
  { sign: "Pisces",      range: "Mechun 12 – Lachar 18",    months: ["Mechun", "Lachar"],      trait: "Empathetic, dreamy, artistic" },
];

export const ZODIAC_OF_WORLD: Record<string, string> = {
  Ōkaraku: "Aries",
  Sely: "Aries / Taurus",
  Fesma: "Taurus / Gemini",
  Sol: "Gemini / Cancer",
  Kiremt: "Cancer / Leo",
  Trisacra: "Leo / Virgo",
  September: "Virgo / Libra",
  October: "Libra / Scorpio / Ophiuchus",
  November: "Ophiuchus / Sagittarius",
  December: "Sagittarius / Capricorn",
  Nunsai: "Capricorn / Aquarius",
  Mechun: "Aquarius / Pisces",
  Lachar: "Pisces",
  // Legacy aliases kept for compatibility
  April: "Aries",
  May: "Taurus",
  June: "Gemini",
  January: "Aquarius",
  February: "Pisces",
  March: "Aries",
};

export type Region = "Nepal" | "India" | "China" | "EU" | "All" | "Europe" | "USA" | "World";

export function festivalsFor(month: string, region: Region): string[] {
  const F: Record<string, Record<string, string[]>> = {
    Nepal: {
      Ōkaraku:   ["Nepali New Year (Baisakh 1 / Bisket Jatra)", "Rato Machhindranath (late)"],
      Sely:      ["Buddha Jayanti", "Ubhauli Parva"],
      Fesma:     ["Ropain / Asar 15 (Dahi Chiura)", "Sithi Nakha"],
      Sol:       ["Valentine's Day (July 6 · Sol 6)", "Guru Purnima"],
      Kiremt:    ["Janai Purnima / Raksha Bandhan", "Gai Jatra", "Krishna Janmashtami"],
      Trisacra:  ["Teej (Haritalika)", "Indra Jatra", "Ghatasthapana"],
      September: ["Indra Jatra / Teej", "Dashain (Fulpati & Maha Ashtami)"],
      October:   ["Dashain (Vijaya Dashami)", "Tihar (Laxmi Puja & Bhai Tika)", "Chhath Parva"],
      November:  ["Chhath Parva", "Yomari Punhi", "Bala Chaturdashi"],
      December:  ["Tamu Lhosar (Dec 30)", "Udhauli / Yomari Punhi"],
      Nunsai:    ["Maghe Sankranti (Jan 14)", "Sonam Lhosar", "Martyrs' Day"],
      Mechun:    ["Gyalpo Lhosar", "Maha Shivaratri", "Fagu Purnima (Holi)"],
      Lachar:    ["Holi (Terai)", "Ghode Jatra", "Chaitra Dashain"],
      // Bikram Sambat month lookup
      Baisakh: ["Nepali New Year (Bisket Jatra)"], Jestha: ["Buddha Jayanti"], Ashadh: ["Asar 15 (Dahi Chiura)"],
      Shrawan: ["Janai Purnima", "Gai Jatra"], Bhadra: ["Teej", "Gaura", "Indra Jatra"], Ashwin: ["Dashain (Vijaya Dashami)"],
      Kartik: ["Tihar (Bhai Tika)", "Chhath"], Mangsir: ["Yomari Punhi", "Bala Chaturdashi"], Poush: ["Tamu Lhosar"],
      Magh: ["Maghe Sankranti", "Sonam Lhosar"], Falgun: ["Maha Shivaratri", "Holi"], Chaitra: ["Ghode Jatra", "Ram Navami"],
      "Adhik Maas": ["Purushottam Maas (Lunar Leap Month)"],
    },
    India: {
      Ōkaraku:   ["Gudi Padwa / Ugadi", "Baisakhi", "Ram Navami"],
      Sely:      ["Akshaya Tritiya", "Buddha Purnima"],
      Fesma:     ["Rath Yatra"],
      Sol:       ["Valentine's Day (July 6 · Sol 6)", "Guru Purnima"],
      Kiremt:    ["Independence Day (Aug 15)", "Raksha Bandhan", "Janmashtami"],
      Trisacra:  ["Ganesh Chaturthi", "Onam"],
      September: ["Ganesh Chaturthi", "Navratri begins"],
      October:   ["Dussehra (Vijayadashami)", "Diwali (Deepawali)", "Karwa Chauth"],
      November:  ["Bhai Dooj", "Chhath Puja", "Guru Nanak Jayanti"],
      December:  ["Christmas", "Dhanu Yatra"],
      Nunsai:    ["Makar Sankranti / Pongal (Jan 14)", "Republic Day (Jan 26)", "Lohri"],
      Mechun:    ["Maha Shivaratri", "Vasant Panchami"],
      Lachar:    ["Holi (Rangwali)", "Ugadi prep"],
    },
    China: {
      Ōkaraku:   ["Qingming Festival (Tomb-Sweeping, Apr 4–5)"],
      Sely:      ["Labor Day Golden Week (May 1)"],
      Fesma:     ["Dragon Boat Festival (Duanwu)"],
      Sol:       ["Valentine's Day (July 6 · Sol 6)", "Qixi Prep (Chinese Valentine)"],
      Kiremt:    ["Qixi Festival (Double Seventh Love Day)", "Hungry Ghost Festival"],
      Trisacra:  ["Mid-Autumn Prep (Mooncake Season)"],
      September: ["Mid-Autumn Festival (Zhongqiu)"],
      October:   ["National Day Golden Week (Oct 1–7)", "Double Ninth (Chongyang)"],
      November:  ["Singles' Day (11.11)"],
      December:  ["Dongzhi (Winter Solstice)"],
      Nunsai:    ["Laba Festival", "Little New Year (Xiaonian)"],
      Mechun:    ["Chinese New Year (Spring Festival)", "Lantern Festival (Yuanxiao)"],
      Lachar:    ["Longtaitou (Dragon Raises Head)"],
    },
    EU: {
      Ōkaraku:   ["Easter Sunday & Monday", "King's Day (NL, Apr 27)"],
      Sely:      ["Labour Day (May 1)", "Europe Day (May 9)", "Ascension Day"],
      Fesma:     ["Midsummer / St. John's Eve", "Fête de la Musique (Jun 21)"],
      Sol:       ["Valentine's Day (July 6 · Sol 6)", "Bastille Day (FR, Jul 14)"],
      Kiremt:    ["Ferragosto / Assumption (Aug 15)"],
      Trisacra:  ["La Mercè & Late Summer Harvest"],
      September: ["European Heritage Days", "Oktoberfest Opening (DE)"],
      October:   ["Oktoberfest Finale", "All Hallows' Eve (Oct 31)"],
      November:  ["All Saints' Day (Nov 1)", "Advent Markets Begin"],
      December:  ["St. Nicholas Day (Dec 6)", "Christmas (Dec 25)", "New Year's Eve (Dec 31)"],
      Nunsai:    ["Epiphany (Jan 6)"],
      Mechun:    ["Carnival / Fasching / Mardi Gras"],
      Lachar:    ["Spring Equinox", "St. Patrick's Day (IE, Mar 17)"],
    },
    World: {
      Sol: ["Valentine's Day (July 6 · Sol 6)"],
      December: ["New Year Season"],
    },
  };

  if (region === "All") {
    return [
      ...(F.Nepal[month] ?? []).map((x) => `Nepal · ${x}`),
      ...(F.India[month] ?? []).map((x) => `India · ${x}`),
      ...(F.China[month] ?? []).map((x) => `China · ${x}`),
      ...(F.EU[month] ?? []).map((x) => `EU · ${x}`),
    ];
  }
  const key = region === "Europe" ? "EU" : region === "USA" ? "EU" : region;
  const out = [...(F[key]?.[month] ?? []), ...(F.World?.[month] ?? [])];
  return [...new Set(out)];
}

// Helper: Approximate current Hlubia month index (0..12) from a Gregorian date
export function gregorianToHlubia(date: Date = new Date()): { monthIdx: number; monthName: string; day: number; zodiac: string } {
  const m = date.getMonth() + 1; // 1..12
  const d = date.getDate();

  // Special anchor requested by user: July 6 = Sol 6
  if (m === 7) return { monthIdx: 3, monthName: "Sol", day: Math.min(28, d), zodiac: d >= 21 ? "Cancer" : "Gemini" };
  if (m === 9) return { monthIdx: 6, monthName: "September", day: Math.min(31, d), zodiac: d >= 31 ? "Libra" : "Virgo" };
  if (m === 10) return { monthIdx: 7, monthName: "October", day: Math.min(30, d), zodiac: d >= 30 ? "Ophiuchus" : d >= 23 ? "Scorpio" : "Libra" };
  if (m === 11) return { monthIdx: 8, monthName: "November", day: Math.min(28, d), zodiac: d >= 18 ? "Sagittarius" : "Ophiuchus" };
  if (m === 12) return { monthIdx: 9, monthName: "December", day: Math.min(28, d), zodiac: d >= 19 ? "Capricorn" : "Sagittarius" };
  if (m === 1) return { monthIdx: 10, monthName: "Nunsai", day: Math.min(28, d), zodiac: d >= 16 ? "Aquarius" : "Capricorn" };
  if (m === 2) return { monthIdx: 11, monthName: "Mechun", day: Math.min(28, d), zodiac: d >= 12 ? "Pisces" : "Aquarius" };
  if (m === 3) return d >= 19 ? { monthIdx: 0, monthName: "Ōkaraku", day: Math.min(28, d - 18), zodiac: "Aries" } : { monthIdx: 12, monthName: "Lachar", day: Math.min(28, d), zodiac: "Pisces" };
  if (m === 4) return { monthIdx: 0, monthName: "Ōkaraku", day: Math.min(28, d), zodiac: "Aries" };
  if (m === 5) return { monthIdx: 1, monthName: "Sely", day: Math.min(28, d), zodiac: d >= 14 ? "Taurus" : "Aries" };
  if (m === 6) return { monthIdx: 2, monthName: "Fesma", day: Math.min(28, d), zodiac: d >= 20 ? "Gemini" : "Taurus" };
  if (m === 8) return d >= 16 ? { monthIdx: 5, monthName: "Trisacra", day: Math.min(28, d - 15), zodiac: d >= 31 ? "Virgo" : "Leo" } : { monthIdx: 4, monthName: "Kiremt", day: Math.min(28, d), zodiac: d >= 10 ? "Leo" : "Cancer" };
  return { monthIdx: 0, monthName: "Ōkaraku", day: 1, zodiac: "Aries" };
}

// ---------- AI relationship insights (free, local) ----------
export function relationshipInsights(messages: { from: string; text: string }[]): { missing: string[]; doMore: string[]; summary: string; score: number } {
  const texts = messages.map((m) => m.text);
  const { mood, confidence } = detectMoodFree(texts);
  const total = texts.length;
  const joined = texts.join(" ").toLowerCase();
  const count = (re: RegExp) => (joined.match(re) || []).length;
  const affection = count(/love|miss|hug|cuddle|maya|janu|babu|hlub/g);
  const fights = count(/angry|hate|stupid|shut up|fight|ris|pagal/g);
  const plans = count(/plan|future|trip|travel|date|meet|go out|movie|dinner/g);
  const apology = count(/sorry|maaf|forgive/g);
  const questions = count(/\?/g);

  const missing: string[] = []; const doMore: string[] = [];
  if (affection < Math.max(2, total * 0.1)) { missing.push("Warm check-ins are light lately."); doMore.push("Send one honest line a day."); }
  if (plans < 2) { missing.push("Few upcoming plans on the table."); doMore.push("Pin one low-cost date or call this week."); }
  if (questions < Math.max(2, total * 0.15)) { missing.push("Few open questions asked."); doMore.push("Unlock today's Spark question together."); }
  if (fights > affection && fights > 2) { missing.push("Friction outweighs warmth right now."); doMore.push("Pause 20 min, then repair with specifics."); }
  if (apology === 0 && fights > 0) { missing.push("No clear repair language after tension."); doMore.push("Own your part clearly + one small change."); }
  if (total < 10) { missing.push("Short history — insights sharpen as you talk."); doMore.push("Keep daily chats inside Hlubia."); }
  if (missing.length === 0) { missing.push("Nothing urgent missing — tone feels steady."); doMore.push("Keep your quiet night ritual."); }

  const score = Math.max(35, Math.min(98, Math.round(70 + affection * 2 - fights * 4 + plans * 3 + (confidence * 10))));
  const summary = `${total} messages · tone: ${MOOD_THEMES[mood].label} (${Math.round(confidence * 100)}%). Warmth ${affection} · plans ${plans} · tension ${fights}.`;
  return { missing, doMore, summary, score };
}
