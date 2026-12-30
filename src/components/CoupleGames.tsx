"use client";

import React, { useEffect, useState } from "react";
import { Flower2, Heart, HeartHandshake, Sparkles } from "lucide-react";
import type { CoupleQuestionAnswer, CoupleMilestone, CoupleSyncAnswer } from "../lib/store";
import { luxConfirm, toast } from "./LuxDialogs";

interface CoupleGamesProps {
  userEmail: string;
  partnerEmail: string;
  partnerName: string;
  questions?: Record<string, CoupleQuestionAnswer>;
  milestones?: CoupleMilestone[];
  vibeSync?: Record<string, CoupleSyncAnswer>;
  onSaveAnswer: (date: string, question: string, answerText: string) => void;
  onSaveMilestone: (milestone: CoupleMilestone) => void;
  onDeleteMilestone: (id: string) => void;
  onSendLovePing: (emoji: string) => void;
  onSaveSyncAnswer?: (questionId: string, pick: "A" | "B") => void;
}

const CURATED_QUESTIONS = [
  "What is a tiny moment from this past week with me that made you smile?",
  "If we could teleport to any dinner table in the world tonight, where are we eating?",
  "What is your all-time favorite song that reminds you of us?",
  "What is something you really appreciate about how we handle challenges together?",
  "What is a dream or project you want us to conquer together within the next 2 years?",
  "When was the exact moment you realized you had fallen deeply in love with me?",
  "What is your favorite little habit or quirk of mine?",
  "If we had a whole rainy Sunday with no phones or obligations, how would we spend it?",
  "What is a memory of our early dating days that still gives you butterflies?",
  "How can I love and support you best over this coming month?",
];

const MILESTONE_CATEGORIES = [
  { id: "anniversary", label: "Anniversary", icon: "" },
  { id: "first_date", label: "First Date", icon: "" },
  { id: "trip", label: "Epic Trip", icon: "" },
  { id: "proposal", label: "Special Milestone", icon: "" },
  { id: "custom", label: "Memory", icon: "" },
];

const VIBE_SYNC_QUESTIONS = [
  {
    id: "q1",
    question: "Ideal Friday Night Vibe?",
    optionA: " Late night highway drive with AUX playlist",
    optionB: " Snuggled under fluffy blankets with Netflix",
  },
  {
    id: "q2",
    question: "Living Together Reality:",
    optionA: " The notorious oversized hoodie thief",
    optionB: " The cold-foot blanket hogger",
  },
  {
    id: "q3",
    question: "How We Communicate Best:",
    optionA: " 24/7 rapid-fire texting & memes",
    optionB: " 3-hour late-night deep phone call",
  },
  {
    id: "q4",
    question: "Dinner Date Preference:",
    optionA: " Candlelit fancy 5-course dressing up",
    optionB: " Midnight spicy street food in sweatpants",
  },
  {
    id: "q5",
    question: "Vacation Style:",
    optionA: " Action-packed exploration from 7 AM",
    optionB: " Slow mornings by the beach doing nothing",
  },
  {
    id: "q6",
    question: "Kitchen Energy:",
    optionA: " Cooking a chaotic recipe together with wine",
    optionB: " Ordering delicious takeout and rating it",
  },
  {
    id: "q7",
    question: "Cinematic Romantic Moment:",
    optionA: " Getting caught in sudden pouring rain",
    optionB: " Watching the sunrise together from a hilltop",
  },
  {
    id: "q8",
    question: "Music Habit:",
    optionA: " Slow-dancing quietly in the living room",
    optionB: " Shouting lyrics horribly in the car together",
  },
];

