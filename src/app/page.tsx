"use client";
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from "react";
import dynamic from "next/dynamic";
import {
  AlertCircle, BadgeCheck, BarChart3, Bell, BookOpen, Calendar as CalendarIcon, CheckSquare, Compass, CreditCard, Crown,
  Download, Flame, Frown, Heart, HeartHandshake, HeartPulse, Image as ImageIcon, Layers, LayoutGrid, Leaf, Link2, Lock, MapPin, MessageSquare,
  Palette, Pencil, Scale, Send, ShoppingBag, Skull, Sliders, Smile, Sparkles, Users, Zap,
} from "lucide-react";
import {
  APP_NAME, APP_TAGLINE, CREATOR_EMAIL, LINK_PRICE_NPR, BUNDLE_PRICE_NPR, MOOD_THEMES, MoodKey,
  detectMoodFree, blendThemes, normalizeBrokenEnglish,
  digitalRoot, todayNumber, numerologyAdvice, CURRENCY_RATES,
  WORLD_13, NEPALI_13, ZODIAC_OF_WORLD, festivalsFor, Region,
  relationshipInsights, gregorianToHlubia,
} from "@/lib/soren-core";
import { DEMO_USER, createDemoCoupleData } from "@/lib/demo-data";
import {
  User, Msg, Todo, Diary, LinkItem, CoupleData,
  allUsers, saveUser, getUser, session, setSession,
  invites, addInvite, removeInvite, isInvited,
  paymentsOn, setPaymentsOn, bankInfo, setBankInfo,
  canUseApp, makeCode, coupleData, saveCouple, calcAge,
  setupFirebaseListeners, setupCoupleListener,
  onAuthChange, signUp, signIn, signOut,
  slots, setSlots, SLOT_COUNT, Slot,
  privateMode, setPrivateMode, siteAllows, isCreatorEmail, isVipOrCreator,
  claimBundle, consumeBundleClaim,
  Medication, MedicalRecord, PartnerHealthProfile, CalendarTask,
  CouplePlace, CoupleMilestone, CoupleQuestionAnswer,
  CoupleExpense, CoupleSavingsGoal, CoupleShoppingItem, CoupleMemory, CoupleSyncAnswer,
  AdultVaultState, CoupleVibeStatus,
} from "@/lib/store";
import { firebaseReady } from "@/lib/firebase";
import { encodeEmail } from "@/lib/firebase-client";
import HlubiaScene from "@/components/Scene";
import { LegalModals, CookieConsentBanner } from "@/components/LegalModals";
import MedicalSection from "@/components/MedicalSection";
import Entrance3D from "@/components/Entrance3D";
import BackgroundSelector from "@/components/BackgroundSelector";
import CoupleGames from "@/components/CoupleGames";
import CoupleFinances from "@/components/CoupleFinances";
import SmartGroceries from "@/components/SmartGroceries";
import AestheticScrapbook from "@/components/AestheticScrapbook";
import SoundscapePlayer from "@/components/SoundscapePlayer";
import VibeStatus from "@/components/VibeStatus";
import AdultVault from "@/components/AdultVault";
import HlubiaCalendar from "@/components/HlubiaCalendar";
import MemoryDropCard from "@/components/MemoryDropCard";
import WealthGoalTracker from "@/components/WealthGoalTracker";

function ModuleSkeleton({ label }: { label: string }) {
  return (
    <div className="min-h-[420px] rounded-[20px] bg-[#171233]/75 border border-white/[0.08] p-5 flex flex-col justify-between">
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div className="h-5 w-40 rounded-lg bg-white/[0.06]" />
          <div className="h-6 w-20 rounded-full bg-[#3A2148]/70" />
        </div>
        <div className="text-[11px] uppercase tracking-[0.18em] text-[#F3D7A1]/55">{label}</div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
          <div className="h-24 rounded-xl bg-white/[0.04] border border-white/[0.05]" />
          <div className="h-24 rounded-xl bg-white/[0.04] border border-white/[0.05]" />
          <div className="h-24 rounded-xl bg-white/[0.04] border border-white/[0.05]" />
        </div>
      </div>
      <div className="h-36 rounded-2xl bg-[#0A0714]/45 border border-white/[0.05]" />
    </div>
  );
}

const HluuDairyApp = dynamic(() => import("@/components/hluu-dairy/HluuDairyApp"), {
  ssr: false,
  loading: () => <ModuleSkeleton label="Loading Hluu Dairy" />,
});

const HluLoader = dynamic(() => import("@/components/hluloader/HluLoader"), {
  ssr: false,
  loading: () => <ModuleSkeleton label="Loading HluLoader" />,
});

const PlacesMap = dynamic(() => import("@/components/PlacesMap"), {
  ssr: false,
  loading: () => <ModuleSkeleton label="Loading Map" />,
});

const ModernCalendar = dynamic(() => import("@/components/ModernCalendar"), {
  ssr: false,
  loading: () => <ModuleSkeleton label="Loading Time-Grid Calendar" />,
});
import {
  CELLS_PER_MONTH, EventItem, EventCategory, Recurrence, CATEGORIES, catMeta,
  occursOn, eventsOnDay, upcoming, toICS, parseICS,
  dateKey, parseKey, addDays, startOfDay, todayKey, pad,
  cellToDate, dateToCell, Tracker, emptyTracker, streakInfo, markDay, streakMessage,
} from "@/lib/calendar";

function TopNav({
  onOpenPolicy,
  onLogoClick,
  onOpenEntrance,
  streakCount,
}: {
  onOpenPolicy?: (m: "privacy" | "terms") => void;
  onLogoClick?: () => void;
  onOpenEntrance?: () => void;
  streakCount?: number;
}) {
  return (
    <nav className="fixed top-0 inset-x-0 z-30 px-4 pt-4">
      <div className="pillnav max-w-5xl mx-auto px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
        <button
          onClick={onLogoClick}
          className="flex items-center gap-2 font-black tracking-tight text-white/95 hover:opacity-90 transition cursor-pointer"
        >
          <Heart className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
          <span className="font-serif text-base font-medium text-[#F3D7A1] tracking-wide">{APP_NAME}</span>
        </button>
        <div className="flex items-center gap-3 ml-auto text-xs">
          {streakCount !== undefined && streakCount > 0 && (
            <div
              className="px-2.5 py-1 rounded-full bg-[#3A2148]/70 border border-white/[0.08] text-[#F3D7A1] font-medium flex items-center gap-1"
              title={`${streakCount} Days Shared Streak`}
            >
              <Flame className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
              <span>{streakCount}d</span>
            </div>
          )}
          {onOpenEntrance && (
            <button
              onClick={onOpenEntrance}
              className="px-3 py-1 rounded-full bg-[#3A2148]/60 border border-white/[0.08] text-[#F3D7A1] font-medium hover:bg-[#3A2148] transition flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} /> Sanctuary
            </button>
          )}
          <a
            href={`mailto:${CREATOR_EMAIL}`}
            className="hidden sm:inline-flex items-center gap-1 text-[#F6EFE6]/60 hover:text-[#F3D7A1] transition"
          >
            {CREATOR_EMAIL}
          </a>
          <span className="chip hidden sm:inline-block whitespace-nowrap">
            {privateMode() ? "private · invite-only" : "private by default"}
          </span>
        </div>
      </div>
    </nav>
  );
}

type Tab =
  | "chat"
  | "places"
  | "hluu_dairy"
  | "hluloader"
  | "scrapbook"
  | "finances"
  | "groceries"
  | "games"
  | "calendar"
  | "todo"
  | "medical"
  | "diary"
  | "mood"
  | "vault"
  | "links"
  | "ai"
  | "numero"
  | "social"
  | "pay"
  | "admin"
  | "couple";

type TabDef = {
  k: Tab;
  label: string;
  group: "core" | "spark" | "life" | "more";
  icon: ComponentType<{ className?: string; strokeWidth?: number }>;
};

const TABS: TabDef[] = [
  // Core 4 primary destinations (+ More launcher sheet)
  { k: "chat", label: "Chat", group: "core", icon: MessageSquare },
  { k: "places", label: "Map", group: "core", icon: MapPin },
  { k: "hluu_dairy", label: "Hluu Dairy", group: "core", icon: Layers },
  { k: "hluloader", label: "HluLoader", group: "core", icon: Download },
  // Spark & Memories
  { k: "games", label: "Spark", group: "spark", icon: Zap },
  { k: "scrapbook", label: "Memory Wall", group: "spark", icon: ImageIcon },
  { k: "diary", label: "Diary", group: "spark", icon: BookOpen },
  { k: "mood", label: "Mood", group: "spark", icon: Heart },
  // Life OS
  { k: "calendar", label: "13-Mo Calendar", group: "life", icon: CalendarIcon },
  { k: "todo", label: "Tasks", group: "life", icon: CheckSquare },
  { k: "finances", label: "Money & Goals", group: "life", icon: CreditCard },
  { k: "groceries", label: "Groceries", group: "life", icon: ShoppingBag },
  { k: "medical", label: "Health Vault", group: "life", icon: HeartPulse },
  // Space & Extras
  { k: "numero", label: "Numerology", group: "more", icon: Sliders },
  { k: "ai", label: "Insights", group: "more", icon: Sparkles },
  { k: "vault", label: "Private Vault", group: "more", icon: Lock },
  { k: "links", label: "Saved Links", group: "more", icon: Link2 },
  { k: "social", label: "Import Chat", group: "more", icon: Users },
  { k: "couple", label: "Invite / Link", group: "more", icon: Users },
  { k: "pay", label: "Profile & Plan", group: "more", icon: CreditCard },
  { k: "admin", label: "Admin", group: "more", icon: Crown },
];

const CORE_TABS: { k: Tab; label: string; icon: ComponentType<{ className?: string; strokeWidth?: number }> }[] = [
  { k: "chat", label: "Chat", icon: MessageSquare },
  { k: "places", label: "Map", icon: MapPin },
  { k: "hluu_dairy", label: "Hluu Dairy", icon: Layers },
  { k: "hluloader", label: "HluLoader", icon: Download },
];

const LAUNCHER_SECTIONS: { title: string; keys: Tab[] }[] = [
  { title: "Spark & Memories", keys: ["games", "scrapbook", "diary", "mood"] },
  { title: "Life OS", keys: ["calendar", "todo", "finances", "groceries", "medical"] },
  { title: "Space & Extras", keys: ["numero", "ai", "vault", "links", "social", "couple", "pay", "admin"] },
];

function fbErr(e: unknown): string {
  const c = (e as { code?: string })?.code || "";
  if (c.includes("email-already-in-use")) return "Account exists — please Login.";
  if (c.includes("wrong-password") || c.includes("invalid-credential")) return "Wrong email/password.";
  if (c.includes("user-not-found")) return "No account with this email — Register first.";
  if (c.includes("weak-password")) return "Password too weak — use 6+ characters.";
  if (c.includes("network")) return "Network error — check internet and retry.";
  return "Something went wrong. Retry.";
}

async function wipeCoupleData(code: string): Promise<void> {
  await saveCouple(code, {
    msgs: [], todos: [], diary: [], links: [], moods: {},
    events: [], medications: [], medicalRecords: [], healthProfiles: {}, calendarTasks: [],
    places: [], milestones: [], questions: {}, expenses: [], shoppingList: [],
    memories: [], vibeSync: {}, streak: undefined, importantDocs: [],
    updatedAt: Date.now(),
  });
}

function getTimeGreeting(): string {
  const h = new Date().getHours();
  if (h < 5) return "Sweet dreams";
  if (h < 12) return "Good morning";
  if (h < 17) return "Good afternoon";
  if (h < 21) return "Good evening";
  return "Good night";
}