const DATE_ROULETTE_IDEAS = [
  {
    title: "Starlight Blanket Picnic",
    cost: "Free ($0)",
    vibe: "Intimate & Celestial",
    desc: "Pack a heavy blanket, hot chocolate in a thermos, and head somewhere quiet to look at the stars with no screens.",
    icon: "",
  },
  {
    title: "Bookstore Secret Swap",
    cost: "$ (Under $25)",
    vibe: "Cute & Thoughtful",
    desc: "Go to a bookstore, split up for 20 minutes, find a book you think the other person will love, and buy it as a surprise.",
    icon: "",
  },
  {
    title: "Arcade & Neon Laser Showdown",
    cost: "$$ ($30 - $60)",
    vibe: "High Energy & Competitive",
    desc: "Hit the local arcade or bowling alley. Loser of air hockey buys boba or ice cream!",
    icon: "",
  },
  {
    title: "Sunset Tailgate & Pastries",
    cost: "$ (Under $20)",
    vibe: "Golden Hour Romance",
    desc: "Pick up fresh pastries or momos, drive up to a scenic viewpoint, pop open the car trunk, and watch the sun dip.",
    icon: "",
  },
  {
    title: "Paint & Sip at Home",
    cost: "$ (Under $20)",
    vibe: "Creative & Laugh-Filled",
    desc: "Get two cheap dollar-store canvases and paints. Set a 15-minute timer to paint portraits of each other without showing!",
    icon: "",
  },
  {
    title: "Midnight Diner Pancake Run",
    cost: "$ (Under $25)",
    vibe: "Spontaneous 1 AM Craving",
    desc: "Dress up in oversized hoodies at 11 PM and drive to the nearest late-night diner for syrupy pancakes and hot coffee.",
    icon: "",
  },
  {
    title: "Candlelit DIY Spa & Massage Night",
    cost: "Free ($0)",
    vibe: "Ultimate Relaxation",
    desc: "Dim every light, put on relaxing ambient rain, light scented candles, and take turns giving 20-minute massages.",
    icon: "",
  },
  {
    title: "Recreate Our First Date",
    cost: "$$ (Special)",
    vibe: "Nostalgic Heartstrings",
    desc: "Wear the same style of outfit, go back to where it all began, and reminisce on what you first thought of each other.",
    icon: "",
  },
];

const ALLURE_MYSTERY_DECK = [
  {
    id: "a1",
    theme: "The Unseen Ambition",
    question: "What is a quiet ambition or creative daydream you rarely share with anyone?",
    subtext: "Reveals personal drive and depth while preserving healthy mystery.",
  },
  {
    id: "a2",
    theme: "The First Spark",
    question: "What was the very first thought or feeling that crossed your mind the moment we met?",
    subtext: "Explores initial impressions without over-disclosing vulnerability.",
  },
  {
    id: "a3",
    theme: "Sacred Boundaries",
    question: "What is a principle or boundary in life you hold that you would never sacrifice for anyone?",
    subtext: "Demonstrates strength of character, high self-worth, and mutual respect.",
  },
  {
    id: "a4",
    theme: "The Quiet Sanctuary",
    question: "What is a place, book, or world in your mind you escape to when everything feels noisy?",
    subtext: "Deepens emotional connection and shared aesthetic imagination.",
  },
  {
    id: "a5",
    theme: "Architect of Trust",
    question: "What subtle, quiet action makes you immediately respect someone's mind?",
    subtext: "Elevates love from physical desire to intellectual and character reverence.",
  },
  {
    id: "a6",
    theme: "The Unmapped Road",
    question: "If we had one night where all obligations vanished, what rare conversation would you want to have?",
    subtext: "Focuses on conversational intrigue and psychological intimacy.",
  },
];

const PSYCHOLOGY_PRINCIPLES = [
  {
    title: "The Law of Pacing & Mystery",
    category: "The Art of Romantic Allure",
    lesson: "High-value connection thrives on pacing. Rushing into physical intimacy burns out genuine curiosity. Healthy mystery, patience, and emotional anticipation create lasting reverence and lifelong fascination.",
  },
  {
    title: "Character & Soul Over Surface",
    category: "Psychological Strength & Inner Power",
    lesson: "A true partnership is rooted in two minds connecting. Self-restraint, emotional loyalty, and strong boundaries signal immense maturity. Temporary validation is cheap; deep devotion is rare and magnetic.",
  },
  {
    title: "Exclusivity as the Ultimate Flex",
    category: "The Architecture of Enduring Bonds",
    lesson: "Protecting your intimacy and dedicating yourself to a singular, protected partnership builds an unbreakable fortress. Purity of commitment gains unmatched power with every passing year.",
  },
];

export default function CoupleGames({
  userEmail,
  partnerEmail,
  partnerName,
  questions = {},
  milestones = [],
  vibeSync = {},
  onSaveAnswer,
  onSaveMilestone,
  onDeleteMilestone,
  onSendLovePing,
  onSaveSyncAnswer,
}: CoupleGamesProps) {
  const [activeTab, setActiveTab] = useState<"daily_q" | "allure_deck" | "vibe_sync" | "date_wheel" | "milestones" | "love_ping">("daily_q");

  // Today's Date formatted YYYY-MM-DD
  const todayKey = new Date().toISOString().split("T")[0];
  const questionIndex = Math.abs(
    todayKey.split("-").reduce((acc, part) => acc + parseInt(part, 10), 0)
  ) % CURATED_QUESTIONS.length;
  const todayQuestionText = CURATED_QUESTIONS[questionIndex];

  const currentQA: CoupleQuestionAnswer = questions[todayKey] || {
    date: todayKey,
    question: todayQuestionText,
    answers: {},
  };

  const myAnswer = currentQA.answers[userEmail]?.text || "";
  const partnerAnswer = partnerEmail ? currentQA.answers[partnerEmail]?.text : "";
  const bothAnswered = Boolean(myAnswer && partnerAnswer);

  const [draftAnswer, setDraftAnswer] = useState(myAnswer);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Milestone state
  const [isAddMilestoneOpen, setIsAddMilestoneOpen] = useState(false);
  const [mTitle, setMTitle] = useState("");
  const [mDate, setMDate] = useState("");
  const [mCategory, setMCategory] = useState<CoupleMilestone["category"]>("anniversary");
  const [mNotes, setMNotes] = useState("");

  // Love ping animation
  const [pingSent, setPingSent] = useState(false);

  // Date roulette state
  const [wheelIndex, setWheelIndex] = useState(0);
  const [isSpinning, setIsSpinning] = useState(false);

  function handleSubmitAnswer(e: React.FormEvent) {
    e.preventDefault();
    if (!draftAnswer.trim()) return;
    setIsSubmitting(true);
    onSaveAnswer(todayKey, todayQuestionText, draftAnswer.trim());
    setTimeout(() => setIsSubmitting(false), 400);
  }

  function handleCreateMilestone(e: React.FormEvent) {
    e.preventDefault();
    if (!mTitle.trim() || !mDate) return;
    const item: CoupleMilestone = {
      id: "ms_" + Date.now(),
      title: mTitle.trim(),
      date: mDate,
      category: mCategory,
      notes: mNotes.trim() || undefined,
    };
    onSaveMilestone(item);
    setMTitle("");
    setMDate("");
    setMNotes("");
    setIsAddMilestoneOpen(false);
  }

  function triggerPing(emoji: string) {
    onSendLovePing(emoji);
    setPingSent(true);
    setTimeout(() => setPingSent(false), 2000);
  }

  const spinDateWheel = () => {
    setIsSpinning(true);
    let count = 0;
    const interval = setInterval(() => {
      setWheelIndex(Math.floor(Math.random() * DATE_ROULETTE_IDEAS.length));
      count++;
      if (count > 10) {
        clearInterval(interval);
        setIsSpinning(false);
      }
    }, 100);
  };

  // Calculate match percentage for Vibe Sync
  let syncMatches = 0;
  let totalAnsweredBoth = 0;
  VIBE_SYNC_QUESTIONS.forEach((q) => {
    const sync = vibeSync[q.id];
    if (sync?.answers[userEmail] && partnerEmail && sync?.answers[partnerEmail]) {
      totalAnsweredBoth++;
      if (sync.answers[userEmail] === sync.answers[partnerEmail]) {
        syncMatches++;
      }
    }
  });
  const matchPercent = totalAnsweredBoth > 0 ? Math.round((syncMatches / totalAnsweredBoth) * 100) : null;

  // Calculate days together if an anniversary milestone exists
  const earliestMilestone = milestones.length > 0
    ? [...milestones].sort((a, b) => a.date.localeCompare(b.date))[0]
    : null;

  const [nowMs, setNowMs] = useState(0);
  useEffect(() => {
    const t = window.setTimeout(() => setNowMs(Date.now()), 0);
    return () => window.clearTimeout(t);
  }, []);

  let daysTogether: number | null = null;
  if (earliestMilestone && nowMs > 0) {
    const diffTime = Math.abs(nowMs - new Date(earliestMilestone.date).getTime());
    daysTogether = Math.floor(diffTime / (1000 * 60 * 60 * 24));
  }

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Sub-tab navigation */}
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div className="flex rounded-2xl bg-white/10 p-1 border border-white/20 text-xs backdrop-blur-md overflow-x-auto max-w-full">
          <button
            onClick={() => setActiveTab("daily_q")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "daily_q"
                ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Daily Question
          </button>
          <button
            onClick={() => setActiveTab("allure_deck")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "allure_deck"
                ? "bg-gradient-to-r from-purple-500 to-indigo-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Allure &amp; Mystery Deck
          </button>
          <button
            onClick={() => setActiveTab("vibe_sync")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "vibe_sync"
                ? "bg-gradient-to-r from-pink-500 to-purple-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Vibe Sync (This or That)
          </button>
          <button
            onClick={() => setActiveTab("date_wheel")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "date_wheel"
                ? "bg-gradient-to-r from-amber-500 to-rose-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Date Roulette
          </button>
          <button
            onClick={() => setActiveTab("milestones")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "milestones"
                ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Milestones
          </button>
          <button
            onClick={() => setActiveTab("love_ping")}
            className={`px-3.5 py-2 rounded-xl transition-all font-semibold flex items-center gap-1.5 whitespace-nowrap ${
              activeTab === "love_ping"
                ? "bg-gradient-to-r from-pink-500 to-rose-600 text-white shadow-lg"
                : "text-white/70 hover:text-white"
            }`}
          >
            <span></span> Love Pulse
          </button>
        </div>

        {daysTogether !== null && (
          <div className="px-4 py-1.5 rounded-full bg-pink-500/20 border border-pink-400/40 text-xs font-bold text-pink-200 flex items-center gap-1.5 shadow">
            <span></span> {daysTogether} Days of Us
          </div>
        )}
      </div>

      {/* TAB 1: DAILY QUESTION FOR TWO */}
      {activeTab === "daily_q" && (
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-6 md:p-8 shadow-2xl flex flex-col gap-6">
          <div className="text-center max-w-xl mx-auto">
            <span className="text-xs uppercase tracking-widest font-bold text-pink-300 px-3 py-1 rounded-full bg-pink-500/20 border border-pink-400/30">
              Today&apos;s Spark • {todayKey}
            </span>
            <h3 className="text-xl md:text-2xl font-bold text-white mt-3 leading-snug">
              &ldquo;{todayQuestionText}&rdquo;
            </h3>
            <p className="text-xs text-white/60 mt-1">
              Both of you answer in secret. Answers are revealed only once both of you have replied!
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5 mt-2">
            {/* My Answer Box */}
            <div className="rounded-2xl bg-white/5 border border-white/15 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                    <span></span> Your Answer
                  </span>
                  {myAnswer && (
                    <span className="text-[10px] text-emerald-300 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30">
                      ✓ Answered
                    </span>
                  )}
                </div>

                {myAnswer ? (
                  <p className="text-sm text-white/90 bg-black/20 p-3.5 rounded-xl border border-white/10 leading-relaxed italic">
                    &ldquo;{myAnswer}&rdquo;
                  </p>
                ) : (
                  <form onSubmit={handleSubmitAnswer} className="flex flex-col gap-3">
                    <textarea
                      rows={4}
                      required
                      placeholder="Write your honest, heartfelt answer here..."
                      value={draftAnswer}
                      onChange={(e) => setDraftAnswer(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
                    />
                    <button
                      type="submit"
                      disabled={isSubmitting || !draftAnswer.trim()}
                      className="py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-semibold text-xs shadow-lg shadow-pink-500/25 transition disabled:opacity-50"
                    >
                      {isSubmitting ? "Locking in..." : "Lock in My Answer"}
                    </button>
                  </form>
                )}
              </div>

              {myAnswer && (
                <button
                  onClick={() => setDraftAnswer(myAnswer)}
                  className="text-[11px] text-white/50 hover:text-white/80 self-start mt-3 underline"
                >
                  Edit my answer
                </button>
              )}
            </div>

            {/* Partner's Answer Box */}
            <div className="rounded-2xl bg-white/5 border border-white/15 p-5 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-3">
                  <span className="text-xs font-bold text-pink-300 flex items-center gap-1.5">
                    <span></span> {partnerName || "Partner"}&apos;s Answer
                  </span>
                  {partnerAnswer ? (
                    <span className="text-[10px] text-emerald-300 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30">
                      ✓ Submitted
                    </span>
                  ) : (
                    <span className="text-[10px] text-amber-300 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30">
                       Waiting for partner
                    </span>
                  )}
                </div>

                {bothAnswered ? (
                  <p className="text-sm text-white/90 bg-black/20 p-3.5 rounded-xl border border-white/10 leading-relaxed italic animate-fadeIn">
                    &ldquo;{partnerAnswer}&rdquo;
                  </p>
                ) : (
                  <div className="rounded-xl bg-black/30 border border-white/10 p-6 text-center text-white/60 flex flex-col items-center justify-center min-h-[120px]">
                    <span className="text-3xl mb-2"></span>
                    <span className="text-xs font-medium text-white/80">
                      {partnerAnswer
                        ? "Partner has answered! Submit yours to reveal both."
                        : `Waiting for ${partnerName || "your partner"} to write their answer...`}
                    </span>
                  </div>
                )}
              </div>

              <div className="text-[11px] text-white/50 mt-3 pt-2 border-t border-white/10">
                {bothAnswered
                  ? " You both unlocked today's answers!"
                  : "Answers remain sealed until both partners have replied."}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB: ALLURE & MYSTERY DECK (NEW COUPLES & ATTRACTION PSYCHOLOGY) */}
      {activeTab === "allure_deck" && (
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-6 md:p-8 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest font-bold text-indigo-300 px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/30">
                Psychology of Attraction &amp; Pacing
              </span>
              <h3 className="text-xl font-bold text-white mt-2 flex items-center gap-2">
                <span></span> The Allure &amp; Mystery Deck
              </h3>
              <p className="text-xs text-white/70 mt-0.5 max-w-xl">
                Curated for couples who are new to each other. These prompts uncover your inner worlds and values while keeping healthy personal cadence and fascinating mystery.
              </p>
            </div>
            <div className="px-3.5 py-1.5 rounded-xl bg-purple-500/20 border border-purple-400/30 text-xs font-semibold text-purple-200">
               Less Mundane Detail • Pure Intellectual Aura
            </div>
          </div>

          {/* Cards Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 mt-2">
            {ALLURE_MYSTERY_DECK.map((card, idx) => (
              <div
                key={card.id}
                className="rounded-2xl bg-gradient-to-br from-indigo-950/40 via-purple-950/30 to-slate-900/50 border border-purple-400/20 p-5 flex flex-col justify-between shadow-xl hover:border-purple-400/40 hover:scale-[1.02] transition duration-300"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-[10px] uppercase font-bold tracking-wider text-purple-300 px-2 py-0.5 rounded-full bg-purple-500/20">
                      Card 0{idx + 1} • {card.theme}
                    </span>
                    <span className="text-base"></span>
                  </div>
                  <h4 className="text-sm font-bold text-white mt-2 leading-snug">
                    &ldquo;{card.question}&rdquo;
                  </h4>
                </div>
                <div className="mt-4 pt-3 border-t border-white/10 text-[11px] text-white/50 italic">
                   {card.subtext}
                </div>
              </div>
            ))}
          </div>

          {/* Deep Relationship Psychology & Pacing Section */}
          <div className="mt-4 pt-6 border-t border-white/15">
            <div className="mb-4">
              <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30">
                Philosophy of High-Value Love
              </span>
              <h4 className="text-base font-bold text-white mt-2">
                Soul Over Surface: The Power of Pacing
              </h4>
              <p className="text-xs text-white/60 mt-0.5">
                Modern psychology demonstrates that enduring attraction is built on mutual respect, emotional mastery, and intentional patience.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {PSYCHOLOGY_PRINCIPLES.map((item, i) => (
                <div
                  key={i}
                  className="rounded-2xl bg-white/5 border border-white/10 p-4.5 flex flex-col justify-between"
                >
                  <div>
                    <span className="text-[10px] text-pink-300 font-semibold uppercase tracking-wider">
                      {item.category}
                    </span>
                    <h5 className="text-sm font-bold text-white mt-1">{item.title}</h5>
                    <p className="text-xs text-white/80 mt-2 leading-relaxed">
                      {item.lesson}
                    </p>
                  </div>
                  <div className="mt-3 text-[10px] text-emerald-300 font-medium">
                    ✓ Grounded in Emotional Sovereignty
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VIBE SYNC (THIS OR THAT) */}
      {activeTab === "vibe_sync" && (
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-6 md:p-8 shadow-2xl flex flex-col gap-6">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
            <div>
              <span className="text-xs uppercase tracking-widest font-bold text-purple-300 px-3 py-1 rounded-full bg-purple-500/20 border border-purple-400/30">
                Couple Vibe Frequency
              </span>
              <h3 className="text-xl font-bold text-white mt-2"> This or That • Vibe Sync</h3>
              <p className="text-xs text-white/60 mt-0.5">
                Pick your instinctive choice. Compare your wavelength with {partnerName || "your partner"}!
              </p>
            </div>

            {matchPercent !== null && (
              <div className="px-5 py-3 rounded-2xl bg-gradient-to-r from-purple-500/20 to-pink-500/20 border border-purple-400/30 text-center shadow-lg">
                <div className="text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-pink-300 via-purple-200 to-indigo-200">
                  {matchPercent}%
                </div>
                <div className="text-[10px] font-bold uppercase text-purple-300 tracking-wider">
                  {matchPercent >= 80 ? " Telepathic Soulmates" : matchPercent >= 50 ? " Perfectly Balanced" : " Opposites Attract"}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-4 mt-2">
            {VIBE_SYNC_QUESTIONS.map((item, idx) => {
              const sync = vibeSync[item.id];
              const myPick = sync?.answers[userEmail];
              const partnerPick = partnerEmail ? sync?.answers[partnerEmail] : undefined;
              const isMatch = myPick && partnerPick && myPick === partnerPick;

              return (
                <div
                  key={item.id}
                  className="rounded-2xl bg-white/5 border border-white/10 p-4.5 flex flex-col gap-3 hover:bg-white/10 transition"
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <span className="w-5 h-5 rounded-full bg-purple-500/30 text-purple-200 flex items-center justify-center text-[10px]">
                        {idx + 1}
                      </span>
                      {item.question}
                    </span>
                    {isMatch && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 font-bold">
                         100% Vibe Match!
                      </span>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                      onClick={() => onSaveSyncAnswer?.(item.id, "A")}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold transition flex items-center justify-between ${
                        myPick === "A"
                          ? "bg-pink-500/30 border-pink-400 text-white shadow"
                          : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span>{item.optionA}</span>
                      {myPick === "A" && <span className="text-pink-300 text-sm">✓</span>}
                    </button>

                    <button
                      onClick={() => onSaveSyncAnswer?.(item.id, "B")}
                      className={`p-3 rounded-xl border text-left text-xs font-semibold transition flex items-center justify-between ${
                        myPick === "B"
                          ? "bg-purple-500/30 border-purple-400 text-white shadow"
                          : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                      }`}
                    >
                      <span>{item.optionB}</span>
                      {myPick === "B" && <span className="text-purple-300 text-sm">✓</span>}
                    </button>
                  </div>

                  {partnerPick && (
                    <div className="text-[11px] text-white/50 pt-1 flex items-center gap-2">
                      <span>{partnerName || "Partner"} picked:</span>
                      <strong className="text-white/80">
                        {partnerPick === "A" ? item.optionA.split(" ")[0] + " " + item.optionA.split(" ").slice(1, 4).join(" ") : item.optionB.split(" ")[0] + " " + item.optionB.split(" ").slice(1, 4).join(" ")}
                      </strong>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 3: DATE NIGHT ROULETTE */}
      {activeTab === "date_wheel" && (
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-8 text-center max-w-xl mx-auto shadow-2xl flex flex-col items-center">
          <span className="text-xs uppercase tracking-widest font-bold text-amber-300 px-3 py-1 rounded-full bg-amber-500/20 border border-amber-400/30 mb-2">
            Spontaneous Sparks
          </span>
          <h3 className="text-2xl font-bold text-white"> Date Night Roulette</h3>
          <p className="text-xs text-white/60 mt-1 max-w-md">
            Can&apos;t agree on what to do this weekend? Let fate decide your next unforgettable couple adventure.
          </p>

          {/* Selected Date Card */}
          <div
            className={`w-full rounded-2xl bg-gradient-to-br from-amber-900/30 via-slate-900/60 to-purple-900/30 border border-amber-400/30 p-6 mt-6 shadow-2xl transition-all duration-300 ${
              isSpinning ? "scale-95 blur-[1px]" : "scale-100"
            }`}
          >
            <span className="text-5xl block mb-2">{DATE_ROULETTE_IDEAS[wheelIndex].icon}</span>
            <span className="text-[10px] font-bold uppercase tracking-wider text-amber-300 px-2.5 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30">
              {DATE_ROULETTE_IDEAS[wheelIndex].cost} • {DATE_ROULETTE_IDEAS[wheelIndex].vibe}
            </span>
            <h4 className="text-xl font-black text-white mt-3">
              {DATE_ROULETTE_IDEAS[wheelIndex].title}
            </h4>
            <p className="text-xs text-white/80 mt-2 leading-relaxed">
              {DATE_ROULETTE_IDEAS[wheelIndex].desc}
            </p>
          </div>

          <button
            onClick={spinDateWheel}
            disabled={isSpinning}
            className="mt-6 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 via-pink-500 to-rose-600 hover:from-amber-600 hover:to-rose-700 text-white font-black text-sm shadow-xl shadow-pink-500/30 transition transform hover:scale-105 active:scale-95 disabled:opacity-50 flex items-center gap-2"
          >
            <span></span> {isSpinning ? "Spinning Fate..." : "Spin Date Roulette!"}
          </button>
        </div>
      )}

      {/* TAB 4: MILESTONES & DAYS TOGETHER */}
      {activeTab === "milestones" && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span></span> Our Sacred Timeline &amp; Milestones
              </h3>
              <p className="text-xs text-white/60">
                Countdowns and celebrated moments that define your love story.
              </p>
            </div>
            <button
              onClick={() => setIsAddMilestoneOpen(true)}
              className="px-4 py-2 rounded-xl bg-pink-500/80 hover:bg-pink-500 text-white text-xs font-semibold shadow flex items-center gap-1.5"
            >
              <span>+</span> Add Milestone
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
            {milestones.length === 0 ? (
              <div className="col-span-full rounded-2xl bg-white/5 border border-white/15 p-8 text-center text-white/60">
                <span className="text-3xl"></span>
                <p className="text-sm font-medium text-white mt-2">No milestones added yet</p>
                <p className="text-xs text-white/50 mt-1">
                  Add your anniversary, first date, or unforgettable trip to start counting the days!
                </p>
              </div>
            ) : (
              milestones.map((m) => {
                const target = new Date(m.date);
                const now = new Date();
                const isPast = target.getTime() <= now.getTime();
                const diffDays = Math.floor(Math.abs(now.getTime() - target.getTime()) / (1000 * 60 * 60 * 24));
                const cat = MILESTONE_CATEGORIES.find((c) => c.id === m.category) || MILESTONE_CATEGORIES[0];

                return (
                  <div
                    key={m.id}
                    className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/15 p-5 flex flex-col justify-between shadow-lg relative group"
                  >
                    <div>
                      <div className="flex items-start justify-between">
                        <span className="text-2xl p-2 rounded-xl bg-white/10 border border-white/15">
                          {cat.icon}
                        </span>
                        <button
                          onClick={async () => {
                            if (await luxConfirm(`Remove "${m.title}"?`)) {
                              onDeleteMilestone(m.id);
                              toast("Milestone removed");
                            }
                          }}
                          className="text-white/30 hover:text-rose-400 text-xs p-1"
                        >
                          ✕
                        </button>
                      </div>

                      <h4 className="text-base font-bold text-white mt-3">{m.title}</h4>
                      <p className="text-xs text-pink-300 font-medium">{m.date}</p>
                      {m.notes && <p className="text-xs text-white/70 mt-2 italic">&ldquo;{m.notes}&rdquo;</p>}
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between">
                      <span className="text-xs text-white/60">{isPast ? "Celebrated" : "Upcoming"}</span>
                      <span className="text-xs font-bold text-pink-300">
                        {isPast ? `${diffDays} days ago` : `in ${diffDays} days`}
                      </span>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* TAB 5: INSTANT LOVE TOUCH & PULSE */}
      {activeTab === "love_ping" && (
        <div className="rounded-3xl bg-white/10 backdrop-blur-2xl border border-white/20 p-8 text-center max-w-xl mx-auto shadow-2xl">
          <span className="text-5xl animate-bounce inline-block mb-3"></span>
          <h3 className="text-xl font-bold text-white">Send a Realtime Love Pulse</h3>
          <p className="text-xs text-white/70 mt-1 max-w-md mx-auto">
            Tap an emoji to send an instant glowing vibration across the screen to {partnerName || "your partner"}.
          </p>

          <div className="flex items-center justify-center gap-4 mt-6 flex-wrap">
            {[
              { key: "heartbeat", label: "Heartbeat", Icon: Heart },
              { key: "kiss", label: "Sweet Kiss", Icon: Heart },
              { key: "thinking", label: "Thinking of You", Icon: Sparkles },
              { key: "hug", label: "Warm Hug", Icon: HeartHandshake },
              { key: "rose", label: "Red Rose", Icon: Flower2 },
            ].map((item) => (
              <button
                key={item.key}
                onClick={() => triggerPing(item.key)}
                className="flex flex-col items-center gap-1.5 p-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 transition transform hover:scale-110 active:scale-95"
              >
                <item.Icon className="w-6 h-6 text-[#D48A9E]" strokeWidth={1.5} />
                <span className="text-[10px] font-medium text-white/80">{item.label}</span>
              </button>
            ))}
          </div>

          {pingSent && (
            <div className="mt-4 text-xs font-semibold text-emerald-300 animate-fadeIn">
               Love pulse delivered to {partnerName || "your partner"}!
            </div>
          )}
        </div>
      )}

      {/* Add Milestone Modal */}
      {isAddMilestoneOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="rounded-2xl bg-slate-900 border border-white/20 p-6 w-full max-w-md shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-bold text-white">Add Relationship Milestone</h3>
              <button onClick={() => setIsAddMilestoneOpen(false)} className="text-white/60 hover:text-white">✕</button>
            </div>
            <form onSubmit={handleCreateMilestone} className="flex flex-col gap-4 mt-4">
              <div>
                <label className="text-xs text-white/80 block mb-1">Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. The Day We Met, Moving In, Anniversary"
                  value={mTitle}
                  onChange={(e) => setMTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 block mb-1">Category</label>
                  <select
                    value={mCategory}
                    onChange={(e) => setMCategory(e.target.value as CoupleMilestone["category"])}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/20 text-white text-sm"
                  >
                    {MILESTONE_CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>{c.icon} {c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs text-white/80 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={mDate}
                    onChange={(e) => setMDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-white/80 block mb-1">Notes / Special Memory</label>
                <textarea
                  rows={2}
                  placeholder="What made this moment unforgettable..."
                  value={mNotes}
                  onChange={(e) => setMNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                />
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setIsAddMilestoneOpen(false)} className="px-4 py-1.5 rounded-xl bg-white/10 text-xs text-white">Cancel</button>
                <button type="submit" className="px-4 py-1.5 rounded-xl bg-pink-500 hover:bg-pink-600 text-xs font-bold text-white shadow">Save Milestone</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}