export default function HlubiaApp() {
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => typeof window !== "undefined" && Boolean(session()));
  const [tab, setTab] = useState<Tab>("chat");
  const [data, setData] = useState<CoupleData>({ msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 });
  const [, setTick] = useState(0);

  // auth form
  const [mode, setMode] = useState<"login" | "register">("register");
  const [spaceMode, setSpaceMode] = useState<"core" | "spark" | "life" | "all">("core");
  const [relationshipMode, setRelationshipMode] = useState<"partner" | "bestie">("partner");
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isMemoryDropOpen, setIsMemoryDropOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [invitedFrom, setInvitedFrom] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join") || sessionStorage.getItem("hlubia_pending_join");
      const fromName = params.get("from") || sessionStorage.getItem("hlubia_pending_from");
      return joinCode ? (fromName || "Your person") : null;
    } catch {
      return null;
    }
  });
  const [f, setF] = useState(() => {
    const base = { name: "", email: "", pass: "", birthday: "2000-01-01", realBirthday: "2000-01-01", region: "Nepal", language: "Nepali-English", gender: "male" as "male" | "female", codeOpt: "create" as "create" | "paste", code: "" };
    if (typeof window === "undefined") return base;
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join") || sessionStorage.getItem("hlubia_pending_join");
      if (joinCode) {
        return { ...base, codeOpt: "paste" as const, code: joinCode.trim().toUpperCase() };
      }
    } catch {}
    return base;
  });
  const [authErr, setAuthErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [activeLegalModal, setActiveLegalModal] = useState<"privacy" | "terms" | "refund" | "cookie" | "deletion" | null>(null);
  const [calendarSubMode, setCalendarSubMode] = useState<"hlubia13" | "interactive" | "lunar13">("hlubia13");
  const [toastMsg, setToastMsg] = useState("");
  const [showEntrance, setShowEntrance] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    try {
      return sessionStorage.getItem("hlubia_entered_v1") !== "1";
    } catch {
      return true;
    }
  });
  const [currentTheme, setCurrentTheme] = useState<string>(() => {
    if (typeof window === "undefined") return "starlight";
    try {
      return localStorage.getItem("hlubia_theme_v1") || localStorage.getItem("soren_theme_v1") || "starlight";
    } catch {
      return "starlight";
    }
  });
  const [isThemeSelectorOpen, setIsThemeSelectorOpen] = useState<boolean>(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const persist = useCallback(async (d: CoupleData) => {
    setData({ ...d });
    if (!isDemoMode && me?.coupleCode) await saveCouple(me.coupleCode, d);
  }, [isDemoMode, me]);

  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join") || sessionStorage.getItem("hlubia_pending_join");
      const fromName = params.get("from") || sessionStorage.getItem("hlubia_pending_from");
      if (joinCode) {
        sessionStorage.setItem("hlubia_pending_join", joinCode.trim().toUpperCase());
        if (fromName) sessionStorage.setItem("hlubia_pending_from", fromName);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!isMoreOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setIsMoreOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isMoreOpen]);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 3200);
  };

  const handleEnterEntrance = (relMode?: "partner" | "bestie") => {
    if (relMode) setRelationshipMode(relMode);
    setShowEntrance(false);
    try { sessionStorage.setItem("hlubia_entered_v1", "1"); } catch {}
  };

  const startDemoMode = () => {
    setIsDemoMode(true);
    setMe({ ...DEMO_USER });
    setData(createDemoCoupleData());
    setShowEntrance(false);
    setTab("chat");
    showToast("Live preview room ready — nothing is saved online.");
  };

  const handleSaveSavingsGoal = async (goal: CoupleSavingsGoal) => {
    const goals = data.savingsGoals || [];
    const idx = goals.findIndex((g) => g.id === goal.id);
    const next = idx >= 0 ? goals.map((g, i) => (i === idx ? goal : g)) : [goal, ...goals];
    await persist({ ...data, savingsGoals: next });
    showToast("Savings goal updated");
  };

  const handleDeleteSavingsGoal = async (id: string) => {
    await persist({ ...data, savingsGoals: (data.savingsGoals || []).filter((g) => g.id !== id) });
    showToast("Goal removed");
  };

  const handleShareInvite = async (u: User) => {
    const origin = typeof window !== "undefined" ? window.location.origin : "https://hlubia.app";
    const url = `${origin}/?join=${encodeURIComponent(u.coupleCode)}&from=${encodeURIComponent(u.name)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${u.name} invited you to Hlubia`, text: "Join my private space on Hlubia.", url });
        return;
      }
    } catch {}
    try {
      await navigator.clipboard.writeText(url);
      showToast("Invite link copied");
    } catch {
      showToast(`Invite code: ${u.coupleCode}`);
    }
  };

  const handleSelectTheme = async (themeId: string) => {
    setCurrentTheme(themeId);
    try { localStorage.setItem("hlubia_theme_v1", themeId); } catch {}
    if (me?.coupleCode) {
      await persist({ ...data, activeBackground: themeId });
    }
    showToast("Atmosphere updated ");
  };

  const handleSavePlace = async (place: CouplePlace) => {
    const places = data.places || [];
    const idx = places.findIndex((p) => p.id === place.id);
    const nextPlaces = idx >= 0 ? places.map((p, i) => (i === idx ? place : p)) : [place, ...places];
    await persist({ ...data, places: nextPlaces });
    showToast("Place saved to our map ✓");
  };
  const handleDeletePlace = async (id: string) => {
    const nextPlaces = (data.places || []).filter((p) => p.id !== id);
    await persist({ ...data, places: nextPlaces });
    showToast("Place removed from map");
  };
  const handleToggleVisited = async (id: string) => {
    const places = (data.places || []).map((p) => {
      if (p.id !== id) return p;
      const nextStatus: "wishlist" | "visited" = p.status === "visited" ? "wishlist" : "visited";
      return {
        ...p,
        status: nextStatus,
        visitedDate: nextStatus === "visited" ? new Date().toISOString().split("T")[0] : undefined,
      };
    });
    await persist({ ...data, places });
    showToast("Travel status updated ✓");
  };

  const handleSaveAnswer = async (date: string, question: string, text: string) => {
    if (!me) return;
    const questions = { ...(data.questions || {}) };
    const prev = questions[date] || { date, question, answers: {} };
    questions[date] = {
      ...prev,
      question,
      answers: {
        ...prev.answers,
        [me.email.toLowerCase()]: { text, answeredAt: Date.now() },
      },
    };
    await persist({ ...data, questions });
    showToast("Answer locked in ✓");
  };
  const handleSaveMilestone = async (milestone: CoupleMilestone) => {
    const milestones = data.milestones || [];
    const idx = milestones.findIndex((m) => m.id === milestone.id);
    const nextM = idx >= 0 ? milestones.map((m, i) => (i === idx ? milestone : m)) : [...milestones, milestone];
    await persist({ ...data, milestones: nextM });
    showToast("Milestone saved ✓");
  };
  const handleDeleteMilestone = async (id: string) => {
    const nextM = (data.milestones || []).filter((m) => m.id !== id);
    await persist({ ...data, milestones: nextM });
    showToast("Milestone removed");
  };
  const handleSendLovePing = async (emoji: string) => {
    if (!me) return;
    const pingMsg: Msg = {
      id: String(Date.now()),
      from: me.email,
      text: ` Sent a Realtime Love Pulse: ${emoji}`,
      ts: Date.now(),
      likes: [],
    };
    await persist({ ...data, msgs: [...data.msgs, pingMsg] });
    showToast(`Love pulse ${emoji} delivered to partner!`);
  };

  const handleSaveMedication = async (med: Medication) => {
    const meds = data.medications || [];
    const idx = meds.findIndex((m) => m.id === med.id);
    const nextMeds = idx >= 0 ? meds.map((m, i) => (i === idx ? med : m)) : [med, ...meds];
    await persist({ ...data, medications: nextMeds });
    showToast("Medication saved ✓");
  };
  const handleDeleteMedication = async (id: string) => {
    const nextMeds = (data.medications || []).filter((m) => m.id !== id);
    await persist({ ...data, medications: nextMeds });
    showToast("Medication removed");
  };
  const handleSaveRecord = async (rec: MedicalRecord) => {
    const recs = data.medicalRecords || [];
    const idx = recs.findIndex((r) => r.id === rec.id);
    const nextRecs = idx >= 0 ? recs.map((r, i) => (i === idx ? rec : r)) : [rec, ...recs];
    await persist({ ...data, medicalRecords: nextRecs });
    showToast("Medical file saved ✓");
  };
  const handleDeleteRecord = async (id: string) => {
    const nextRecs = (data.medicalRecords || []).filter((r) => r.id !== id);
    await persist({ ...data, medicalRecords: nextRecs });
    showToast("Medical record deleted");
  };
  const handleSaveProfile = async (email: string, prof: PartnerHealthProfile) => {
    const healthProfiles = { ...(data.healthProfiles || {}), [email.toLowerCase()]: prof };
    await persist({ ...data, healthProfiles });
    showToast("Health profile updated ✓");
  };

  const handleSaveEvent = async (ev: EventItem) => {
    const evs = data.events || [];
    const idx = evs.findIndex((e) => e.id === ev.id);
    const nextEvs = idx >= 0 ? evs.map((e, i) => (i === idx ? ev : e)) : [ev, ...evs];
    await persist({ ...data, events: nextEvs });
    showToast("Calendar event saved ✓");
  };
  const handleDeleteEvent = async (id: string) => {
    const nextEvs = (data.events || []).filter((e) => e.id !== id);
    await persist({ ...data, events: nextEvs });
    showToast("Calendar event deleted");
  };
  const handleSaveTask = async (task: CalendarTask) => {
    const tasks = data.calendarTasks || [];
    const idx = tasks.findIndex((t) => t.id === task.id);
    const nextTasks = idx >= 0 ? tasks.map((t, i) => (i === idx ? task : t)) : [task, ...tasks];
    await persist({ ...data, calendarTasks: nextTasks });
    showToast("Task backlog updated ✓");
  };
  const handleDeleteTask = async (id: string) => {
    const nextTasks = (data.calendarTasks || []).filter((t) => t.id !== id);
    await persist({ ...data, calendarTasks: nextTasks });
    showToast("Task deleted");
  };
  const handleBatchUpdateTasks = async (tasks: CalendarTask[]) => {
    await persist({ ...data, calendarTasks: tasks });
  };

  // --- Couple Finances Handlers ---
  const handleSaveExpense = async (expense: CoupleExpense) => {
    const expenses = data.expenses || [];
    const idx = expenses.findIndex((e) => e.id === expense.id);
    const nextExpenses = idx >= 0 ? expenses.map((e, i) => (i === idx ? expense : e)) : [expense, ...expenses];
    await persist({ ...data, expenses: nextExpenses });
    showToast("Expense logged ✓");
  };
  const handleDeleteExpense = async (id: string) => {
    const nextExpenses = (data.expenses || []).filter((e) => e.id !== id);
    await persist({ ...data, expenses: nextExpenses });
    showToast("Expense deleted");
  };

  // --- Smart Groceries Handlers ---
  const handleSaveShoppingItem = async (item: CoupleShoppingItem) => {
    const list = data.shoppingList || [];
    const idx = list.findIndex((i) => i.id === item.id);
    const nextList = idx >= 0 ? list.map((i, idx2) => (idx2 === idx ? item : i)) : [item, ...list];
    await persist({ ...data, shoppingList: nextList });
    showToast("Item added to basket ✓");
  };
  const handleDeleteShoppingItem = async (id: string) => {
    const nextList = (data.shoppingList || []).filter((i) => i.id !== id);
    await persist({ ...data, shoppingList: nextList });
  };
  const handleToggleShoppingItem = async (id: string) => {
    const nextList = (data.shoppingList || []).map((i) => (i.id === id ? { ...i, done: !i.done } : i));
    await persist({ ...data, shoppingList: nextList });
  };
  const handleClearCompletedShopping = async () => {
    const nextList = (data.shoppingList || []).filter((i) => !i.done);
    await persist({ ...data, shoppingList: nextList });
    showToast("Completed items cleared ✓");
  };

  // --- Aesthetic Memories Handlers ---
  const handleSaveMemory = async (memory: CoupleMemory) => {
    const mems = data.memories || [];
    const idx = mems.findIndex((m) => m.id === memory.id);
    const nextMems = idx >= 0 ? mems.map((m, i) => (i === idx ? memory : m)) : [memory, ...mems];
    await persist({ ...data, memories: nextMems });
    showToast("Polaroid pinned to wall ");
  };
  const handleDeleteMemory = async (id: string) => {
    const nextMems = (data.memories || []).filter((m) => m.id !== id);
    await persist({ ...data, memories: nextMems });
    showToast("Memory removed");
  };
  const handleToggleMemoryLike = async (id: string) => {
    if (!me) return;
    const nextMems = (data.memories || []).map((m) => {
      if (m.id !== id) return m;
      const currentLikes = m.likes || [];
      const hasLiked = currentLikes.includes(me.email);
      const nextLikes = hasLiked ? currentLikes.filter((e) => e !== me.email) : [...currentLikes, me.email];
      return { ...m, likes: nextLikes };
    });
    await persist({ ...data, memories: nextMems });
  };

  // --- Vibe Sync Handlers ---
  const handleSaveSyncAnswer = async (questionId: string, pick: "A" | "B") => {
    if (!me) return;
    const vibeSync = { ...(data.vibeSync || {}) };
    const prev = vibeSync[questionId] || { id: questionId, answers: {} };
    vibeSync[questionId] = {
      ...prev,
      answers: {
        ...prev.answers,
        [me.email]: pick,
      },
    };
    await persist({ ...data, vibeSync });
    showToast("Choice locked in ");
  };

  const handleSetVibe = async (emoji: string, text: string) => {
    if (!me) return;
    const vibeStatus = {
      ...(data.vibeStatus || {}),
      [me.email.toLowerCase()]: { emoji, text, ts: Date.now() },
    };
    await persist({ ...data, vibeStatus });
    showToast(`Vibe broadcasted: ${emoji} ${text}`);
  };

  const handleUpdateVault = async (vaultState: AdultVaultState) => {
    await persist({ ...data, adultVault: vaultState });
    showToast("Intimacy Vault updated ✓");
  };

  const handleDataDeletion = async () => {
    if (!me) return;
    await wipeCoupleData(me.coupleCode);
    await doLogout();
    alert("All account data, couple messages, finances, memories, medical records, and calendar items have been completely deleted.");
  };

  useEffect(() => {
    const s = session();
    try {
      setupFirebaseListeners(null);
    } catch {
      // Ignore Firebase startup failure so offline/local mode still opens cleanly
    }
    const rerender = () => setTick((t) => t + 1);
    const evts = ["soren-users-updated", "soren-invites-updated", "soren-payments-updated", "soren-bank-updated"];
    evts.forEach((e) => window.addEventListener(e, rerender));
    const h = (e: Event) => {
      const code = (e as CustomEvent).detail;
      if (me?.coupleCode && code === me.coupleCode) setData({ ...coupleData(code) });
    };
    window.addEventListener("soren-couple", h);
    let un = () => {};
    try {
      un = onAuthChange(async (u) => {
        if (u) {
          setMe(u);
          setSession(u.email);
          try { setupCoupleListener(u.coupleCode); } catch {}
          setData({ ...coupleData(u.coupleCode) });
        }
        setLoading(false);
      });
    } catch {
      queueMicrotask(() => setLoading(false));
    }
    // fallback resume while auth restores
    if (s) {
      getUser(s)
        .then((u) => {
          if (u) {
            setMe(u);
            try { setupCoupleListener(u.coupleCode); } catch {}
            setData({ ...coupleData(u.coupleCode) });
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
    const to = setTimeout(() => setLoading(false), 1500);
    return () => { un(); clearTimeout(to); window.removeEventListener("soren-couple", h); evts.forEach((e) => window.removeEventListener(e, rerender)); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Automatic Couple Streak Tracker
  useEffect(() => {
    if (!me?.coupleCode) return;
    const today = new Date().toISOString().split("T")[0];
    const prevStreak = data.streak || { count: 1, lastActiveDate: today, longestStreak: 1 };

    if (prevStreak.lastActiveDate === today) return;

    const last = new Date(prevStreak.lastActiveDate);
    const curr = new Date(today);
    const diff = Math.round((curr.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));

    let nextCount = prevStreak.count;
    if (diff === 1) {
      nextCount += 1;
    } else if (diff > 1) {
      nextCount = 1;
    }
    const nextLongest = Math.max(nextCount, prevStreak.longestStreak || 1);
    const nextStreak = {
      count: nextCount,
      lastActiveDate: today,
      longestStreak: nextLongest,
    };
    const timer = window.setTimeout(() => {
      void persist({ ...data, streak: nextStreak });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.coupleCode, data.updatedAt]);

  // 60fps active-stage tilt: rAF-gated, zero querySelectorAll, honors prefers-reduced-motion
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let rafId = 0;
    const el = stageRef.current;
    if (!el) return;

    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      if (rafId) return;
      const cx = e.clientX;
      const cy = e.clientY;
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        const target = stageRef.current;
        if (!target) return;
        const r = target.getBoundingClientRect();
        const rx = ((cy - r.top) / r.height - 0.5) * 2.5;
        const ry = (0.5 - (cx - r.left) / r.width) * 2.5;
        target.style.transform = `perspective(1200px) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
      });
    };

    const onLeave = () => {
      if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
      if (stageRef.current) stageRef.current.style.transform = "";
    };

    el.addEventListener("pointermove", onMove, { passive: true });
    el.addEventListener("pointerleave", onLeave, { passive: true });
    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
    };
  }, [me, tab]);

  // ---- mood theme engine ----
  const safeMsgs = useMemo(() => (Array.isArray(data.msgs) ? data.msgs : []), [data.msgs]);
  const aiMood = useMemo(() => detectMoodFree(safeMsgs.map((m) => m.text)), [safeMsgs]);
  const manualMood = (me?.manualMood as MoodKey) || "loving";
  const blended = useMemo(() => blendThemes(manualMood, aiMood.mood), [manualMood, aiMood.mood]);
  const hlubiaToday = useMemo(() => gregorianToHlubia(new Date()), []);
  const insights = useMemo(() => relationshipInsights(safeMsgs.map((m) => ({ from: m.from, text: m.text }))), [safeMsgs]);

  const doRegister = async () => {
    setAuthErr("");
    if (!f.name || !f.email || !f.pass) { setAuthErr("Fill name, email, password."); return; }
    if (f.pass.length < 6) { setAuthErr("Password must be 6+ characters."); return; }
    const age = calcAge(f.realBirthday);
    if (age < 15) {
      setAuthErr("Access Denied: You must be at least 15 years old to use Hlubia.");
      return;
    }
    if (!ageConsent) {
      setAuthErr("Please confirm that you are at least 15 years old and accept the Terms & Privacy Policy.");
      return;
    }
    if (f.birthday !== f.realBirthday) {
      if (!confirm("You entered two different birthdays. Use REAL birthday for numerology? Click OK to continue with REAL birthday.")) return;
    }
    setBusy(true);
    try {
      // invite-only gate: site is private unless creator opens it
      if (!siteAllows(f.email)) { setAuthErr("Hlubia is private right now. Only invited emails can enter — ask the creator to add you."); return; }
      const existing = await getUser(f.email);
      if (existing) { setAuthErr("Account exists — please Login."); return; }
      const isCreator = f.email.toLowerCase() === CREATOR_EMAIL;
      let code = "";
      let partner: string | null = null;
      if (!isCreator && f.codeOpt === "paste" && f.code) {
        const users = allUsers();
        const owner = Object.values(users).find((u) => u.coupleCode === f.code.trim());
        if (!owner) { setAuthErr("Code not found (needs internet to look up). Ask partner for correct code or Create new."); return; }
        code = owner.coupleCode; partner = owner.email.toLowerCase();
        await saveUser({ ...owner, partnerEmail: f.email.toLowerCase() });
      } else {
        code = makeCode();
      }
      const age = calcAge(f.realBirthday);
      const claimed = await consumeBundleClaim(f.email.toLowerCase());
      const u: User = {
        email: f.email.toLowerCase(), name: f.name, pass: f.pass,
        birthday: f.birthday, realBirthday: f.realBirthday, age,
        coupleCode: code, partnerEmail: partner,
        paid: isCreator || isInvited(f.email) || claimed, payType: claimed ? "together" : isCreator || isInvited(f.email) ? "free" : null, paidAt: claimed ? Date.now() : undefined, linkCount: partner ? 1 : 0,
        createdAt: Date.now(), region: f.region, language: f.language, manualMood: "loving",
        gender: f.gender, relationshipType: relationshipMode, trackers: f.gender === "male" ? { [encodeEmail(f.email.toLowerCase())]: emptyTracker() } : {},
      };
      const { email: regEmail, pass: regPass, ...profile } = u;
      await signUp(regEmail, regPass, profile);
      setSession(u.email); setMe(u);
      setupCoupleListener(code);
      await saveCouple(code, coupleData(code));
      setData({ ...coupleData(code) });
    } catch (e) { setAuthErr(fbErr(e)); }
    finally { setBusy(false); }
  };
  const doLogin = async () => {
    setAuthErr(""); setBusy(true);
    try {
      if (!siteAllows(f.email)) { setAuthErr("Hlubia is private right now. Only invited emails can enter."); return; }
      await signIn(f.email, f.pass);
      const u = await getUser(f.email);
      if (!u) { setAuthErr("Signed in but profile missing — Register first."); return; }
      // bundle claim: partner paid for both -> unlock now
      if (!u.paid && (await consumeBundleClaim(u.email))) {
        const unlocked = { ...u, paid: true, payType: "together" as const, paidAt: Date.now() };
        await saveUser(unlocked);
        setSession(unlocked.email); setMe(unlocked);
        setupCoupleListener(unlocked.coupleCode);
        setData({ ...coupleData(unlocked.coupleCode) });
        return;
      }
      setSession(u.email); setMe(u);
      setupCoupleListener(u.coupleCode);
      setData({ ...coupleData(u.coupleCode) });
    } catch (e) { setAuthErr(fbErr(e)); }
    finally { setBusy(false); }
  };
  const doLogout = async () => {
    if (isDemoMode) { setIsDemoMode(false); setMe(null); setData({ msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 }); return; }
    try { await signOut(); } catch { /* noop */ } setSession(null); setMe(null);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "radial-gradient(120% 90% at 50% 30%, #2a1c3f 0%, #120c22 55%, #0a0714 100%)" }}>
        <div className="text-center animate-fadeIn px-6">
          <Heart className="w-8 h-8 text-[#E7A0B6] mx-auto mb-3" strokeWidth={1.5} />
          <div className="font-serif text-4xl text-[#F3D7A1] tracking-wide">{APP_NAME}</div>
          <div className="mt-2 text-[10px] tracking-[0.32em] uppercase text-[#F6EFE6]/45">Opening your sanctuary</div>
          <div className="mx-auto mt-5 h-px w-28 bg-gradient-to-r from-transparent via-[#F3D7A1]/50 to-transparent" />
          <button
            type="button"
            onClick={() => setLoading(false)}
            className="mt-6 text-[11px] tracking-wider uppercase text-[#F3D7A1]/70 hover:text-[#F3D7A1] transition-colors"
          >
            Enter now
          </button>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 pb-32 sm:pb-4">
        {showEntrance && (
          <Entrance3D
            onEnter={handleEnterEntrance}
            onTryDemo={startDemoMode}
            invitedFrom={invitedFrom}
          />
        )}
        <HlubiaScene mood={MOOD_THEMES.loving.primary} themeId={currentTheme} variant="room" />
        <TopNav onOpenEntrance={() => setShowEntrance(true)} />

        <div className="relative glass anim-rise w-full max-w-md rounded-[26px] px-7 py-8 mt-16">
          {invitedFrom && (
            <div className="mb-4 rounded-xl bg-[#3A2148]/70 border border-[#E7A0B6]/35 px-3.5 py-2.5 text-center text-xs text-[#F6EFE6]">
              <span className="font-semibold text-[#F3D7A1]">{invitedFrom}</span> invited you into Hlubia.
            </div>
          )}
          {/* Brand Header */}
          <div className="text-center mb-6">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#3A2148]/60 border border-white/[0.08] text-[#F3D7A1] text-[10px] font-medium uppercase tracking-[0.18em] mb-3">
              Connect · Remember · Organize
            </div>
            <h1 className="heading-section text-3xl text-[#F3D7A1]">
              {mode === "register" ? "Create your space" : "Welcome back"}
            </h1>
            <p className="text-sm text-[#F6EFE6]/65 mt-1.5 body-editorial mx-auto">
              {APP_TAGLINE}
            </p>
            <p className="text-xs text-[#F6EFE6]/65 mt-2">
              {mode === "register" ? "Already have a room?" : "New to Hlubia?"}{" "}
              <button onClick={() => { setMode(mode === "register" ? "login" : "register"); setAuthErr(""); }} className="text-[#E7A0B6] link-underline font-medium cursor-pointer">
                {mode === "register" ? "Sign In" : "Sign Up"}
              </button>
            </p>
          </div>

          {mode === "register" ? (
            <div className="space-y-3 text-sm">
              <input placeholder="Your name" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <input placeholder="Password (6+ chars)" type="password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} className="glass-input w-full px-4 py-2.5" />

              <div className="grid grid-cols-2 gap-3 pt-1">
                <label className="block text-[11px] font-bold text-white/80">Birthday
                  <input type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} className="glass-input w-full px-3 py-2 mt-1" /></label>
                <label className="block text-[11px] font-bold text-white/80">Real REAL birthday
                  <input type="date" value={f.realBirthday} onChange={(e) => setF({ ...f, realBirthday: e.target.value })} className="glass-input w-full px-3 py-2 mt-1" /></label>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <select value={f.region} onChange={(e) => setF({ ...f, region: e.target.value })} className="w-full px-3 py-2.5 text-sm">
                  {["Nepal", "India", "China", "EU", "All"].map((r) => <option key={r}>{r}</option>)}
                </select>
                <select value={f.language} onChange={(e) => setF({ ...f, language: e.target.value })} className="w-full px-3 py-2.5 text-sm">
                  {["Nepali-English", "Hindi-English", "Malay-English", "Vietnamese-English", "Chinese-English", "English"].map((r) => <option key={r}>{r}</option>)}
                </select>
              </div>

              <div>
                <div className="text-[11px] font-semibold text-[#F6EFE6]/75 mb-1">Space type</div>
                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  <button type="button" onClick={() => setRelationshipMode("partner")} className={`py-2 text-xs font-medium rounded-lg border ${relationshipMode === "partner" ? "tabpill-active" : "tabpill"}`}>Partner</button>
                  <button type="button" onClick={() => setRelationshipMode("bestie")} className={`py-2 text-xs font-medium rounded-lg border ${relationshipMode === "bestie" ? "tabpill-active" : "tabpill"}`}>Best Friends</button>
                </div>
                <div className="text-[11px] font-semibold text-[#F6EFE6]/75 mb-1">I am a</div>
                <div className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button
                      type="button"
                      key={g}
                      onClick={() => setF({ ...f, gender: g })}
                      className={`py-2 text-xs font-semibold rounded-lg border ${f.gender === g ? "tabpill-active" : "tabpill"}`}
                    >
                      {g === "male" ? "Man / Boy" : "Woman / Girl"}
                    </button>
                  ))}
                </div>
                {f.gender === "male" && <p className="text-[10px] text-[#F6EFE6]/50 mt-1.5">Includes your private self-mastery streak tracker.</p>}
              </div>

              <div className="glass-soft rounded-xl p-3">
                <div className="text-xs font-semibold mb-1.5 text-[#F6EFE6]/90">Link with your person? <span className="font-normal text-[#F6EFE6]/50">(optional)</span></div>
                <label className="text-xs flex gap-2 items-center py-0.5"><input type="radio" checked={f.codeOpt === "create"} onChange={() => setF({ ...f, codeOpt: "create" })} /> Create new code</label>
                <label className="text-xs flex gap-2 items-center py-0.5"><input type="radio" checked={f.codeOpt === "paste"} onChange={() => setF({ ...f, codeOpt: "paste" })} /> Paste invite code</label>
                {f.codeOpt === "paste" && <input placeholder="HLUBIA-XXXXX" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} className="glass-input w-full px-3 py-2 mt-1.5" />}
              </div>

              {/* Age & COPPA Consent Checkbox */}
              <div className="pt-1">
                <label className="flex items-start gap-2 text-xs text-white/80 select-none cursor-pointer">
                  <input
                    type="checkbox"
                    checked={ageConsent}
                    onChange={(e) => setAgeConsent(e.target.checked)}
                    className="mt-0.5 rounded"
                  />
                  <span>
                    I confirm I am at least 15 years old and agree to the{" "}
                    <button
                      type="button"
                      onClick={() => setActiveLegalModal("terms")}
                      className="underline text-[#DFC49D] hover:text-[#F7E8D0] font-medium"
                    >
                      Terms of Service
                    </button>{" "}
                    and{" "}
                    <button
                      type="button"
                      onClick={() => setActiveLegalModal("privacy")}
                      className="underline text-[#DFC49D] hover:text-[#F7E8D0] font-medium"
                    >
                      Privacy Policy
                    </button>
                    .
                  </span>
                </label>
              </div>

              <button onClick={doRegister} disabled={busy} className="btn-grad w-full py-3.5 text-sm disabled:opacity-50">{busy ? "Creating…" : "Create My Space"}</button>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <input placeholder="Password" type="password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <button onClick={doLogin} disabled={busy} className="btn-grad w-full py-3.5 text-sm disabled:opacity-50">{busy ? "Signing in…" : "Enter Your Space"}</button>
            </div>
          )}

          {authErr && <p className="text-rose-200 text-xs mt-3 text-center">{authErr}</p>}

          <div className="divider my-5">or continue with</div>
          <div className="flex justify-center gap-4">
            <button className="social-btn" title="Google">G</button>
            <button className="social-btn" title="Facebook">f</button>
            <button className="social-btn" title="Instagram">◎</button>
          </div>
          <p className="text-[10px] text-[#F6EFE6]/45 text-center mt-5">Private realtime sync · zero ads · zero location surveillance</p>
          <button
            type="button"
            onClick={startDemoMode}
            className="mt-3 w-full py-2.5 px-4 rounded-xl bg-white/[0.04] hover:bg-[#3A2148]/60 border border-white/[0.08] text-xs font-medium text-[#F3D7A1] transition cursor-pointer"
          >
            Preview live room (no signup)
          </button>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-[10px] text-white/55 mt-3">
            <button onClick={() => setActiveLegalModal("privacy")} className="underline hover:text-white transition">Privacy</button>
            <span>•</span>
            <button onClick={() => setActiveLegalModal("terms")} className="underline hover:text-white transition">Terms</button>
            <span>•</span>
            <button onClick={() => setActiveLegalModal("refund")} className="underline hover:text-white transition">Refunds</button>
            <span>•</span>
            <button onClick={() => setActiveLegalModal("cookie")} className="underline hover:text-white transition">Cookies</button>
          </div>
          <p className="text-[10px] text-white/40 text-center mt-3">{APP_NAME} • {CREATOR_EMAIL}</p>
        </div>

        <LegalModals
          activeModal={activeLegalModal}
          onClose={() => setActiveLegalModal(null)}
          onConfirmDeletion={handleDataDeletion}
        />
        <CookieConsentBanner onOpenPolicy={() => setActiveLegalModal("cookie")} />
        <SoundscapePlayer />
      </div>
    );
  }

  const locked = isDemoMode ? false : !canUseApp(me);
  const refresh = async () => { if (isDemoMode) return; const u = await getUser(me.email); if (u) setMe(u); setData({ ...coupleData(me.coupleCode) }); };
  const refreshVoid = () => { void refresh(); };
  const visibleTabs = TABS.filter((t) => {
    if (t.k === "admin" && !isVipOrCreator(me.email)) return false;
    if (spaceMode === "all") return true;
    return t.group === spaceMode;
  });
  const isMoreTabActive = !CORE_TABS.some((c) => c.k === tab);

  return (
    <div className="min-h-screen overflow-x-hidden">
      {showEntrance && (
        <Entrance3D
          onEnter={handleEnterEntrance}
          partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined}
        />
      )}
      <BackgroundSelector
        currentTheme={currentTheme}
        onSelectTheme={handleSelectTheme}
        isOpen={isThemeSelectorOpen}
        onClose={() => setIsThemeSelectorOpen(false)}
      />
      <HlubiaScene
        mood={MOOD_THEMES[aiMood.mood].primary}
        themeId={currentTheme}
        variant={tab === "places" ? "balcony" : "room"}
      />
      <div className="relative">
      <header className="sticky top-0 z-20 px-3 py-2.5 shrink-0">
        <div className="max-w-5xl mx-auto pillnav hd-chrome px-4 flex items-center justify-between gap-3 whitespace-nowrap overflow-hidden">
          <button
            onClick={() => setTab("chat")}
            className="flex items-center gap-2 tracking-wide text-lg text-[#F3D7A1] hover:opacity-90 transition cursor-pointer shrink-0"
            title="Home"
          >
            <Heart className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
            <span className="font-serif font-medium">{APP_NAME}</span>
          </button>
          <div className="text-[11px] text-[#F6EFE6]/55 hidden md:flex items-center gap-2 truncate min-w-0">
            <span>{hlubiaToday.monthName} {hlubiaToday.day}</span>
            <span>·</span>
            <span className="truncate">{me.name} &amp; {me.partnerEmail ? me.partnerEmail.split("@")[0] : "waiting"}</span>
            <span className="text-[#E7A0B6]/80 font-mono text-[10px]">{me.coupleCode}</span>
          </div>
          <div className="ml-auto flex items-center gap-2 shrink-0">
            {data.streak && data.streak.count > 0 && (
              <div
                className="px-2.5 py-1 rounded-full bg-[#3A2148]/70 border border-white/[0.08] text-[#F3D7A1] text-xs font-medium flex items-center gap-1 hd-tnum"
                title={`${data.streak.count} consecutive days`}
              >
                <Flame className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
                <span>{data.streak.count}d</span>
              </div>
            )}
            <button
              onClick={() => setIsMemoryDropOpen(true)}
              className="text-[11px] px-2.5 py-1 rounded-full bg-[#E7A0B6] text-[#0A0714] font-semibold flex items-center gap-1 hover:brightness-105 transition cursor-pointer"
              title="Open Memory Drop Recap Card"
            >
              <ImageIcon className="w-3 h-3" strokeWidth={1.8} />
              <span className="hidden sm:inline">Memory Drop</span>
            </button>
            <button
              onClick={() => setIsThemeSelectorOpen(true)}
              className="hidden sm:flex text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#3A2148]/70 border border-white/[0.08] text-[#F6EFE6]/75 items-center gap-1 transition cursor-pointer"
              title="Scene Theme"
            >
              <Palette className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
            </button>
            <button
              onClick={() => setShowEntrance(true)}
              className="hidden sm:flex text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#3A2148]/70 border border-white/[0.08] text-[#F6EFE6]/75 items-center gap-1 transition cursor-pointer"
              title="Room Splash"
            >
              <Sparkles className="w-3 h-3 text-[#F3D7A1]" strokeWidth={1.5} />
              <span>Room</span>
            </button>
            <button onClick={doLogout} className="text-[11px] px-3 py-1 rounded-full bg-white/[0.05] hover:bg-[#C4786A]/25 border border-white/[0.08] text-[#F6EFE6]/75 transition cursor-pointer">
              {isDemoMode ? "Exit Preview" : "Leave"}
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-5xl mx-auto p-3 pb-24 sm:pb-12">
        {isDemoMode && (
          <div className="mb-3 px-4 py-2.5 rounded-xl bg-[#3A2148]/70 border border-[#E7A0B6]/35 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-[#F6EFE6]/85">Preview room · Aarav &amp; Maya (nothing saved online)</span>
            <button onClick={() => { setIsDemoMode(false); setMe(null); setMode("register"); setShowEntrance(false); }} className="px-3 py-1 rounded-lg bg-[#E7A0B6] text-[#0A0714] font-semibold cursor-pointer">
              Create my real space
            </button>
          </div>
        )}
        {toastMsg && (
          <div className="mb-3 px-4 py-2 rounded-xl bg-[#3A2148] border border-[#E7A0B6]/35 text-[#F6EFE6] text-xs font-medium flex items-center justify-between">
            <span>{toastMsg}</span>
            <button onClick={() => setToastMsg("")} className="text-[#F6EFE6]/70 hover:text-white cursor-pointer">✕</button>
          </div>
        )}

        {/* Quiet Welcome Hero — Chat tab */}
        {tab === "chat" && (
          <div className="mb-4 text-center py-3">
            <h2 className="heading-display text-3xl sm:text-4xl text-[#F3D7A1]">
              {getTimeGreeting()}, {me.name.split(" ")[0]}
            </h2>
            <p className="text-xs sm:text-sm text-[#F6EFE6]/60 mt-1 mx-auto">
              {me.partnerEmail
                ? `Your world, shared with ${me.partnerEmail.split("@")[0]}`
                : "Invite your person to save this seat."}
            </p>
            {!isDemoMode && !me.partnerEmail && (
              <button
                onClick={() => void handleShareInvite(me)}
                className="mt-3 px-4 py-1.5 rounded-full bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold hover:brightness-105 transition cursor-pointer"
              >
                Invite your person
              </button>
            )}
          </div>
        )}

        {/* Presence Strip */}
        <VibeStatus
          myEmail={me.email}
          partnerEmail={me.partnerEmail || undefined}
          partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined}
          vibeStatus={data.vibeStatus}
          onSetVibe={handleSetVibe}
          onSendLovePulse={handleSendLovePing}
        />

        {/* Sleek Single-Row Mode Pills & Minimal Desktop Launcher Rail */}
        <div className="hidden sm:flex items-center justify-between gap-2 mb-2.5 overflow-x-auto no-scrollbar">
          <div className="inline-flex p-1 rounded-full bg-[#171233]/80 border border-white/[0.08] shrink-0">
            {([
              { id: "core", label: "Core" },
              { id: "spark", label: "Spark" },
              { id: "life", label: "Life" },
              { id: "all", label: "All" },
            ] as const).map((g) => (
              <button
                key={g.id}
                type="button"
                onClick={() => setSpaceMode(g.id)}
                className={`px-3.5 py-1 rounded-full text-xs font-medium transition cursor-pointer whitespace-nowrap ${
                  spaceMode === g.id ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
                }`}
              >
                {g.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            {visibleTabs.map((t) => (
              <button
                key={t.k}
                onClick={() => setTab(t.k)}
                className={`tabpill inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-3 py-1.5 transition cursor-pointer shrink-0 ${
                  tab === t.k ? "tabpill-active" : ""
                }`}
              >
                <t.icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                {t.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setIsMoreOpen(true)}
              className={`tabpill inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-3 py-1.5 transition cursor-pointer shrink-0 ${
                isMoreTabActive && spaceMode === "core" ? "tabpill-active" : ""
              }`}
              title="Open Launcher"
            >
              <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.5} />
              More
            </button>
          </div>
        </div>

        {locked ? (
          <Paywall me={me} onRefresh={refreshVoid} />
        ) : (
          <div ref={stageRef} key={tab} className="glass tilt rounded-[22px] p-4 min-h-[60vh] anim-rise">
            {tab === "chat" && <Chat me={me} data={data} persist={persist} />}
            {tab === "hluu_dairy" && (
              <HluuDairyApp onBack={() => setTab("chat")} onToast={showToast} />
            )}
            {tab === "hluloader" && (
              <HluLoader onBack={() => setTab("chat")} onToast={(msg) => showToast(msg)} />
            )}
            {tab === "scrapbook" && (
              <AestheticScrapbook
                memories={data.memories || []}
                userEmail={me.email}
                partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : ""}
                onSaveMemory={handleSaveMemory}
                onDeleteMemory={handleDeleteMemory}
                onToggleLike={handleToggleMemoryLike}
              />
            )}
            {tab === "finances" && (
              <div className="space-y-4">
                <WealthGoalTracker
                  goals={data.savingsGoals || []}
                  onSaveGoal={handleSaveSavingsGoal}
                  onDeleteGoal={handleDeleteSavingsGoal}
                />
                <CoupleFinances
                  expenses={data.expenses || []}
                  userEmail={me.email}
                  partnerEmail={me.partnerEmail || ""}
                  partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : ""}
                  onSaveExpense={handleSaveExpense}
                  onDeleteExpense={handleDeleteExpense}
                />
              </div>
            )}
            {tab === "groceries" && (
              <SmartGroceries
                items={data.shoppingList || []}
                userEmail={me.email}
                partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : ""}
                onSaveItem={handleSaveShoppingItem}
                onDeleteItem={handleDeleteShoppingItem}
                onToggleItem={handleToggleShoppingItem}
                onClearCompleted={handleClearCompletedShopping}
              />
            )}
            {tab === "todo" && <Todos me={me} data={data} persist={persist} />}
            {tab === "diary" && <DiaryUI me={me} data={data} persist={persist} />}
            {tab === "mood" && <MoodUI me={me} setMe={setMe} data={data} persist={persist} aiMood={aiMood} />}
            {tab === "links" && <Links me={me} data={data} persist={persist} />}
            {tab === "calendar" && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                  <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-[#0A0714]/55 border border-white/[0.08]">
                    <button
                      onClick={() => setCalendarSubMode("hlubia13")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        calendarSubMode === "hlubia13" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                      }`}
                    >
                      13-Month (Simple)
                    </button>
                    <button
                      onClick={() => setCalendarSubMode("interactive")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        calendarSubMode === "interactive" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                      }`}
                    >
                      Time-Grid
                    </button>
                    <button
                      onClick={() => setCalendarSubMode("lunar13")}
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${
                        calendarSubMode === "lunar13" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                      }`}
                    >
                      BS &amp; Trackers
                    </button>
                  </div>
                  <span className="text-[11px] text-[#F6EFE6]/45 hidden sm:inline">
                    Sol 6 = Valentine&apos;s (Jul 6) · Nepal, India, China &amp; EU
                  </span>
                </div>

                {calendarSubMode === "hlubia13" ? (
                  <HlubiaCalendar
                    events={data.events || []}
                    userEmail={me.email}
                    initialRegion={me.region}
                    onSaveEvent={handleSaveEvent}
                    onDeleteEvent={handleDeleteEvent}
                    onOpenProGrid={() => setCalendarSubMode("interactive")}
                  />
                ) : calendarSubMode === "interactive" ? (
                  <ModernCalendar
                    me={me}
                    events={data.events || []}
                    calendarTasks={data.calendarTasks || []}
                    onSaveEvent={handleSaveEvent}
                    onDeleteEvent={handleDeleteEvent}
                    onSaveTask={handleSaveTask}
                    onDeleteTask={handleDeleteTask}
                    onBatchUpdateTasks={handleBatchUpdateTasks}
                  />
                ) : (
                  <Calendar me={me} setMe={setMe} data={data} persist={persist} />
                )}
              </div>
            )}
            {tab === "places" && (
              <PlacesMap
                places={data.places || []}
                userEmail={me.email}
                onSavePlace={handleSavePlace}
                onDeletePlace={handleDeletePlace}
                onToggleVisited={handleToggleVisited}
              />
            )}
            {tab === "games" && (
              <CoupleGames
                userEmail={me.email}
                partnerEmail={me.partnerEmail || ""}
                partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : ""}
                questions={data.questions || {}}
                milestones={data.milestones || []}
                vibeSync={data.vibeSync || {}}
                onSaveAnswer={handleSaveAnswer}
                onSaveMilestone={handleSaveMilestone}
                onDeleteMilestone={handleDeleteMilestone}
                onSendLovePing={handleSendLovePing}
                onSaveSyncAnswer={handleSaveSyncAnswer}
              />
            )}
            {tab === "vault" && (
              <AdultVault
                userAge={me.age}
                userEmail={me.email}
                partnerEmail={me.partnerEmail || undefined}
                partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined}
                vaultState={data.adultVault}
                onUpdateVault={handleUpdateVault}
              />
            )}
            {tab === "medical" && (
              <MedicalSection
                me={me}
                partnerEmail={me.partnerEmail}
                medications={data.medications || []}
                medicalRecords={data.medicalRecords || []}
                profiles={data.healthProfiles || {}}
                onSaveMedication={handleSaveMedication}
                onDeleteMedication={handleDeleteMedication}
                onSaveRecord={handleSaveRecord}
                onDeleteRecord={handleDeleteRecord}
                onSaveProfile={handleSaveProfile}
              />
            )}
            {tab === "ai" && <AIUI data={data} me={me} />}
            {tab === "numero" && <Numero me={me} />}
            {tab === "social" && <SocialImport me={me} data={data} persist={persist} />}
            {tab === "couple" && <Couple me={me} setMe={setMe} data={data} onRefresh={refreshVoid} />}
            {tab === "pay" && <PayProfile me={me} setMe={setMe} onRefresh={refreshVoid} onOpenDeletion={() => setActiveLegalModal("deletion")} />}
            {tab === "admin" && <Admin me={me} onRefresh={refreshVoid} />}
          </div>
        )}

        <footer className="mt-12 pt-8 border-t border-white/8 text-center text-xs text-white/55 space-y-4">
          <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px]">
            <button onClick={() => setActiveLegalModal("privacy")} className="hover:text-white underline transition">
              Privacy &amp; COPPA
            </button>
            <span className="text-white/25">•</span>
            <button onClick={() => setActiveLegalModal("terms")} className="hover:text-white underline transition">
              Terms of Service
            </button>
            <span className="text-white/25">•</span>
            <button onClick={() => setActiveLegalModal("refund")} className="hover:text-white underline transition">
              Refund Policy
            </button>
            <span className="text-white/25">•</span>
            <button onClick={() => setActiveLegalModal("cookie")} className="hover:text-white underline transition">
              Cookie Policy
            </button>
            <span className="text-white/25">•</span>
            <button onClick={() => setActiveLegalModal("deletion")} className="text-red-300/80 hover:text-red-200 underline transition">
              Request Data Deletion
            </button>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-3 text-[11px] text-white/50">
            <a href={`mailto:${CREATOR_EMAIL}`} className="hover:text-pink-300 transition">
               {CREATOR_EMAIL}
            </a>
            <span className="text-white/20">•</span>
            <a href="tel:+9779800000000" className="hover:text-pink-300 transition">
               +977 980-0000000
            </a>
          </div>
          <div className="text-[10px] text-white/35 pb-2">
             {new Date().getFullYear()} {APP_NAME} — Private Couple Space. All rights reserved. Zero keystroke recording · Self-hosted fonts.
          </div>
        </footer>
      </div>

      {/* 5-Tab Core Bottom Navigation Bar (Mobile) */}
      <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0A0714]/95 backdrop-blur-xl border-t border-white/[0.08] px-2 py-1 flex items-center justify-around text-[10px]">
        {CORE_TABS.map(({ k, label, icon: Icon }) => (
          <button
            key={k}
            onClick={() => setTab(k)}
            className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] rounded-xl transition ${
              tab === k ? "text-[#E7A0B6] font-semibold" : "text-[#F6EFE6]/50"
            }`}
          >
            <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
            <span>{label}</span>
          </button>
        ))}
        <button
          onClick={() => setIsMoreOpen(true)}
          className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] rounded-xl transition ${
            isMoreTabActive ? "text-[#E7A0B6] font-semibold" : "text-[#F6EFE6]/60"
          }`}
        >
          <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.5} />
          <span>More</span>
        </button>
      </div>

      {/* Grouped Launcher Sheet (Mobile & Desktop) */}
      {isMoreOpen && (
        <div
          className="fixed inset-0 z-50 bg-[#0A0714]/85 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={() => setIsMoreOpen(false)}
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
                onClick={() => setIsMoreOpen(false)}
                className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.1] text-[#F6EFE6]/70 flex items-center justify-center cursor-pointer"
                aria-label="Close launcher"
              >
                ✕
              </button>
            </div>

            {LAUNCHER_SECTIONS.map((sec) => {
              const items = sec.keys
                .map((key) => TABS.find((t) => t.k === key))
                .filter((t): t is TabDef => Boolean(t && (t.k !== "admin" || isVipOrCreator(me.email))));
              if (items.length === 0) return null;
              return (
                <div key={sec.title} className="space-y-2">
                  <div className="text-[11px] uppercase tracking-[0.16em] text-[#F3D7A1]/70 font-medium">
                    {sec.title}
                  </div>
                  <div className="grid grid-cols-3 gap-2">
                    {items.map((t) => (
                      <button
                        key={t.k}
                        onClick={() => { setTab(t.k); setIsMoreOpen(false); }}
                        className={`p-3 rounded-xl border text-center text-[11px] font-medium flex flex-col items-center gap-1.5 transition cursor-pointer ${
                          tab === t.k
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
      )}

      <MemoryDropCard
        isOpen={isMemoryDropOpen}
        onClose={() => setIsMemoryDropOpen(false)}
        myName={me.name.split(" ")[0]}
        partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined}
        relationshipType={me.relationshipType || relationshipMode}
        coupleCode={me.coupleCode}
        streakCount={data.streak?.count || 1}
        loveScore={insights.score}
        memoriesCount={(data.memories || []).length}
        placesCount={(data.places || []).length}
        myVibe={data.vibeStatus?.[me.email.toLowerCase()]}
        partnerVibe={me.partnerEmail ? data.vibeStatus?.[me.partnerEmail.toLowerCase()] : undefined}
        onCopyInviteLink={() => showToast("Invite link copied")}
      />

      <LegalModals
        activeModal={activeLegalModal}
        onClose={() => setActiveLegalModal(null)}
        onConfirmDeletion={handleDataDeletion}
      />
      <CookieConsentBanner onOpenPolicy={() => setActiveLegalModal("cookie")} />
      <SoundscapePlayer />
      </div>
    </div>
  );
}

/* ---------------- CHAT ---------------- */
const CHAT_REACTIONS = ["❤️", "🔥", "😂", "😭", "💀", "✨", "🥺", "💯"];

// Stored reaction keys stay as-is (Firebase compatibility); the UI renders icons.
function ReactionIcon({ r, className = "w-3.5 h-3.5" }: { r: string; className?: string }) {
  switch (r) {
    case "❤️": return <Heart className={className} strokeWidth={1.6} />;
    case "🔥": return <Flame className={className} strokeWidth={1.6} />;
    case "😂": return <Smile className={className} strokeWidth={1.6} />;
    case "😭": return <Frown className={className} strokeWidth={1.6} />;
    case "💀": return <Skull className={className} strokeWidth={1.6} />;
    case "✨": return <Sparkles className={className} strokeWidth={1.6} />;
    case "🥺": return <HeartHandshake className={className} strokeWidth={1.6} />;
    case "💯": return <BadgeCheck className={className} strokeWidth={1.6} />;
    default: return <Heart className={className} strokeWidth={1.6} />;
  }
}

function Chat({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [text, setText] = useState("");
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { box.current?.scrollTo({ top: 99999 }); }, [data.msgs.length]);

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
      const hasMe = users.includes(me.email);
      if (hasMe) {
        current[emoji] = users.filter((e) => e !== me.email);
        if (current[emoji].length === 0) delete current[emoji];
      } else {
        current[emoji] = [...users, me.email];
      }
      return { ...m, reactions: current };
    });
    void persist({ ...data, msgs });
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <h2 className="font-black text-white text-base flex items-center gap-2">
          <MessageSquare className="w-4 h-4 text-[#DFC49D]" strokeWidth={1.5} /> Private 1-on-1 Couple Chat
        </h2>
        <span className="text-[10px] text-emerald-300 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/30 flex items-center gap-1">
          <Zap className="w-3 h-3" strokeWidth={1.5} /> Realtime Sync
        </span>
      </div>

      <div ref={box} className="h-84 overflow-y-auto space-y-3 glass-soft rounded-2xl p-4">
        {data.msgs.length === 0 && (
          <p className="text-xs text-white/70 text-center py-8">
            No messages yet. Say something real in your own mix — Hlubia understands Nepali/Hindi/Malay/Vietnamese/Chinese phrases in English.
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
                {mine ? "You" : m.from.split("@")[0]} • {new Date(m.ts).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
              </div>
              <div className="leading-relaxed">{m.text}</div>
              {m.norm && (
                <div className="text-[11px] mt-1 opacity-80 italic">
                  → understood as: “{m.norm}”
                </div>
              )}

              {/* Reaction Badges */}
              {activeReactions.length > 0 && (
                <div className="flex items-center gap-1 mt-2 flex-wrap">
                  {activeReactions.map(([em, users]) => {
                    const hasMe = users.includes(me.email);
                    return (
                      <button
                        key={em}
                        onClick={() => react(m.id, em)}
                        className={`text-xs px-2 py-0.5 rounded-full border transition flex items-center gap-1 ${
                          hasMe
                            ? "bg-[#DFC49D]/20 border-[#DFC49D]/50 text-[#F7E8D0] font-bold scale-105"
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

              {/* Hover / Tap Emoji Reaction Tray */}
              <div className="opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-center gap-1 mt-2 pt-1.5 border-t border-white/10">
                <span className="text-[10px] text-white/50 mr-1">React:</span>
                {CHAT_REACTIONS.map((emoji) => (
                  <button
                    key={emoji}
                    onClick={() => react(m.id, emoji)}
                    className="hover:scale-125 transition transform p-1 rounded-lg hover:bg-white/10 text-zinc-300 hover:text-[#DFC49D]"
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
          placeholder="Type… timilai maya garchu  / tumse pyar / sayang…"
          className="glass-input flex-1 px-4 py-2.5 text-sm rounded-xl"
        />
        <button onClick={send} className="btn-grad px-6 text-sm rounded-xl font-bold">
          Send
        </button>
      </div>
      <p className="text-[11px] text-white/60 mt-2">
        AI theme watches last ~15 msgs, needs a consistent pattern — never flips on 1 word. Emojis, affection, fights, apologies all counted.
      </p>
    </div>
  );
}
function BrokenHint({ text }: { text: string }) {
  if (!text) return null;
  const { normalized, detected } = normalizeBrokenEnglish(text);
  if (!detected.length) return null;
  return <div className="text-[11px] text-gray-800 bg-yellow-50 rounded p-1 mt-1"> Detected mix: {detected.join(", ")} → “{normalized}”</div>;
}

/* ---------------- TODO ---------------- */
function Todos({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [t, setT] = useState("");
  const add = () => { if (!t.trim()) return; void persist({ ...data, todos: [{ id: String(Date.now()), text: t.trim(), done: false, by: me.email, ts: Date.now() }, ...data.todos] }); setT(""); };
  return (
    <div>
      <h2 className="font-black mb-2">Shared To-Do Checklist  (syncs instantly)</h2>
      <div className="flex gap-2 mb-2"><input value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === "Enter" && add()} placeholder="Add task… e.g. Plan date night" className="flex-1 border rounded-xl px-3 py-2 text-sm" /><button onClick={add} className="bg-black text-white rounded-xl px-4 text-sm font-bold">Add</button></div>
      <div className="space-y-1">
        {data.todos.map((x) => (
          <div key={x.id} className="flex items-center gap-2 bg-gray-50 rounded-lg px-2 py-1.5 text-sm">
            <input type="checkbox" checked={x.done} onChange={() => void persist({ ...data, todos: data.todos.map((y) => y.id === x.id ? { ...y, done: !y.done } : y) })} />
            <span className={x.done ? "line-through text-gray-400" : ""}>{x.text}</span>
            <span className="text-[10px] text-gray-400 ml-auto">{x.by.split("@")[0]}</span>
            <button onClick={() => void persist({ ...data, todos: data.todos.filter((y) => y.id !== x.id) })} className="text-xs"></button>
          </div>
        ))}
        {data.todos.length === 0 && <p className="text-xs text-gray-500">No tasks yet.</p>}
      </div>
    </div>
  );
}

/* ---------------- DIARY ---------------- */
function DiaryUI({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [title, setTitle] = useState(""); const [txt, setTxt] = useState("");
  const add = () => { if (!txt.trim()) return; void persist({ ...data, diary: [{ id: String(Date.now()), title: title || "Untitled", text: txt, by: me.email, ts: Date.now() }, ...data.diary] }); setTitle(""); setTxt(""); };
  return (
    <div>
      <h2 className="font-black mb-2">Shared Diary </h2>
      <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Title" className="w-full border rounded-xl px-3 py-2 text-sm mb-2" />
      <textarea value={txt} onChange={(e) => setTxt(e.target.value)} placeholder="Today we…" rows={3} className="w-full border rounded-xl px-3 py-2 text-sm" />
      <button onClick={add} className="bg-pink-600 text-white rounded-xl px-4 py-2 text-sm font-bold mt-1">Save entry (visible to partner)</button>
      <div className="space-y-2 mt-3">
        {data.diary.map((d) => (
          <div key={d.id} className="bg-amber-50 rounded-xl p-2 text-sm">
            <div className="font-bold">{d.title} <span className="text-[10px] font-normal text-gray-500">by {d.by.split("@")[0]} • {new Date(d.ts).toLocaleString()}</span></div>
            <div className="whitespace-pre-wrap">{d.text}</div>
            <button onClick={() => void persist({ ...data, diary: data.diary.filter((x) => x.id !== d.id) })} className="text-[11px] text-red-500">delete</button>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- MOOD ---------------- */
function MoodUI({ me, setMe, data, persist, aiMood }: { me: User; setMe: (u: User) => void; data: CoupleData; persist: (d: CoupleData) => Promise<void>; aiMood: { mood: MoodKey; confidence: number } }) {
  const setManual = (m: MoodKey) => {
    const u = { ...me, manualMood: m }; setMe(u);
    void saveUser(u);
    void persist({ ...data, moods: { ...data.moods, [encodeEmail(me.email)]: m } });
  };
  return (
    <div>
      <h2 className="font-black mb-1">Mood Meter </h2>
      <p className="text-xs text-gray-600 mb-2">Pick your mood. AI also reads chat. We blend them — your pick is never overridden.</p>
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
        {(Object.keys(MOOD_THEMES) as MoodKey[]).map((k) => (
          <button key={k} onClick={() => setManual(k)} className={`chip3d rounded-xl p-2 text-xs font-bold text-gray-900 shadow border-2 ${me.manualMood === k ? "border-black" : "border-transparent"}`} style={{ background: MOOD_THEMES[k].bg }}>
            {MOOD_THEMES[k].label}<br /><span className="font-normal">{MOOD_THEMES[k].effect}</span>
          </button>
        ))}
      </div>
      <div className="mt-2 text-xs bg-white rounded-lg p-2 shadow">
        <div>You: <b>{MOOD_THEMES[(me.manualMood as MoodKey) || "loving"].label}</b></div>
        <div>Partner: <b>{data.moods[encodeEmail(me.partnerEmail ?? "")] ? MOOD_THEMES[data.moods[encodeEmail(me.partnerEmail ?? "")] as MoodKey]?.label : "—"}</b></div>
        <div>AI reading chat: <b>{MOOD_THEMES[aiMood.mood].label}</b> ({Math.round(aiMood.confidence * 100)}%)</div>
      </div>
    </div>
  );
}

/* ---------------- LINKS ---------------- */
function Links({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [url, setUrl] = useState(""); const [note, setNote] = useState(""); const [src, setSrc] = useState("Other");
  const add = () => { if (!url.trim()) return; const l: LinkItem = { id: String(Date.now()), url: url.trim(), note, by: me.email, ts: Date.now(), source: src }; void persist({ ...data, links: [l, ...data.links] }); setUrl(""); setNote(""); };
  return (
    <div>
      <h2 className="font-black mb-2">Send link of anything  (TikTok / Insta / YT / anything)</h2>
      <div className="flex flex-col sm:flex-row gap-2 mb-2">
        <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://…" className="flex-1 border rounded-xl px-3 py-2 text-sm" />
        <select value={src} onChange={(e) => setSrc(e.target.value)} className="border rounded-xl px-2 py-2 text-sm">{["TikTok", "Instagram", "Messenger", "WhatsApp", "YouTube", "Other"].map((s) => <option key={s}>{s}</option>)}</select>
      </div>
      <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Note… watch this " className="w-full border rounded-xl px-3 py-2 text-sm mb-2" />
      <button onClick={add} className="bg-black text-white rounded-xl px-4 py-2 text-sm font-bold">Share with partner</button>
      <div className="space-y-1 mt-2">
        {data.links.map((l) => (
          <div key={l.id} className="bg-gray-50 rounded-lg p-2 text-sm flex gap-2 items-center">
            <span className="text-[10px] bg-white rounded px-1 shadow">{l.source}</span>
            <a href={l.url} target="_blank" className="text-blue-600 underline break-all flex-1">{l.url}</a>
            <span className="text-xs text-gray-500">{l.note} • {l.by.split("@")[0]}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- CALENDAR: 13x28 grid + Google-Calendar-grade features ---------------- */
type CalView = "grid" | "agenda";

function Calendar({ me, setMe, data, persist }: { me: User; setMe: (u: User) => void; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [sys, setSys] = useState<"World" | "Nepali">("World");
  const [mi, setMi] = useState(3);
  const [region, setRegion] = useState<Region>((me.region as Region) || "Nepal");
  const [view, setView] = useState<CalView>("grid");
  const [q, setQ] = useState("");
  const [catFilter, setCatFilter] = useState<EventCategory | "all">("all");
  const [selected, setSelected] = useState<string | null>(null);

  const months = sys === "World" ? WORLD_13 : NEPALI_13;
  const month = months[mi % 13];
  const events = data.events ?? [];
  const birth = useMemo(() => parseKey(me.realBirthday || new Date().toISOString().slice(0, 10)), [me.realBirthday]);

  // notifications
  const [notifyOk, setNotifyOk] = useState(() => typeof Notification !== "undefined" && Notification.permission === "granted");
  const askNotify = async () => { if (typeof Notification !== "undefined") { await Notification.requestPermission(); setNotifyOk(Notification.permission === "granted"); } };
  useEffect(() => {
    if (!notifyOk) return;
    const check = () => {
      const now = new Date();
      const todayK = dateKey(now);
      const in30 = new Date(now.getTime() + 30 * 60000);
      const hhmm = `${pad(now.getHours())}:${pad(now.getMinutes())}`;
      for (const ev of events) {
        if (!ev.reminder || ev.done) continue;
        if (ev.date === todayK && ev.time && ev.time >= hhmm && ev.time <= `${pad(in30.getHours())}:${pad(in30.getMinutes())}`) {
          new Notification(`Hlubia — ${ev.title}`, { body: ev.notes || "Event starting soon" });
        }
      }
    };
    const iv = setInterval(check, 60000);
    check();
    return () => clearInterval(iv);
  }, [notifyOk, events]);

  const saveEvents = (next: EventItem[]) => void persist({ ...data, events: next });

  const [draft, setDraft] = useState<Partial<EventItem>>({});
  const [showForm, setShowForm] = useState(false);
  const submitEvent = () => {
    if (!draft.title?.trim() || !draft.date) return;
    const ev: EventItem = {
      id: `e${Date.now()}`, title: draft.title.trim(), notes: draft.notes || "",
      date: draft.date, time: draft.time, durationMin: draft.durationMin || 60,
      endDate: draft.endDate, cat: draft.cat || "other", recur: draft.recur || "none",
      reminder: draft.reminder || false, by: me.email,
    };
    saveEvents([...(events ?? []), ev]);
    setDraft({}); setShowForm(false);
  };

  // period marker
  const [pStart, setPStart] = useState(me.periodStart || "");
  const savePeriod = () => { const u = { ...me, periodStart: pStart, periodCycle: me.periodCycle || 28 }; setMe(u); void saveUser(u); };
  const isPeriod = (d: Date) => {
    if (!pStart) return false;
    const s = parseKey(pStart); const cyc = (me.periodCycle || 28) * 86400000;
    const diff = Math.floor((startOfDay(d).getTime() - startOfDay(s).getTime()) / 86400000);
    if (diff < 0) return false;
    const p = diff % cyc;
    return p < 5;
  };

  // no-fap tracker — male only
  const isMale = me.gender === "male";
  const trackerKey = encodeEmail(me.email);
  const tracker: Tracker = isMale ? (me.trackers?.[trackerKey] ?? emptyTracker()) : emptyTracker();
  const saveTracker = (t: Tracker) => {
    const u: User = { ...me, trackers: { ...(me.trackers ?? {}), [trackerKey]: t } };
    setMe(u); void saveUser(u);
  };
  const st = streakInfo(tracker);

  const download = (name: string, content: string, type: string) => {
    const blob = new Blob([content], { type });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = name; a.click();
  };

  const searchHits = useMemo(() => {
    if (!q.trim()) return null;
    const needle = q.toLowerCase();
    return (events ?? []).filter((e) => (e.title + " " + (e.notes || "")).toLowerCase().includes(needle));
  }, [q, events]);

  return (
    <div>
      <div className="flex flex-wrap items-center gap-2">
        <h2 className="font-black text-lg mr-auto">13-Month × 28-Day Calendar </h2>
        <button onClick={() => setView("grid")} className={`tabpill px-3 py-1 text-xs font-bold ${view === "grid" ? "tabpill-active" : ""}`}> Grid</button>
        <button onClick={() => setView("agenda")} className={`tabpill px-3 py-1 text-xs font-bold ${view === "agenda" ? "tabpill-active" : ""}`}> Agenda</button>
        <button onClick={() => { setShowForm((s) => !s); setDraft((d) => ({ ...d, date: d.date || dateKey(new Date()) })); }} className="btn-grad px-3 py-1 text-xs">+ New event</button>
      </div>

      <div className="flex flex-wrap gap-2 mt-2 text-xs">
        <select value={sys} onChange={(e) => setSys(e.target.value as "World" | "Nepali")} className="px-2 py-1.5 rounded-lg">
          <option>World</option><option>Nepali</option>
        </select>
        <select value={mi} onChange={(e) => setMi(Number(e.target.value))} className="px-2 py-1.5 rounded-lg">
          {months.map((m, i) => <option key={m} value={i}>{m}{sys === "World" ? ` (${(ZODIAC_OF_WORLD as Record<string, string>)[m] ?? ""})` : ""}</option>)}
        </select>
        <select value={region} onChange={(e) => setRegion(e.target.value as Region)} className="px-2 py-1.5 rounded-lg">
          {["Nepal", "Europe", "India", "USA", "World"].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select value={catFilter} onChange={(e) => setCatFilter(e.target.value as EventCategory | "all")} className="px-2 py-1.5 rounded-lg">
          <option value="all">All categories</option>
          {CATEGORIES.map((c) => <option key={c.k} value={c.k}>{c.emoji} {c.label}</option>)}
        </select>
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search events…" className="glass-input flex-1 min-w-[140px] px-3 py-1.5" />
        <button onClick={() => download("hlubia-calendar.ics", toICS(events, "Hlubia"), "text/calendar")} className="tabpill px-3 py-1.5 font-bold">.ics</button>
        <label className="tabpill px-3 py-1.5 font-bold cursor-pointer">
           Import
          <input type="file" accept=".ics" className="hidden" onChange={(e) => {
            const fl = e.target.files?.[0]; if (!fl) return;
            fl.text().then((t) => { const parsed = parseICS(t); saveEvents([...(events ?? []), ...parsed]); alert(`Imported ${parsed.length} events`); });
          }} />
        </label>
        <button onClick={() => window.print()} className="tabpill px-3 py-1.5 font-bold"></button>
        {!notifyOk
          ? <button onClick={() => void askNotify()} className="tabpill px-3 py-1.5 font-bold"> Enable reminders</button>
          : <span className="chip self-center"> reminders on</span>}
      </div>

      <div className="text-xs text-white/85 mt-2 glass-soft rounded-xl p-2">
         {region} · {month}: {festivalsFor(month, region).join(" • ") || "quiet month — make your own ritual"}
        {month === "Sol" && <> · Valentine&apos;s = <b>July 6 (Sol 6 · Gemini)</b></>}
      </div>

      {/* new event form */}
      {showForm && (
        <div className="glass-soft rounded-xl p-3 mt-2 text-xs space-y-2">
          <input value={draft.title || ""} onChange={(e) => setDraft({ ...draft, title: e.target.value })} placeholder="Event title (e.g. Anniversary dinner)" className="glass-input w-full px-3 py-2" />
          <textarea value={draft.notes || ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value })} placeholder="Notes / details" rows={2} className="glass-input w-full px-3 py-2" />
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            <input type="date" value={draft.date || ""} onChange={(e) => setDraft({ ...draft, date: e.target.value })} className="glass-input px-2 py-2" />
            <input type="time" value={draft.time || ""} onChange={(e) => setDraft({ ...draft, time: e.target.value })} className="glass-input px-2 py-2" />
            <input type="number" min={5} step={5} value={draft.durationMin || 60} onChange={(e) => setDraft({ ...draft, durationMin: Number(e.target.value) })} title="minutes" className="glass-input px-2 py-2" />
            <input type="date" value={draft.endDate || ""} onChange={(e) => setDraft({ ...draft, endDate: e.target.value })} title="multi-day end (optional)" className="glass-input px-2 py-2" />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select value={draft.cat || "other"} onChange={(e) => setDraft({ ...draft, cat: e.target.value as EventCategory })} className="px-2 py-2 rounded-lg">
              {CATEGORIES.map((c) => <option key={c.k} value={c.k}>{c.emoji} {c.label}</option>)}
            </select>
            <select value={draft.recur || "none"} onChange={(e) => setDraft({ ...draft, recur: e.target.value as Recurrence })} className="px-2 py-2 rounded-lg">
              <option value="none">Does not repeat</option><option value="daily">Every day</option>
              <option value="weekly">Every week</option><option value="monthly">Every month</option><option value="yearly">Every year</option>
            </select>
          </div>
          <label className="flex items-center gap-2"><input type="checkbox" checked={draft.reminder || false} onChange={(e) => setDraft({ ...draft, reminder: e.target.checked })} />  Remind me 30 min before</label>
          <div className="flex gap-2">
            <button onClick={submitEvent} className="btn-grad px-4 py-2">Save event</button>
            <button onClick={() => { setShowForm(false); setDraft({}); }} className="tabpill px-4 py-2 font-bold">Cancel</button>
          </div>
        </div>
      )}

      {/* search results */}
      {searchHits && (
        <div className="glass-soft rounded-xl p-2 mt-2 text-xs">
          <b>{searchHits.length} match{searchHits.length === 1 ? "" : "es"}</b>
          {searchHits.slice(0, 8).map((e) => <div key={e.id} className="mt-1">{catMeta(e.cat).emoji} {e.title} <span className="opacity-70">· {e.date}{e.time ? ` ${e.time}` : ""}{e.recur !== "none" ? ` · repeats ${e.recur}` : ""}</span></div>)}
        </div>
      )}

      {view === "grid" ? (
        <div className="grid grid-cols-7 gap-1 mt-2">
          {Array.from({ length: 28 }, (_, i) => i + 1).map((d) => {
            const real = cellToDate(mi, d, birth);
            const k = dateKey(real);
            const dayEvents = eventsOnDay(events, k).filter((e) => catFilter === "all" || e.cat === catFilter);
            const isVal = sys === "World" && month === "Sol" && d === 6;
            const per = isPeriod(real);
            const track = tracker.logs[k];
            const isToday = k === todayKey();
            return (
              <button
                key={d}
                onClick={() => setSelected(k)}
                className={`relative rounded-lg p-1 min-h-[58px] text-left text-[11px] border transition ${
                  isVal ? "bg-pink-500/90 border-pink-300" : isToday ? "bg-white/25 border-white/60" : "bg-white/10 border-white/15 hover:bg-white/20"
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black">{d}</span>
                  <span className="opacity-60">{real.getDate()}/{real.getMonth() + 1}</span>
                </div>
                {isVal && <div></div>}
                {per && <div></div>}
                {track === "clean" && <div></div>}
                {track === "slip" && <div></div>}
                <div className="absolute bottom-1 left-1 right-1 flex flex-wrap gap-0.5">
                  {dayEvents.slice(0, 4).map((e) => (
                    <span key={e.id} title={`${e.time || ""} ${e.title}`} className="w-1.5 h-1.5 rounded-full" style={{ background: catMeta(e.cat).color }} />
                  ))}
                </div>
              </button>
            );
          })}
        </div>
      ) : (
        <div className="mt-2 space-y-1">
          {upcoming(events, 60).filter((e) => catFilter === "all" || e.cat === catFilter).length === 0 && <p className="text-xs text-white/70">Nothing scheduled in the next 60 days.</p>}
          {upcoming(events, 60).filter((e) => catFilter === "all" || e.cat === catFilter).map((e, i, arr) => (
            <div key={e.id + i}>
              {(i === 0 || arr[i - 1].date !== e.date) && (
                <div className="text-[11px] font-black text-white/70 mt-2 uppercase tracking-wide">{new Date(e.date).toDateString()}</div>
              )}
              <div className="glass-soft rounded-lg px-3 py-2 flex items-center gap-2 mt-1">
                <span className="w-2 h-8 rounded-full" style={{ background: catMeta(e.cat).color }} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-bold truncate">{e.time ? `${e.time} · ` : ""}{e.title}</div>
                  {e.notes && <div className="text-[11px] text-white/70 truncate">{e.notes}</div>}
                  <div className="text-[10px] text-white/55">{catMeta(e.cat).emoji} {catMeta(e.cat).label}{e.recur !== "none" ? ` · repeats ${e.recur}` : ""}{e.reminder ? " · " : ""}{e.by ? ` · by ${e.by.split("@")[0]}` : ""}</div>
                </div>
                <button onClick={() => saveEvents(events.map((x) => x.id === e.id ? { ...x, done: !x.done } : x))} className="chip">{e.done ? " done" : "mark done"}</button>
                <button onClick={() => { if (confirm(`Delete "${e.title}"?`)) saveEvents(events.filter((x) => x.id !== e.id)); }} className="chip"></button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* day detail */}
      {selected && (
        <div className="glass-soft rounded-xl p-3 mt-3 text-xs">
          <div className="flex items-center gap-2">
            <b className="text-sm">{new Date(selected).toDateString()}</b>
            <button onClick={() => setSelected(null)} className="ml-auto chip">✕ close</button>
          </div>
          {isPeriod(parseKey(selected)) && <div className="mt-1"> Period window</div>}
          {tracker.logs[selected] && <div className="mt-1">{tracker.logs[selected] === "clean" ? " Clean day" : " Relapse logged"}</div>}
          {eventsOnDay(events, selected).filter((e) => catFilter === "all" || e.cat === catFilter).length === 0
            ? <p className="text-white/60 mt-1">No events.</p>
            : eventsOnDay(events, selected).map((e) => (
              <div key={e.id} className="mt-1 flex items-center gap-2">
                <span className="w-2 h-2 rounded-full" style={{ background: catMeta(e.cat).color }} />
                <span>{e.time || "all day"} · {e.title}</span>
              </div>
            ))}
        </div>
      )}

      {/* period marker */}
      <div className="glass-soft rounded-xl p-3 mt-3 text-xs">
        <div className="font-black mb-1"> Period marker (private)</div>
        <div className="flex flex-wrap gap-2 items-center">
          <input type="date" value={pStart} onChange={(e) => setPStart(e.target.value)} className="glass-input px-2 py-1.5" />
          <input type="number" value={me.periodCycle || 28} onChange={(e) => { const u = { ...me, periodCycle: Number(e.target.value) }; setMe(u); void saveUser(u); }} title="cycle days" className="glass-input px-2 py-1.5 w-24" />
          <button onClick={savePeriod} className="btn-grad px-3 py-1.5">Save</button>
          <span className="text-white/60"> marks period days on the grid</span>
        </div>
      </div>

      {/* no-fap streak — male only */}
      {isMale && (
        <div className="glass rounded-2xl p-4 mt-3">
          <div className="flex items-center gap-2">
            <div className="font-black"> No-fap streak</div>
            <span className="chip">private</span>
          </div>
          <div className="grid grid-cols-3 gap-2 mt-2 text-center">
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-black">{st.current}</div><div className="text-[10px] opacity-70">current days</div></div>
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-black">{st.best}</div><div className="text-[10px] opacity-70">best ever</div></div>
            <div className="glass-soft rounded-xl p-2"><div className="text-2xl font-black">{st.total}</div><div className="text-[10px] opacity-70">total clean</div></div>
          </div>
          <p className="text-xs mt-2">{streakMessage(st.current)}</p>
          <div className="flex flex-wrap gap-2 mt-2 items-center">
            <button onClick={() => saveTracker(markDay(tracker, todayKey(), "clean"))} className="btn-grad px-3 py-2 text-xs">✓ Mark today clean</button>
            <button onClick={() => { if (confirm("Log a relapse? Streak resets to 0. Stay honest — that's how it works.")) saveTracker(markDay(tracker, todayKey(), "slip")); }} className="tabpill px-3 py-2 text-xs font-bold">✗ Relapse</button>
            <input type="date" value={tracker.start} onChange={(e) => saveTracker({ ...tracker, start: e.target.value })} title="streak start" className="glass-input px-2 py-1.5 text-xs" />
            <button onClick={() => { if (confirm("Reset the whole tracker?")) saveTracker({ ...emptyTracker() }); }} className="tabpill px-3 py-2 text-xs font-bold">Reset</button>
          </div>
          <p className="text-[10px] text-white/55 mt-2">Only you see this. Partner cannot view or change it.</p>
        </div>
      )}

      <p className="text-[10px] text-white/50 mt-3">Hlubia 13-month year (Ōkaraku → Lachar). Sol 6 = Valentine&apos;s (July 6). Export .ics to Google, Outlook, or Apple Calendar.</p>
    </div>
  );
}

/* ---------------- AI ---------------- */
function AIUI({ data, me }: { data: CoupleData; me: User }) {
  const ins = useMemo(() => relationshipInsights(data.msgs.map((m) => ({ from: m.from, text: m.text }))), [data.msgs]);
  const [q, setQ] = useState(""); const [ans, setAns] = useState<string[]>([]);
  const ask = () => {
    if (!q.trim()) return;
    const { normalized } = normalizeBrokenEnglish(q);
    const low = (q + " " + normalized).toLowerCase();
    let a = "";
    if (low.includes("miss") || low.includes("lack") || low.includes("problem")) a = `What's missing: ${ins.missing.join(" ")}`;
    else if (low.includes("sex") || low.includes("travel")) a = `Check Numerology tab — travel/sex hints only for 21+. Your age: ${me.age}.`;
    else if (low.includes("fight") || low.includes("angry")) a = "Try: 20-min pause, then 'I feel…' + specific sorry + one change. See Insights below.";
    else if (low.includes("date") || low.includes("plan")) a = "Plan one tiny date this week. Productive days = build, Together days = go out, Cozy = cook at home.";
    else if (low.includes("mood") || low.includes("theme") || low.includes("color")) a = "Theme blends your manual mood + AI chat mood over last ~15 msgs. It never flips on one word — needs consistent pattern.";
    else a = `Hlubia Insights (free, on-device): ${ins.summary} Ask "what is missing?", "we fight what to do?", or "plan a date?".`;
    setAns([`You: ${q}`, `Hlubia: ${a}`, ...ans]); setQ("");
  };
  return (
    <div>
      <h2 className="font-black">Hlubia Insights — relationship coach (on-device)</h2>
      <div className="bg-gradient-to-r from-pink-100 to-violet-100 rounded-xl p-2 text-xs mt-1 text-gray-900">
        <div className="font-bold">Love score: {ins.score}/100 </div>
        <div>{ins.summary}</div>
        <div className="mt-1"><b>What&apos;s missing:</b><ul className="list-disc ml-4">{ins.missing.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
        <div className="mt-1"><b>Do more:</b><ul className="list-disc ml-4">{ins.doMore.map((m, i) => <li key={i}>{m}</li>)}</ul></div>
      </div>
      <div className="flex gap-2 mt-2"><input value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && ask()} placeholder="Ask Hlubia anything…" className="flex-1 border rounded-xl px-3 py-2 text-sm" /><button onClick={ask} className="bg-violet-600 text-white rounded-xl px-4 text-sm font-bold">Ask</button></div>
      <div className="space-y-1 mt-2 text-xs">{ans.map((a, i) => <div key={i} className={`rounded-lg p-2 text-gray-900 ${a.startsWith("You:") ? "bg-gray-100" : "bg-violet-50"}`}>{a}</div>)}</div>
    </div>
  );
}

/* ---------------- NUMEROLOGY ---------------- */
function Numero({ me }: { me: User }) {
  const bd = new Date(me.realBirthday);
  const n = todayNumber(bd.getDate() || 6, (bd.getMonth() || 5) + 1);
  const adv = numerologyAdvice(digitalRoot(n) === n ? n : n, me.age);
  const [showAlert, setShowAlert] = useState(false);
  const [msg, setMsg] = useState("");
  const checkSexTalk = (t: string) => {
    if (me.age < 21 && /sex|bed|kiss you hard|come over night/i.test(t)) {
      setMsg(" Under-21 safety: no sexual suggestions. For her: a good past guarantees a good marriage . For him: nah bro its a trap . Focus on talks, dates, dreams.");
      setShowAlert(true);
    }
  };
  const [talk, setTalk] = useState("");
  return (
    <div>
      <h2 className="font-black"> Daily Numerology Hint Box</h2>
      <p className="text-[11px] text-gray-600">Formula: current year + birth date + birth month → digital root (keep 11/22/33). e.g. 2026 + June 06 → reduces.</p>
      <div className="bg-amber-50 rounded-xl p-3 text-sm mt-2 space-y-2">
        <div>Real birthday: <b>{me.realBirthday}</b> (age {me.age}) · Personal number: <b className="text-lg text-[#F3D7A1]">{n}</b> · <b>{adv.mode}</b></div>
        <ul className="list-disc ml-4 text-xs space-y-0.5">{adv.advice.map((a, i) => <li key={i}>{a}</li>)}</ul>
        <div className="pt-2 border-t border-white/[0.08] text-xs space-y-1">
          <div><b className="text-[#F3D7A1]">Money &amp; Growth Move:</b> {adv.moneyMove}</div>
          <div><b className="text-[#C4786A]">Avoid today:</b> {adv.avoid}</div>
        </div>
        <div className="text-[11px] text-[#F6EFE6]/55">1, 8, 22 = Build &amp; Execute · 4 = Systems · 2, 3, 5, 11, 33 = Together &amp; Create · 6 = Home · 7, 9 = Reset</div>
      </div>
      <div className="mt-2 text-xs">
        <div className="font-bold">Partner-talk safety check (under-21 guard)</div>
        <div className="flex gap-2 mt-1"><input value={talk} onChange={(e) => setTalk(e.target.value)} placeholder="Type what you'd send…" className="flex-1 border rounded-xl px-3 py-2" /><button onClick={() => checkSexTalk(talk)} className="bg-black text-white rounded-xl px-3 font-bold">Check</button></div>
      </div>
      {showAlert && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60" onClick={() => setShowAlert(false)}>
          <div className="bg-black text-white rounded-2xl p-5 max-w-sm text-center border-4 border-white" onClick={(e) => e.stopPropagation()}>
            <div className="text-3xl"></div>
            <div className="font-black">EMERGENCY NOTICE</div>
            <p className="text-sm mt-2">{msg}</p>
            <button onClick={() => setShowAlert(false)} className="mt-3 bg-white text-black rounded-xl px-4 py-2 font-bold text-sm">Understood</button>
          </div>
        </div>
      )}
    </div>
  );
}

/* ---------------- SOCIAL IMPORT ---------------- */
function SocialImport({ me, data, persist }: { me: User; data: CoupleData; persist: (d: CoupleData) => Promise<void> }) {
  const [txt, setTxt] = useState(""); const [done, setDone] = useState("");
  const go = () => {
    if (!txt.trim()) return;
    const lines = txt.split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 30);
    const msgs: Msg[] = lines.map((l, i) => {
      const { normalized } = normalizeBrokenEnglish(l.replace(/^(him|her|me|you):/i, "").trim());
      return { id: `${Date.now()}-${i}`, from: me.email, text: l, norm: normalized !== l ? normalized : undefined, ts: Date.now() + i };
    });
    void persist({ ...data, msgs: [...data.msgs, ...msgs] });
    setDone(`Imported ${msgs.length} lines into your Hlubia chat. Paste from TikTok / Insta / Messenger / WhatsApp anytime.`);
    setTxt("");
  };
  return (
    <div>
      <h2 className="font-black">Combine TikTok / Insta / Messenger / WhatsApp</h2>
      <p className="text-xs text-gray-600">Paste exported chat or captions here — Hlubia normalizes mixed English/Nepali/Hindi/Malay/Vietnamese/Chinese phrases into your shared chat.</p>
      <textarea value={txt} onChange={(e) => setTxt(e.target.value)} rows={5} placeholder={"Paste chat lines…\njanu timilai dherai maya garchu \ntum bahut cute ho\nsayang, makan already?"} className="w-full border rounded-xl p-2 text-sm mt-2" />
      <button onClick={go} className="bg-black text-white rounded-xl px-4 py-2 text-sm font-bold mt-1">Import into couple chat</button>
      {done && <p className="text-xs text-green-700 mt-1">{done}</p>}
    </div>
  );
}

/* ---------------- COUPLE link/unlink + sync ---------------- */
function Couple({ me, setMe, data, onRefresh }: { me: User; setMe: (u: User) => void; data: CoupleData; onRefresh: () => void }) {
  const [join, setJoin] = useState("");
  const unlink = async () => {
    if (!confirm("Unlink partner? You can relink later but must pay 260 NPR again (if payments ON) unless invited/creator.")) return;
    const partner = me.partnerEmail ? await getUser(me.partnerEmail) : null;
    let paid = me.paid;
    if (paymentsOn() && me.email.toLowerCase() !== CREATOR_EMAIL && !isInvited(me.email)) paid = false;
    else if (me.email.toLowerCase() === CREATOR_EMAIL || isInvited(me.email)) paid = true;
    const u = { ...me, partnerEmail: null, paid };
    await saveUser(u); setMe(u);
    if (partner) await saveUser({ ...partner, partnerEmail: null });
    onRefresh();
  };
  const linkWith = async () => {
    const users = allUsers();
    const o = Object.values(users).find((x) => x.coupleCode === join.trim());
    if (!o) { alert("Code not found (needs internet)."); return; }
    if (paymentsOn() && me.email.toLowerCase() !== CREATOR_EMAIL && !isInvited(me.email) && !me.paid) { alert("Pay 260 NPR first (Pay/Profile tab)."); return; }
    const u = { ...me, partnerEmail: o.email, coupleCode: o.coupleCode, linkCount: me.linkCount + 1 };
    await saveUser({ ...o, partnerEmail: me.email }); await saveUser(u); setMe(u);
    setupCoupleListener(o.coupleCode);
    onRefresh();
  };
  const exportJSON = () => {
    const blob = new Blob([JSON.stringify({ code: me.coupleCode, data }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = `hlubia-${me.coupleCode}.json`; a.click();
  };
  const importJSON = (file: File) => {
    file.text().then((t) => { try { const j = JSON.parse(t); void saveCouple(me.coupleCode, j.data); onRefresh(); alert("Synced!"); } catch { alert("Bad file"); } });
  };
  return (
    <div className="text-sm">
      <h2 className="font-black text-base"> Couple Link</h2>
      <div className="bg-pink-50 rounded-xl p-2 mt-1">Your code: <b className="text-lg">{me.coupleCode}</b> <button onClick={() => navigator.clipboard.writeText(me.coupleCode)} className="text-xs bg-white rounded px-2 py-0.5 shadow ml-1">copy</button>
        <div>Partner: <b>{me.partnerEmail ?? "— solo (creator can stay solo)"}</b></div>
        <div>Links used: {me.linkCount} • Paid: {me.paid ? "yes " : "no "}</div></div>
      <div className="flex gap-2 mt-2">
        <input value={join} onChange={(e) => setJoin(e.target.value)} placeholder="Paste partner code to link" className="flex-1 border rounded-xl px-3 py-2" />
        <button onClick={() => void linkWith()} className="bg-pink-600 text-white rounded-xl px-3 font-bold">Link</button>
      </div>
      <button onClick={() => void unlink()} className="mt-2 bg-red-600 text-white rounded-xl px-3 py-1.5 font-bold">Unlink partner</button>
      <div className="mt-3 bg-white rounded-xl p-2 shadow">
        <div className="font-bold text-xs"> Sync (Firebase  live)</div>
        <p className="text-[11px] text-gray-600">Realtime sync is ON — partner sees every change instantly on their phone. Export/Import still available as backup.</p>
        <div className="flex gap-2 mt-1">
          <button onClick={exportJSON} className="text-xs bg-gray-900 text-white rounded-lg px-2 py-1">Export sync file</button>
          <label className="text-xs bg-gray-100 rounded-lg px-2 py-1 cursor-pointer">Import sync file<input type="file" className="hidden" accept=".json" onChange={(e) => e.target.files?.[0] && importJSON(e.target.files[0])} /></label>
        </div>
      </div>
    </div>
  );
}

/* ---------------- PAY ---------------- */
function formatCurVal(cur: string, val: number): string {
  const r = CURRENCY_RATES[cur] || CURRENCY_RATES.NPR;
  const dec = r.decimals ?? 0;
  return `${r.symbol} ${dec > 0 ? val.toFixed(dec) : Math.round(val).toLocaleString()}`;
}

function PayOptions({ me, onPaid }: { me: User; onPaid: (payType: "separate" | "together", partnerEmail: string) => void }) {
  const [cur, setCur] = useState("NPR");
  const [partner, setPartner] = useState(me.partnerEmail || "");
  const rate = CURRENCY_RATES[cur] || CURRENCY_RATES.NPR;
  const singleStr = formatCurVal(cur, rate.single);
  const bundleStr = formatCurVal(cur, rate.bundle);
  const savingsStr = formatCurVal(cur, Math.max(0, Number((rate.single * 2 - rate.bundle).toFixed(2))));

  return (
    <div>
      <div className="flex gap-2 justify-center items-center mt-1 text-sm">
        <select value={cur} onChange={(e) => setCur(e.target.value)} className="glass-input px-2 py-1 text-xs">
          {Object.keys(CURRENCY_RATES).map((k) => <option key={k}>{k}</option>)}
        </select>
        <span className="text-[11px] text-[#F6EFE6]/70">{rate.label} · fixed price</span>
      </div>

      <div className="grid sm:grid-cols-2 gap-2 mt-3 text-left">
        <div className="glass-soft rounded-xl p-3">
          <div className="font-semibold text-sm text-[#F6EFE6]">Option 1 — Pay separately</div>
          <div className="text-xl font-semibold mt-1 text-[#F3D7A1] tabular-nums">{singleStr} <span className="text-[11px] font-normal opacity-70">each</span></div>
          <p className="text-[11px] opacity-75 mt-1">Each person pays from their own device, then you share invite codes and link.</p>
          <button onClick={() => onPaid("separate", "")} className="btn-grad w-full mt-2 py-2 text-xs">I paid {singleStr} — unlock me</button>
        </div>
        <div className="glass-soft rounded-xl p-3 border" style={{ borderColor: "rgba(231,160,182,0.55)" }}>
          <div className="font-semibold text-sm text-[#F6EFE6]">Option 2 — Pay together <span className="chip ml-1">save {savingsStr}</span></div>
          <div className="text-xl font-semibold mt-1 text-[#E7A0B6] tabular-nums">{bundleStr} <span className="text-[11px] font-normal opacity-70">for both</span></div>
          <p className="text-[11px] opacity-75 mt-1">One payment unlocks <b>both</b> accounts. Enter partner email below.</p>
          <input value={partner} onChange={(e) => setPartner(e.target.value)} placeholder="partner email…" className="glass-input w-full px-2 py-1.5 text-xs mt-1" />
          <button onClick={() => onPaid("together", partner.trim().toLowerCase())} className="btn-grad w-full mt-2 py-2 text-xs">I paid {bundleStr} — unlock both</button>
        </div>
      </div>
      <p className="text-[10px] opacity-60 mt-2 text-center">One-time unlock · Prices are fixed per currency (never shifted by exchange swings).</p>
    </div>
  );
}

function Paywall({ me, onRefresh }: { me: User; onRefresh: () => void }) {
  const unlock = async (payType: "separate" | "together", partnerEmail: string) => {
    const base = (await getUser(me.email)) ?? me;
    const u: User = { ...base, paid: true, payType, paidAt: Date.now(), linkCount: base.linkCount + 1 };
    await saveUser(u);
    if (payType === "together") {
      const pEmail = (partnerEmail || base.partnerEmail || "").toLowerCase();
      if (pEmail && pEmail !== u.email) {
        const p = await getUser(pEmail);
        if (p) await saveUser({ ...p, paid: true, payType: "together", paidAt: Date.now() });
        await claimBundle(pEmail, u.email);
      }
    }
    onRefresh();
  };
  return (
    <div className="glass rounded-[22px] p-5 text-center max-w-lg mx-auto">
      <h2 className="font-black text-xl"> One-time link fee</h2>
      <BankBox compact />
      <PayOptions me={me} onPaid={(t, p) => void unlock(t, p)} />
      <p className="text-[11px] opacity-60 mt-2">Creator {CREATOR_EMAIL} + invited slot emails skip this while payments are OFF.</p>
    </div>
  );
}
function BankBox({ compact }: { compact?: boolean }) {
  const b = bankInfo();
  return (
    <div className={`text-xs glass-soft rounded-xl p-3 ${compact ? "" : "mt-2"} text-left`}>
      <b> How to pay — scan with eSewa:</b>
      <div className="flex gap-3 mt-2 items-start">
        <img
          src={b.qr || "/qr.jpg"} alt="eSewa QR — rexrana69"
          className="w-36 h-36 rounded-lg border border-white/30 object-contain bg-white"
          onError={(e) => { (e.currentTarget as HTMLImageElement).style.display = "none"; }}
        />
        <div className="flex-1">
          <div className="whitespace-pre-wrap text-[11px]">{b.text || "eSewa — rexrana69 (scan the QR). After paying, tap your option below."}</div>
          <div className="text-[11px] mt-2"> <b>Overseas?</b> eSewa is Nepal-only. {b.wise || "Ask the creator for the Wise link, then pay the USD/EUR equivalent above."}</div>
        </div>
      </div>
    </div>
  );
}
function PayProfile({ me, setMe, onRefresh, onOpenDeletion }: { me: User; setMe: (u: User) => void; onRefresh: () => void; onOpenDeletion?: () => void }) {
  const [bt, setBt] = useState(bankInfo().text);
  const [qr, setQr] = useState(bankInfo().qr);
  const [wise, setWise] = useState(bankInfo().wise);
  const [on, setOn] = useState(paymentsOn());
  const [priv, setPriv] = useState(privateMode());
  const isCreator = isCreatorEmail(me.email);
  const markPaid = async (payType: "separate" | "together", partnerEmail: string) => {
    const u: User = { ...me, paid: true, payType, paidAt: Date.now(), linkCount: me.linkCount + 1 };
    await saveUser(u); setMe(u);
    if (payType === "together") {
      const pEmail = (partnerEmail || me.partnerEmail || "").toLowerCase();
      if (pEmail && pEmail !== me.email) {
        const p = await getUser(pEmail);
        if (p) await saveUser({ ...p, paid: true, payType: "together", paidAt: Date.now() });
        await claimBundle(pEmail, me.email);
      }
    }
    onRefresh();
  };
  return (
    <div className="text-sm space-y-3">
      <h2 className="font-black text-base"> Pay / Profile</h2>
      <div className="bg-white rounded-xl p-3 shadow text-gray-900">
        <div>Name: <b>{me.name}</b> • {me.email} • Age {me.age} • Region {me.region} • Lang {me.language}</div>
        <div className="mt-1">Couple code: <b>{me.coupleCode}</b> • Paid: {me.paid ? "" : ""} • Links: {me.linkCount}</div>
        <div className="mt-2 flex items-center gap-2">
          <span className="text-xs font-bold">I am a</span>
          {(["male", "female"] as const).map((g) => (
            <button key={g} onClick={() => {
              const u: User = {
                ...me, gender: g,
                trackers: g === "male"
                  ? { ...(me.trackers ?? {}), [encodeEmail(me.email)]: me.trackers?.[encodeEmail(me.email)] ?? emptyTracker() }
                  : {},
              };
              setMe(u); void saveUser(u);
            }} className={`text-xs px-2.5 py-1 rounded-lg font-bold border ${me.gender === g ? "tabpill-active" : "tabpill"}`}>
              {g === "male" ? "Man / Boy" : "Woman / Girl"}
            </button>
          ))}
        </div>
        <p className="text-[10px] text-gray-500 mt-1">Male accounts get the private no-fap streak tracker in the calendar.</p>
      </div>

      <div className="bg-white rounded-xl p-3 shadow text-gray-900">
        <div className="font-bold text-xs">Payment status: {me.paid ? ` Paid ${me.payType === "together" ? "(together )" : me.payType === "separate" ? "(separate )" : "(free )"}` : " Not paid"}</div>
        <BankBox />
        {!me.paid && paymentsOn() && <PayOptions me={me} onPaid={(t, p) => void markPaid(t, p)} />}
        {!me.paid && !paymentsOn() && <p className="text-[11px] mt-1 text-gray-600">Payments are OFF — you can use everything free for now.</p>}
      </div>

      {/* Privacy & Right to Data Erasure */}
      <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-white">
        <div>
          <div className="font-bold text-red-200"> Privacy &amp; Data Erasure (GDPR / CCPA)</div>
          <div className="text-[11px] text-white/70">Permanently delete your account, medical data, and couple history anytime.</div>
        </div>
        {onOpenDeletion && (
          <button
            onClick={onOpenDeletion}
            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-500 text-white font-bold transition text-xs shrink-0"
          >
            Request Data Deletion
          </button>
        )}
      </div>
      {isCreator && (
        <div className="bg-violet-50 rounded-xl p-2 shadow">
          <div className="font-black text-xs"> Creator payment setup (only you see this)</div>
          <p className="text-[11px]">Your eSewa QR lives at <b>/qr.jpg</b> (already saved ). Overseas friends can&apos;t use eSewa — add your Wise link below for them.</p>
          <textarea value={bt} onChange={(e) => setBt(e.target.value)} rows={2} placeholder={`e.g. eSewa rexrana69 — scan QR, send ${LINK_PRICE_NPR} NPR (or ${BUNDLE_PRICE_NPR} for both), screenshot to …`} className="w-full border rounded-lg p-2 text-xs mt-1" />
          <input value={qr} onChange={(e) => setQr(e.target.value)} placeholder="QR path (default /qr.jpg)" className="w-full border rounded-lg p-2 text-xs mt-1" />
          <input value={wise} onChange={(e) => setWise(e.target.value)} placeholder="Wise link for overseas (e.g. https://wise.com/pay/me/...)" className="w-full border rounded-lg p-2 text-xs mt-1" />
          <div className="flex flex-wrap gap-2 mt-1">
            <button onClick={() => { void setBankInfo(bt, qr || "/qr.jpg", wise); alert("Saved to Firebase "); }} className="text-xs bg-black text-white rounded-lg px-3 py-1 font-bold">Save payment info</button>
            <button onClick={() => { void setPaymentsOn(!on); setOn(!on); }} className={`text-xs rounded-lg px-3 py-1 font-bold ${on ? "bg-red-600 text-white" : "bg-green-600 text-white"}`}>{on ? "Stop payments" : "Start payments"}</button>
            <button onClick={() => { void setPrivateMode(!priv); setPriv(!priv); }} className={`text-xs rounded-lg px-3 py-1 font-bold ${priv ? "bg-amber-600 text-white" : "bg-gray-500 text-white"}`}>{priv ? " Private: ON (invite-only)" : " Private: OFF (public)"}</button>
          </div>
          <p className="text-[10px] mt-1">Private ON = only your 9 slot emails (+ you) can even open the site. Prices: {LINK_PRICE_NPR} each separately · {BUNDLE_PRICE_NPR} together.</p>
        </div>
      )}
    </div>
  );
}

/* ---------------- ADMIN ---------------- */
const SLOT_LABELS = ["You + your GF ", "Friend + his GF ", "Slot 3", "Slot 4", "Slot 5", "Slot 6", "Slot 7", "Slot 8", "Slot 9"];
function Admin({ me, onRefresh }: { me: User; onRefresh: () => void }) {
  const isCreator = me.email.toLowerCase() === CREATOR_EMAIL;
  const [list, setList] = useState<string[]>(invites());
  const [pairSlots, setPairSlots] = useState<Slot[]>(slots());
  const [drafts, setDrafts] = useState<Slot[]>(slots());
  useEffect(() => {
    const h = () => { setList([...invites()]); setPairSlots(slots()); setDrafts(slots()); };
    ["soren-invites-updated", "soren-payments-updated", "soren-slots-updated"].forEach((e) => window.addEventListener(e, h));
    return () => ["soren-invites-updated", "soren-payments-updated", "soren-slots-updated"].forEach((e) => window.removeEventListener(e, h));
  }, []);
  if (!isCreator) return <p className="text-sm"> Only {CREATOR_EMAIL} can open Admin. You can request access from him.</p>;
  const saveSlot = async (i: number) => {
    const d = { a: drafts[i].a.trim().toLowerCase(), b: drafts[i].b.trim().toLowerCase() };
    if (d.a && !d.a.includes("@")) { alert("First email looks wrong"); return; }
    if (d.b && !d.b.includes("@")) { alert("Second email looks wrong"); return; }
    // remove old pair from free list
    const old = pairSlots[i] || { a: "", b: "" };
    for (const x of [old.a, old.b]) if (x && x !== d.a && x !== d.b) await removeInvite(x);
    // add new pair to free list + mark paid
    for (const x of [d.a, d.b]) {
      if (!x) continue;
      await addInvite(x);
      const u = await getUser(x);
      if (u) await saveUser({ ...u, paid: true });
    }
    const next = slots(); next[i] = d;
    await setSlots(next);
    setPairSlots(next); setDrafts(next); setList([...invites()]); onRefresh();
  };
  const clearSlot = async (i: number) => {
    const old = pairSlots[i] || { a: "", b: "" };
    for (const x of [old.a, old.b]) if (x) await removeInvite(x);
    const next = slots(); next[i] = { a: "", b: "" };
    await setSlots(next);
    setPairSlots(next); setDrafts(next); setList([...invites()]); onRefresh();
  };
  const filled = pairSlots.filter((s) => s.a || s.b).length;
  return (
    <div className="text-sm">
      <h2 className="font-black text-base"> Creator Admin — {SLOT_COUNT} couple slots ({filled}/{SLOT_COUNT} used)</h2>
      <p className="text-[11px] text-gray-600">Only YOU ({CREATOR_EMAIL}) can add/remove. Site is <b>{privateMode() ? " PRIVATE — only slot emails can open it" : " PUBLIC — anyone can register"}</b> (toggle in Pay/Profile). Invited people skip the wall while payments are OFF; once ON they choose {LINK_PRICE_NPR} separate / {BUNDLE_PRICE_NPR} together.</p>
      <div className="space-y-2 mt-2">
        {Array.from({ length: SLOT_COUNT }, (_, i) => {
          const active = Boolean(pairSlots[i]?.a || pairSlots[i]?.b);
          return (
            <div key={i} className={`rounded-xl p-2 shadow ${active ? "bg-green-50" : "bg-gray-50"}`}>
              <div className="font-bold text-xs mb-1">Slot {i + 1} — {SLOT_LABELS[i]} {active ? "" : ""}</div>
              <div className="flex flex-col sm:flex-row gap-1">
                <input value={drafts[i]?.a || ""} onChange={(e) => setDrafts((d) => d.map((s, j) => j === i ? { ...s, a: e.target.value } : s))} placeholder="person 1 email…" className="flex-1 border rounded-lg px-2 py-1.5 text-xs" />
                <input value={drafts[i]?.b || ""} onChange={(e) => setDrafts((d) => d.map((s, j) => j === i ? { ...s, b: e.target.value } : s))} placeholder="person 2 email…" className="flex-1 border rounded-lg px-2 py-1.5 text-xs" />
                <div className="flex gap-1">
                  <button onClick={() => void saveSlot(i)} className="bg-green-600 text-white rounded-lg px-3 py-1.5 text-xs font-bold">Save</button>
                  {active && <button onClick={() => void clearSlot(i)} className="bg-red-100 text-red-600 rounded-lg px-3 py-1.5 text-xs font-bold">Clear</button>}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <div className="mt-2 text-xs bg-white rounded-lg p-2 shadow">
        <div className="font-bold">All free emails ({list.length}):</div>
        <div className="text-[11px] text-gray-600 break-words">{list.join(", ")}</div>
      </div>
      <div className="mt-2 text-[11px] text-gray-500">Payments: {paymentsOn() ? "ON (public must pay)" : "OFF (prototype open)"} • Firebase: {firebaseReady ? "connected " : "not configured — local mode"}</div>
    </div>
  );
}
