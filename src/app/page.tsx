"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  BookOpen,
  Calendar as CalendarIcon,
  CheckSquare,
  CreditCard,
  Crown,
  Download,
  Flame,
  Heart,
  HeartPulse,
  Image as ImageIcon,
  Layers,
  LayoutGrid,
  Link2,
  Lock,
  MapPin,
  MessageSquare,
  Palette,
  ShoppingBag,
  Sliders,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import {
  APP_NAME,
  APP_TAGLINE,
  CREATOR_EMAIL,
  MOOD_THEMES,
  detectMoodFree,
  gregorianToHlubia,
  relationshipInsights,
} from "@/lib/soren-core";
import { DEMO_USER, createDemoCoupleData } from "@/lib/demo-data";
import {
  calcAge,
  canUseApp,
  coupleData,
  getUser,
  isVipOrCreator,
  joinInviteCode,
  lookupInviteCode,
  makeCode,
  onAuthChange,
  privateMode,
  saveCouple,
  saveUser,
  session,
  setSession,
  setupCoupleListener,
  setupFirebaseListeners,
  signIn,
  signOut,
  signUp,
  siteAllows,
  type AdultVaultState,
  type CalendarTask,
  type CoupleData,
  type CoupleExpense,
  type CoupleMemory,
  type CoupleMilestone,
  type CouplePlace,
  type CoupleSavingsGoal,
  type CoupleShoppingItem,
  type MedicalRecord,
  type Medication,
  type Msg,
  type PartnerHealthProfile,
  type User,
} from "@/lib/store";
import { encodeEmail } from "@/lib/firebase-client";
import { emptyTracker, type EventItem } from "@/lib/calendar";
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
import LuxDialogs, { luxConfirm, toast } from "@/components/LuxDialogs";
import ChatTab from "@/components/hub/ChatTab";
import CalendarLegacyTab from "@/components/hub/CalendarTab";
import LauncherSheet, { type LauncherTabDef } from "@/components/hub/LauncherSheet";
import AdminPanel from "@/components/hub/AdminPanel";
import { PayProfile, Paywall } from "@/components/hub/PaymentsPanel";
import {
  CoupleLinkTab,
  DiaryTab,
  InsightsTab,
  LinksTab,
  MoodTab,
  NumerologyTab,
  SocialImportTab,
  TodosTab,
} from "@/components/hub/ExtraTabs";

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

const TABS: LauncherTabDef<Tab>[] = [
  { k: "chat", label: "Chat", group: "core", icon: MessageSquare },
  { k: "places", label: "Map", group: "core", icon: MapPin },
  { k: "hluu_dairy", label: "Hluu Dairy", group: "core", icon: Layers },
  { k: "hluloader", label: "HluLoader", group: "core", icon: Download },
  { k: "games", label: "Spark", group: "spark", icon: Zap },
  { k: "scrapbook", label: "Memory Wall", group: "spark", icon: ImageIcon },
  { k: "diary", label: "Diary", group: "spark", icon: BookOpen },
  { k: "mood", label: "Mood", group: "spark", icon: Heart },
  { k: "calendar", label: "13-Mo Calendar", group: "life", icon: CalendarIcon },
  { k: "todo", label: "Tasks", group: "life", icon: CheckSquare },
  { k: "finances", label: "Money & Goals", group: "life", icon: CreditCard },
  { k: "groceries", label: "Groceries", group: "life", icon: ShoppingBag },
  { k: "medical", label: "Health Vault", group: "life", icon: HeartPulse },
  { k: "numero", label: "Numerology", group: "more", icon: Sliders },
  { k: "ai", label: "Insights", group: "more", icon: Sparkles },
  { k: "vault", label: "Private Vault", group: "more", icon: Lock },
  { k: "links", label: "Saved Links", group: "more", icon: Link2 },
  { k: "social", label: "Import Chat", group: "more", icon: Users },
  { k: "couple", label: "Invite / Link", group: "more", icon: Users },
  { k: "pay", label: "Profile & Plan", group: "more", icon: CreditCard },
  { k: "admin", label: "Admin", group: "more", icon: Crown },
];

const CORE_TABS = TABS.filter((t) => t.group === "core");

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
  return e instanceof Error ? e.message : "Something went wrong. Retry.";
}

async function wipeCoupleData(code: string): Promise<void> {
  await saveCouple(code, {
    msgs: [],
    todos: [],
    diary: [],
    links: [],
    moods: {},
    events: [],
    medications: [],
    medicalRecords: [],
    healthProfiles: {},
    calendarTasks: [],
    places: [],
    milestones: [],
    questions: {},
    expenses: [],
    shoppingList: [],
    memories: [],
    vibeSync: {},
    streak: undefined,
    importantDocs: [],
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

function TopNav({
  onLogoClick,
  onOpenEntrance,
  streakCount,
}: {
  onLogoClick?: () => void;
  onOpenEntrance?: () => void;
  streakCount?: number;
}) {
  return (
    <nav className="fixed top-0 inset-x-0 z-30 px-4 pt-4">
      <div className="pillnav max-w-5xl mx-auto px-5 py-2.5 flex items-center justify-between gap-3 text-sm">
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2 tracking-wide text-white/95 hover:opacity-90 transition cursor-pointer"
        >
          <Heart className="w-4 h-4 text-[#E7A0B6]" strokeWidth={1.6} />
          <span className="font-serif text-base font-medium text-[#F3D7A1]">{APP_NAME}</span>
        </button>
        <div className="flex items-center gap-3 ml-auto text-xs">
          {streakCount !== undefined && streakCount > 0 && (
            <div className="px-2.5 py-1 rounded-full bg-[#3A2148]/70 border border-white/[0.08] text-[#F3D7A1] font-medium flex items-center gap-1">
              <Flame className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
              <span>{streakCount}d</span>
            </div>
          )}
          {onOpenEntrance && (
            <button
              type="button"
              onClick={onOpenEntrance}
              className="px-3 py-1 rounded-full bg-[#3A2148]/60 border border-white/[0.08] text-[#F3D7A1] font-medium hover:bg-[#3A2148] transition flex items-center gap-1 cursor-pointer"
            >
              <Sparkles className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} /> Sanctuary
            </button>
          )}
          <a href={`mailto:${CREATOR_EMAIL}`} className="hidden sm:inline-flex text-[#F6EFE6]/60 hover:text-[#F3D7A1] transition">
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

export default function HlubiaApp() {
  const [me, setMe] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(() => typeof window !== "undefined" && Boolean(session()));
  const [tab, setTab] = useState<Tab>("chat");
  const [data, setData] = useState<CoupleData>({ msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 });
  const [, setTick] = useState(0);

  const [mode, setMode] = useState<"login" | "register">("register");
  const [spaceMode, setSpaceMode] = useState<"core" | "spark" | "life" | "all">("core");
  const [relationshipMode, setRelationshipMode] = useState<"partner" | "bestie">("partner");
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [isMemoryDropOpen, setIsMemoryDropOpen] = useState(false);
  const [isMoreOpen, setIsMoreOpen] = useState(false);
  const [invitedFrom] = useState<string | null>(() => {
    if (typeof window === "undefined") return null;
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join") || sessionStorage.getItem("hlubia_pending_join");
      const fromName = params.get("from") || sessionStorage.getItem("hlubia_pending_from");
      return joinCode ? fromName || "Your person" : null;
    } catch {
      return null;
    }
  });
  const [f, setF] = useState(() => {
    const base = {
      name: "",
      email: "",
      pass: "",
      birthday: "2000-01-01",
      realBirthday: "2000-01-01",
      region: "Nepal",
      language: "Nepali-English",
      gender: "male" as "male" | "female",
      codeOpt: "create" as "create" | "paste",
      code: "",
    };
    if (typeof window === "undefined") return base;
    try {
      const params = new URLSearchParams(window.location.search);
      const joinCode = params.get("join") || sessionStorage.getItem("hlubia_pending_join");
      if (joinCode) return { ...base, codeOpt: "paste" as const, code: joinCode.trim().toUpperCase() };
    } catch {}
    return base;
  });
  const [authErr, setAuthErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [ageConsent, setAgeConsent] = useState(false);
  const [activeLegalModal, setActiveLegalModal] = useState<"privacy" | "terms" | "refund" | "cookie" | "deletion" | null>(null);
  const [calendarSubMode, setCalendarSubMode] = useState<"hlubia13" | "interactive" | "lunar13">("hlubia13");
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
  const [isThemeSelectorOpen, setIsThemeSelectorOpen] = useState(false);
  const stageRef = useRef<HTMLDivElement>(null);

  const persist = useCallback(
    async (d: CoupleData) => {
      setData({ ...d });
      if (!isDemoMode && me?.coupleCode) await saveCouple(me.coupleCode, d);
    },
    [isDemoMode, me]
  );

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

  const handleEnterEntrance = (relMode?: "partner" | "bestie") => {
    if (relMode) setRelationshipMode(relMode);
    setShowEntrance(false);
    try {
      sessionStorage.setItem("hlubia_entered_v1", "1");
    } catch {}
  };

  const startDemoMode = () => {
    setIsDemoMode(true);
    setMe({ ...DEMO_USER });
    setData(createDemoCoupleData());
    setShowEntrance(false);
    setTab("chat");
    toast("Live preview room ready — nothing is saved online.");
  };

  const handleSaveSavingsGoal = async (goal: CoupleSavingsGoal) => {
    const goals = data.savingsGoals || [];
    const idx = goals.findIndex((g) => g.id === goal.id);
    await persist({ ...data, savingsGoals: idx >= 0 ? goals.map((g, i) => (i === idx ? goal : g)) : [goal, ...goals] });
    toast("Savings goal updated");
  };
  const handleDeleteSavingsGoal = async (id: string) => {
    await persist({ ...data, savingsGoals: (data.savingsGoals || []).filter((g) => g.id !== id) });
    toast("Goal removed");
  };

  const handleShareInvite = async (u: User) => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_APP_URL || "https://soren-alpha.vercel.app";
    const url = `${origin}/?join=${encodeURIComponent(u.coupleCode)}&from=${encodeURIComponent(u.name)}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `${u.name} invited you to Hlubia`, text: "Join my private space on Hlubia.", url });
        return;
      }
    } catch {}
    try {
      await navigator.clipboard.writeText(url);
      toast("Invite link copied");
    } catch {
      toast(`Invite code: ${u.coupleCode}`);
    }
  };

  const handleSelectTheme = async (themeId: string) => {
    setCurrentTheme(themeId);
    try {
      localStorage.setItem("hlubia_theme_v1", themeId);
    } catch {}
    if (me?.coupleCode) await persist({ ...data, activeBackground: themeId });
    toast("Atmosphere updated");
  };

  const handleSavePlace = async (place: CouplePlace) => {
    const places = data.places || [];
    const idx = places.findIndex((p) => p.id === place.id);
    await persist({ ...data, places: idx >= 0 ? places.map((p, i) => (i === idx ? place : p)) : [place, ...places] });
    toast("Place saved to our map");
  };
  const handleDeletePlace = async (id: string) => {
    await persist({ ...data, places: (data.places || []).filter((p) => p.id !== id) });
    toast("Place removed");
  };
  const handleToggleVisited = async (id: string) => {
    const places = (data.places || []).map((p) => {
      if (p.id !== id) return p;
      const nextStatus: "wishlist" | "visited" = p.status === "visited" ? "wishlist" : "visited";
      return { ...p, status: nextStatus, visitedDate: nextStatus === "visited" ? new Date().toISOString().split("T")[0] : undefined };
    });
    await persist({ ...data, places });
    toast("Travel status updated");
  };

  const handleSaveAnswer = async (date: string, question: string, text: string) => {
    if (!me) return;
    const questions = { ...(data.questions || {}) };
    const prev = questions[date] || { date, question, answers: {} };
    questions[date] = { ...prev, question, answers: { ...prev.answers, [me.email.toLowerCase()]: { text, answeredAt: Date.now() } } };
    await persist({ ...data, questions });
    toast("Answer locked in");
  };
  const handleSaveMilestone = async (milestone: CoupleMilestone) => {
    const ms = data.milestones || [];
    const idx = ms.findIndex((m) => m.id === milestone.id);
    await persist({ ...data, milestones: idx >= 0 ? ms.map((m, i) => (i === idx ? milestone : m)) : [...ms, milestone] });
    toast("Milestone saved");
  };
  const handleDeleteMilestone = async (id: string) => {
    await persist({ ...data, milestones: (data.milestones || []).filter((m) => m.id !== id) });
    toast("Milestone removed");
  };
  const handleSendLovePing = async (emoji: string) => {
    if (!me) return;
    const pingMsg: Msg = { id: String(Date.now()), from: me.email, text: `Sent a Partner Pulse (${emoji})`, ts: Date.now(), likes: [] };
    await persist({ ...data, msgs: [...data.msgs, pingMsg] });
    toast("Thinking of you pulse sent");
  };

  const handleSaveMedication = async (med: Medication) => {
    const meds = data.medications || [];
    const idx = meds.findIndex((m) => m.id === med.id);
    await persist({ ...data, medications: idx >= 0 ? meds.map((m, i) => (i === idx ? med : m)) : [med, ...meds] });
    toast("Medication saved");
  };
  const handleDeleteMedication = async (id: string) => {
    await persist({ ...data, medications: (data.medications || []).filter((m) => m.id !== id) });
    toast("Medication removed");
  };
  const handleSaveRecord = async (rec: MedicalRecord) => {
    const recs = data.medicalRecords || [];
    const idx = recs.findIndex((r) => r.id === rec.id);
    await persist({ ...data, medicalRecords: idx >= 0 ? recs.map((r, i) => (i === idx ? rec : r)) : [rec, ...recs] });
    toast("Medical record saved");
  };
  const handleDeleteRecord = async (id: string) => {
    await persist({ ...data, medicalRecords: (data.medicalRecords || []).filter((r) => r.id !== id) });
    toast("Medical record deleted");
  };
  const handleSaveProfile = async (email: string, prof: PartnerHealthProfile) => {
    await persist({ ...data, healthProfiles: { ...(data.healthProfiles || {}), [email.toLowerCase()]: prof } });
    toast("Health profile updated");
  };

  const handleSaveEvent = async (ev: EventItem) => {
    const evs = data.events || [];
    const idx = evs.findIndex((e) => e.id === ev.id);
    await persist({ ...data, events: idx >= 0 ? evs.map((e, i) => (i === idx ? ev : e)) : [ev, ...evs] });
    toast("Event saved");
  };
  const handleDeleteEvent = async (id: string) => {
    await persist({ ...data, events: (data.events || []).filter((e) => e.id !== id) });
    toast("Event deleted");
  };
  const handleSaveTask = async (task: CalendarTask) => {
    const tasks = data.calendarTasks || [];
    const idx = tasks.findIndex((t) => t.id === task.id);
    await persist({ ...data, calendarTasks: idx >= 0 ? tasks.map((t, i) => (i === idx ? task : t)) : [task, ...tasks] });
    toast("Task updated");
  };
  const handleDeleteTask = async (id: string) => {
    await persist({ ...data, calendarTasks: (data.calendarTasks || []).filter((t) => t.id !== id) });
    toast("Task deleted");
  };
  const handleBatchUpdateTasks = async (tasks: CalendarTask[]) => {
    await persist({ ...data, calendarTasks: tasks });
  };

  const handleSaveExpense = async (expense: CoupleExpense) => {
    const ex = data.expenses || [];
    const idx = ex.findIndex((e) => e.id === expense.id);
    await persist({ ...data, expenses: idx >= 0 ? ex.map((e, i) => (i === idx ? expense : e)) : [expense, ...ex] });
    toast("Expense logged");
  };
  const handleDeleteExpense = async (id: string) => {
    await persist({ ...data, expenses: (data.expenses || []).filter((e) => e.id !== id) });
    toast("Expense deleted");
  };

  const handleSaveShoppingItem = async (item: CoupleShoppingItem) => {
    const list = data.shoppingList || [];
    const idx = list.findIndex((i) => i.id === item.id);
    await persist({ ...data, shoppingList: idx >= 0 ? list.map((i, j) => (j === idx ? item : i)) : [item, ...list] });
    toast("Item added");
  };
  const handleDeleteShoppingItem = async (id: string) => {
    await persist({ ...data, shoppingList: (data.shoppingList || []).filter((i) => i.id !== id) });
  };
  const handleToggleShoppingItem = async (id: string) => {
    await persist({ ...data, shoppingList: (data.shoppingList || []).map((i) => (i.id === id ? { ...i, done: !i.done } : i)) });
  };
  const handleClearCompletedShopping = async () => {
    await persist({ ...data, shoppingList: (data.shoppingList || []).filter((i) => !i.done) });
    toast("Completed items cleared");
  };

  const handleSaveMemory = async (memory: CoupleMemory) => {
    const mems = data.memories || [];
    const idx = mems.findIndex((m) => m.id === memory.id);
    await persist({ ...data, memories: idx >= 0 ? mems.map((m, i) => (i === idx ? memory : m)) : [memory, ...mems] });
    toast("Memory pinned");
  };
  const handleDeleteMemory = async (id: string) => {
    await persist({ ...data, memories: (data.memories || []).filter((m) => m.id !== id) });
    toast("Memory removed");
  };
  const handleToggleMemoryLike = async (id: string) => {
    if (!me) return;
    const memories = (data.memories || []).map((m) => {
      if (m.id !== id) return m;
      const likes = m.likes || [];
      return { ...m, likes: likes.includes(me.email) ? likes.filter((e) => e !== me.email) : [...likes, me.email] };
    });
    await persist({ ...data, memories });
  };
  const handleSaveSyncAnswer = async (questionId: string, pick: "A" | "B") => {
    if (!me) return;
    const vibeSync = { ...(data.vibeSync || {}) };
    const prev = vibeSync[questionId] || { id: questionId, answers: {} };
    vibeSync[questionId] = { ...prev, answers: { ...prev.answers, [me.email]: pick } };
    await persist({ ...data, vibeSync });
    toast("Choice locked in");
  };
  const handleSetVibe = async (emoji: string, text: string) => {
    if (!me) return;
    await persist({ ...data, vibeStatus: { ...(data.vibeStatus || {}), [me.email.toLowerCase()]: { emoji, text, ts: Date.now() } } });
    toast(`Status updated: ${text}`);
  };
  const handleUpdateVault = async (vaultState: AdultVaultState) => {
    await persist({ ...data, adultVault: vaultState });
    toast("Intimacy Vault updated");
  };

  const doLogout = async () => {
    if (isDemoMode) {
      setIsDemoMode(false);
      setMe(null);
      setData({ msgs: [], todos: [], diary: [], links: [], moods: {}, updatedAt: 0 });
      return;
    }
    try {
      await signOut();
    } catch {}
    setSession(null);
    setMe(null);
  };

  const handleDataDeletion = async () => {
    if (!me) return;
    await wipeCoupleData(me.coupleCode);
    await doLogout();
    toast("All room data and local records have been erased.");
  };

  useEffect(() => {
    const s = session();
    try {
      setupFirebaseListeners(s);
    } catch {}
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
          try {
            setupCoupleListener(u.coupleCode);
          } catch {}
          setData({ ...coupleData(u.coupleCode) });
        }
        setLoading(false);
      });
    } catch {
      queueMicrotask(() => setLoading(false));
    }
    if (s) {
      getUser(s)
        .then((u) => {
          if (u) {
            setMe(u);
            try {
              setupCoupleListener(u.coupleCode);
            } catch {}
            setData({ ...coupleData(u.coupleCode) });
          }
          setLoading(false);
        })
        .catch(() => setLoading(false));
    }
    const to = setTimeout(() => setLoading(false), 1500);
    return () => {
      un();
      clearTimeout(to);
      window.removeEventListener("soren-couple", h);
      evts.forEach((e) => window.removeEventListener(e, rerender));
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!me?.coupleCode || isDemoMode) return;
    const today = new Date().toISOString().split("T")[0];
    const prev = data.streak || { count: 1, lastActiveDate: today, longestStreak: 1 };
    if (prev.lastActiveDate === today) return;
    const diff = Math.round((new Date(today).getTime() - new Date(prev.lastActiveDate).getTime()) / 86400000);
    const nextCount = diff === 1 ? prev.count + 1 : diff > 1 ? 1 : prev.count;
    const timer = window.setTimeout(() => {
      void persist({ ...data, streak: { count: nextCount, lastActiveDate: today, longestStreak: Math.max(nextCount, prev.longestStreak || 1) } });
    }, 0);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [me?.coupleCode, data.updatedAt]);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    let rafId = 0;
    const el = stageRef.current;
    if (!el) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType === "touch" || rafId) return;
      const { clientX: cx, clientY: cy } = e;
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

  const safeMsgs = useMemo(() => (Array.isArray(data.msgs) ? data.msgs : []), [data.msgs]);
  const aiMood = useMemo(() => detectMoodFree(safeMsgs.map((m) => m.text)), [safeMsgs]);
  const hlubiaToday = useMemo(() => gregorianToHlubia(new Date()), []);
  const insights = useMemo(() => relationshipInsights(safeMsgs.map((m) => ({ from: m.from, text: m.text }))), [safeMsgs]);

  // Age gate strictly preserved per user instruction (15+ signup + ageConsent)
  const doRegister = async () => {
    setAuthErr("");
    if (!f.name || !f.email || !f.pass) {
      setAuthErr("Fill name, email, password.");
      return;
    }
    if (f.pass.length < 6) {
      setAuthErr("Password must be 6+ characters.");
      return;
    }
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
      const ok = await luxConfirm("You entered two different birthdays. Continue using REAL birthday for numerology?");
      if (!ok) return;
    }
    setBusy(true);
    try {
      const hasJoin = f.codeOpt === "paste" && f.code.trim().length > 0;
      if (!siteAllows(f.email, hasJoin)) {
        setAuthErr("Hlubia is private right now. Paste an invite code from your person or ask the creator to add you.");
        return;
      }
      let code = makeCode();
      let partnerEmail: string | null = null;
      let partnerUid: string | null = null;
      if (hasJoin) {
        const found = await lookupInviteCode(f.code);
        if (!found) {
          setAuthErr("Invite code not found (needs internet). Ask your person for the exact code or choose Create new.");
          return;
        }
        code = found.code;
        partnerEmail = found.ownerEmail;
        partnerUid = found.ownerUid;
      }
      const created = await signUp(f.email, f.pass, {
        name: f.name,
        birthday: f.birthday,
        realBirthday: f.realBirthday,
        age,
        coupleCode: code,
        partnerEmail,
        partnerUid,
        linkCount: partnerEmail ? 1 : 0,
        createdAt: Date.now(),
        region: f.region,
        language: f.language,
        manualMood: "loving",
        gender: f.gender,
        relationshipType: relationshipMode,
        trackers: f.gender === "male" ? { [encodeEmail(f.email.toLowerCase())]: emptyTracker() } : {},
      });
      if (hasJoin && partnerUid) {
        try {
          await joinInviteCode(code, created);
        } catch {}
      }
      setSession(created.email);
      setMe(created);
      setupCoupleListener(code);
      await saveCouple(code, coupleData(code));
      setData({ ...coupleData(code) });
    } catch (e) {
      setAuthErr(fbErr(e));
    } finally {
      setBusy(false);
    }
  };

  const doLogin = async () => {
    setAuthErr("");
    setBusy(true);
    try {
      await signIn(f.email, f.pass);
      const u = await getUser(f.email);
      if (!u) {
        setAuthErr("Signed in but profile missing — Register first.");
        return;
      }
      setSession(u.email);
      setMe(u);
      setupCoupleListener(u.coupleCode);
      setData({ ...coupleData(u.coupleCode) });
    } catch (e) {
      setAuthErr(fbErr(e));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: "radial-gradient(120% 90% at 50% 30%, #2a1c3f 0%, #120c22 55%, #0a0714 100%)" }}>
        <LuxDialogs />
        <div className="text-center animate-fadeIn px-6">
          <Heart className="w-8 h-8 text-[#E7A0B6] mx-auto mb-3" strokeWidth={1.5} />
          <div className="font-serif text-4xl text-[#F3D7A1] tracking-wide">{APP_NAME}</div>
          <div className="mt-2 text-[10px] tracking-[0.32em] uppercase text-[#F6EFE6]/45">Opening your sanctuary</div>
          <div className="mx-auto mt-5 h-px w-28 bg-gradient-to-r from-transparent via-[#F3D7A1]/50 to-transparent" />
          <button type="button" onClick={() => setLoading(false)} className="mt-6 text-[11px] tracking-wider uppercase text-[#F3D7A1]/70 hover:text-[#F3D7A1] transition-colors cursor-pointer">
            Enter now
          </button>
        </div>
      </div>
    );
  }

  if (!me) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4 pb-32 sm:pb-4">
        <LuxDialogs />
        {showEntrance && <Entrance3D onEnter={handleEnterEntrance} onTryDemo={startDemoMode} invitedFrom={invitedFrom} />}
        <HlubiaScene mood={MOOD_THEMES.loving.primary} themeId={currentTheme} variant="room" />
        <TopNav onOpenEntrance={() => setShowEntrance(true)} />

        <div className="relative glass anim-rise w-full max-w-md rounded-[26px] px-7 py-8 mt-16">
          {invitedFrom && (
            <div className="mb-4 rounded-xl bg-[#3A2148]/70 border border-[#E7A0B6]/35 px-3.5 py-2.5 text-center text-xs text-[#F6EFE6]">
              <span className="font-semibold text-[#F3D7A1]">{invitedFrom}</span> invited you into Hlubia.
            </div>
          )}
          <div className="text-center mb-6">
            <h1 className="heading-section text-3xl text-[#F3D7A1]">
              {mode === "register" ? "Create your space" : "Welcome back"}
            </h1>
            <p className="text-sm text-[#F6EFE6]/65 mt-1.5 body-editorial mx-auto">{APP_TAGLINE}</p>
            <p className="text-xs text-[#F6EFE6]/65 mt-2">
              {mode === "register" ? "Already have a room?" : "New to Hlubia?"}{" "}
              <button type="button" onClick={() => { setMode(mode === "register" ? "login" : "register"); setAuthErr(""); }} className="text-[#E7A0B6] link-underline font-medium cursor-pointer">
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
                <label className="block text-[11px] font-bold text-white/80">
                  Birthday
                  <input type="date" value={f.birthday} onChange={(e) => setF({ ...f, birthday: e.target.value })} className="glass-input w-full px-3 py-2 mt-1" />
                </label>
                <label className="block text-[11px] font-bold text-white/80">
                  Real birthday
                  <input type="date" value={f.realBirthday} onChange={(e) => setF({ ...f, realBirthday: e.target.value })} className="glass-input w-full px-3 py-2 mt-1" />
                </label>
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
                  <button type="button" onClick={() => setRelationshipMode("partner")} className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${relationshipMode === "partner" ? "tabpill-active" : "tabpill"}`}>Partner</button>
                  <button type="button" onClick={() => setRelationshipMode("bestie")} className={`py-2 text-xs font-medium rounded-lg border cursor-pointer ${relationshipMode === "bestie" ? "tabpill-active" : "tabpill"}`}>Best Friends</button>
                </div>
                <div className="text-[11px] font-semibold text-[#F6EFE6]/75 mb-1">I am a</div>
                <div className="grid grid-cols-2 gap-2">
                  {(["male", "female"] as const).map((g) => (
                    <button type="button" key={g} onClick={() => setF({ ...f, gender: g })} className={`py-2 text-xs font-semibold rounded-lg border cursor-pointer ${f.gender === g ? "tabpill-active" : "tabpill"}`}>
                      {g === "male" ? "Man / Boy" : "Woman / Girl"}
                    </button>
                  ))}
                </div>
              </div>

              <div className="glass-soft rounded-xl p-3">
                <div className="text-xs font-semibold mb-1.5 text-[#F6EFE6]/90">Link with your person? <span className="font-normal text-[#F6EFE6]/50">(optional)</span></div>
                <label className="text-xs flex gap-2 items-center py-0.5"><input type="radio" checked={f.codeOpt === "create"} onChange={() => setF({ ...f, codeOpt: "create" })} /> Create new code</label>
                <label className="text-xs flex gap-2 items-center py-0.5"><input type="radio" checked={f.codeOpt === "paste"} onChange={() => setF({ ...f, codeOpt: "paste" })} /> Paste invite code</label>
                {f.codeOpt === "paste" && <input placeholder="HLUBIA-XXXXX" value={f.code} onChange={(e) => setF({ ...f, code: e.target.value })} className="glass-input w-full px-3 py-2 mt-1.5" />}
              </div>

              {/* Age & COPPA Consent Checkbox — unchanged per user request */}
              <div className="pt-1">
                <label className="flex items-start gap-2 text-xs text-white/80 select-none cursor-pointer">
                  <input type="checkbox" checked={ageConsent} onChange={(e) => setAgeConsent(e.target.checked)} className="mt-0.5 rounded" />
                  <span>
                    I confirm I am at least 15 years old and agree to the{" "}
                    <button type="button" onClick={() => setActiveLegalModal("terms")} className="underline text-[#F3D7A1] hover:text-[#F6EFE6] font-medium">Terms of Service</button>{" "}
                    and{" "}
                    <button type="button" onClick={() => setActiveLegalModal("privacy")} className="underline text-[#F3D7A1] hover:text-[#F6EFE6] font-medium">Privacy Policy</button>.
                  </span>
                </label>
              </div>

              <button type="button" onClick={() => void doRegister()} disabled={busy} className="btn-grad w-full py-3.5 text-sm disabled:opacity-50 cursor-pointer">
                {busy ? "Creating…" : "Create My Space"}
              </button>
            </div>
          ) : (
            <div className="space-y-3 text-sm">
              <input placeholder="Email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <input placeholder="Password" type="password" value={f.pass} onChange={(e) => setF({ ...f, pass: e.target.value })} className="glass-input w-full px-4 py-2.5" />
              <button type="button" onClick={() => void doLogin()} disabled={busy} className="btn-grad w-full py-3.5 text-sm disabled:opacity-50 cursor-pointer">
                {busy ? "Signing in…" : "Enter Your Space"}
              </button>
            </div>
          )}

          {authErr && <p className="text-[#F6D5CE] text-xs mt-3 text-center">{authErr}</p>}

          <p className="text-[10px] text-[#F6EFE6]/45 text-center mt-5">Private realtime sync · zero ads · zero location surveillance</p>
          <button type="button" onClick={startDemoMode} className="mt-3 w-full py-2.5 px-4 rounded-xl bg-white/[0.04] hover:bg-[#3A2148]/60 border border-white/[0.08] text-xs font-medium text-[#F3D7A1] transition cursor-pointer">
            Preview live room (no signup)
          </button>
          <div className="flex flex-wrap justify-center gap-x-3 gap-y-2 text-[10px] text-white/55 mt-3">
            <button type="button" onClick={() => setActiveLegalModal("privacy")} className="underline hover:text-white transition cursor-pointer">Privacy</button>
            <span>•</span>
            <button type="button" onClick={() => setActiveLegalModal("terms")} className="underline hover:text-white transition cursor-pointer">Terms</button>
            <span>•</span>
            <button type="button" onClick={() => setActiveLegalModal("refund")} className="underline hover:text-white transition cursor-pointer">Refunds</button>
            <span>•</span>
            <button type="button" onClick={() => setActiveLegalModal("cookie")} className="underline hover:text-white transition cursor-pointer">Cookies</button>
          </div>
          <p className="text-[10px] text-white/40 text-center mt-3">{APP_NAME} · {CREATOR_EMAIL}</p>
        </div>

        <LegalModals activeModal={activeLegalModal} onClose={() => setActiveLegalModal(null)} onConfirmDeletion={handleDataDeletion} />
        <CookieConsentBanner onOpenPolicy={() => setActiveLegalModal("cookie")} />
        <SoundscapePlayer />
      </div>
    );
  }

  const locked = isDemoMode ? false : !canUseApp(me);
  const refresh = async () => {
    if (isDemoMode) return;
    const u = await getUser(me.email, me.uid);
    if (u) setMe(u);
    setData({ ...coupleData(me.coupleCode) });
  };
  const refreshVoid = () => {
    void refresh();
  };
  const visibleTabs = TABS.filter((t) => {
    if (t.k === "admin" && !isVipOrCreator(me.email)) return false;
    if (spaceMode === "all") return true;
    return t.group === spaceMode;
  });
  const isMoreTabActive = !CORE_TABS.some((c) => c.k === tab);

  return (
    <div className="min-h-screen overflow-x-hidden">
      <LuxDialogs />
      {showEntrance && <Entrance3D onEnter={handleEnterEntrance} partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined} />}
      <BackgroundSelector currentTheme={currentTheme} onSelectTheme={handleSelectTheme} isOpen={isThemeSelectorOpen} onClose={() => setIsThemeSelectorOpen(false)} />
      <HlubiaScene mood={MOOD_THEMES[aiMood.mood].primary} themeId={currentTheme} variant={tab === "places" ? "balcony" : "room"} />

      <div className="relative">
        <header className="sticky top-0 z-20 px-3 py-2.5 shrink-0">
          <div className="max-w-5xl mx-auto pillnav hd-chrome px-4 flex items-center justify-between gap-3 whitespace-nowrap overflow-hidden">
            <button type="button" onClick={() => setTab("chat")} className="flex items-center gap-2 tracking-wide text-lg text-[#F3D7A1] hover:opacity-90 transition cursor-pointer shrink-0" title="Home">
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
                <div className="px-2.5 py-1 rounded-full bg-[#3A2148]/70 border border-white/[0.08] text-[#F3D7A1] text-xs font-medium flex items-center gap-1 hd-tnum">
                  <Flame className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
                  <span>{data.streak.count}d</span>
                </div>
              )}
              <button type="button" onClick={() => setIsMemoryDropOpen(true)} className="text-[11px] px-2.5 py-1 rounded-full bg-[#E7A0B6] text-[#0A0714] font-semibold flex items-center gap-1 hover:brightness-105 transition cursor-pointer">
                <ImageIcon className="w-3 h-3" strokeWidth={1.8} />
                <span className="hidden sm:inline">Memory Drop</span>
              </button>
              <button type="button" onClick={() => setIsThemeSelectorOpen(true)} className="hidden sm:flex text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#3A2148]/70 border border-white/[0.08] text-[#F6EFE6]/75 items-center gap-1 transition cursor-pointer" title="Scene Theme">
                <Palette className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.5} />
              </button>
              <button type="button" onClick={() => setShowEntrance(true)} className="hidden sm:flex text-[11px] px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#3A2148]/70 border border-white/[0.08] text-[#F6EFE6]/75 items-center gap-1 transition cursor-pointer" title="Room Splash">
                <Sparkles className="w-3 h-3 text-[#F3D7A1]" strokeWidth={1.5} />
                <span>Room</span>
              </button>
              <button type="button" onClick={() => void doLogout()} className="text-[11px] px-3 py-1 rounded-full bg-white/[0.05] hover:bg-[#C4786A]/25 border border-white/[0.08] text-[#F6EFE6]/75 transition cursor-pointer">
                {isDemoMode ? "Exit Preview" : "Leave"}
              </button>
            </div>
          </div>
        </header>

        <div className="max-w-5xl mx-auto p-3 pb-24 sm:pb-12">
          {isDemoMode && (
            <div className="mb-3 px-4 py-2.5 rounded-xl bg-[#3A2148]/70 border border-[#E7A0B6]/35 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="text-[#F6EFE6]/85">Preview room · Aarav &amp; Maya (nothing saved online)</span>
              <button type="button" onClick={() => { setIsDemoMode(false); setMe(null); setMode("register"); setShowEntrance(false); }} className="px-3 py-1 rounded-lg bg-[#E7A0B6] text-[#0A0714] font-semibold cursor-pointer">
                Create my real space
              </button>
            </div>
          )}

          {tab === "chat" && (
            <div className="mb-4 text-center py-3">
              <h2 className="heading-display text-3xl sm:text-4xl text-[#F3D7A1]">
                {getTimeGreeting()}, {me.name.split(" ")[0]}
              </h2>
              <p className="text-xs sm:text-sm text-[#F6EFE6]/60 mt-1 mx-auto">
                {me.partnerEmail ? `Your world, shared with ${me.partnerEmail.split("@")[0]}` : "Invite your person to save this seat."}
              </p>
              {!isDemoMode && !me.partnerEmail && (
                <button type="button" onClick={() => void handleShareInvite(me)} className="mt-3 px-4 py-1.5 rounded-full bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold hover:brightness-105 transition cursor-pointer">
                  Invite your person
                </button>
              )}
            </div>
          )}

          <VibeStatus
            myEmail={me.email}
            partnerEmail={me.partnerEmail || undefined}
            partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined}
            vibeStatus={data.vibeStatus}
            onSetVibe={handleSetVibe}
            onSendLovePulse={handleSendLovePing}
          />

          <div className="hidden sm:flex items-center justify-between gap-2 mb-2.5 overflow-x-auto no-scrollbar">
            <div className="inline-flex p-1 rounded-full bg-[#171233]/80 border border-white/[0.08] shrink-0">
              {([{ id: "core", label: "Core" }, { id: "spark", label: "Spark" }, { id: "life", label: "Life" }, { id: "all", label: "All" }] as const).map((g) => (
                <button key={g.id} type="button" onClick={() => setSpaceMode(g.id)} className={`px-3.5 py-1 rounded-full text-xs font-medium transition cursor-pointer whitespace-nowrap ${spaceMode === g.id ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"}`}>
                  {g.label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
              {visibleTabs.map((t) => (
                <button key={t.k} type="button" onClick={() => setTab(t.k)} className={`tabpill inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-3 py-1.5 transition cursor-pointer shrink-0 ${tab === t.k ? "tabpill-active" : ""}`}>
                  <t.icon className="w-3.5 h-3.5" strokeWidth={1.5} />
                  {t.label}
                </button>
              ))}
              <button type="button" onClick={() => setIsMoreOpen(true)} className={`tabpill inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium px-3 py-1.5 transition cursor-pointer shrink-0 ${isMoreTabActive && spaceMode === "core" ? "tabpill-active" : ""}`} title="Open Launcher">
                <LayoutGrid className="w-3.5 h-3.5" strokeWidth={1.5} />
                More
              </button>
            </div>
          </div>

          {locked ? (
            <Paywall me={me} onRefresh={refreshVoid} />
          ) : (
            <div ref={stageRef} key={tab} className="glass tilt rounded-[22px] p-4 min-h-[60vh] anim-rise">
              {tab === "chat" && <ChatTab me={me} setMe={setMe} data={data} persist={persist} onSendPulse={() => void handleSendLovePing("heart")} />}
              {tab === "hluu_dairy" && <HluuDairyApp onBack={() => setTab("chat")} onToast={toast} />}
              {tab === "hluloader" && <HluLoader onBack={() => setTab("chat")} onToast={(msg) => toast(msg)} />}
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
                  <WealthGoalTracker goals={data.savingsGoals || []} onSaveGoal={handleSaveSavingsGoal} onDeleteGoal={handleDeleteSavingsGoal} />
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
              {tab === "todo" && <TodosTab me={me} data={data} persist={persist} />}
              {tab === "diary" && <DiaryTab me={me} data={data} persist={persist} />}
              {tab === "mood" && <MoodTab me={me} setMe={setMe} data={data} persist={persist} aiMood={aiMood} />}
              {tab === "links" && <LinksTab me={me} data={data} persist={persist} />}
              {tab === "calendar" && (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-white/[0.08]">
                    <div className="inline-flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#0A0714]/55 border border-white/[0.08]">
                      {(["hlubia13", "interactive", "lunar13"] as const).map((m) => (
                        <button key={m} type="button" onClick={() => setCalendarSubMode(m)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition cursor-pointer ${calendarSubMode === m ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"}`}>
                          {m === "hlubia13" ? "13-Month (Simple)" : m === "interactive" ? "Normal (Google Calendar)" : "BS & Trackers"}
                        </button>
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-2 text-[11px]">
                      <a
                        href="https://calendar.google.com/calendar/r"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-full bg-white/[0.05] hover:bg-[#3A2148] border border-white/[0.08] text-[#F3D7A1] transition"
                      >
                        Open Google Calendar ↗
                      </a>
                      <a
                        href="https://calendar.google.com/calendar/r/eventedit"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-full bg-[#E7A0B6]/15 hover:bg-[#E7A0B6]/25 border border-[#E7A0B6]/35 text-[#E7A0B6] transition"
                      >
                        + Add to Google Cal
                      </a>
                    </div>
                  </div>
                  {calendarSubMode === "hlubia13" ? (
                    <HlubiaCalendar events={data.events || []} userEmail={me.email} initialRegion={me.region} onSaveEvent={handleSaveEvent} onDeleteEvent={handleDeleteEvent} onOpenProGrid={() => setCalendarSubMode("interactive")} />
                  ) : calendarSubMode === "interactive" ? (
                    <ModernCalendar me={me} events={data.events || []} calendarTasks={data.calendarTasks || []} onSaveEvent={handleSaveEvent} onDeleteEvent={handleDeleteEvent} onSaveTask={handleSaveTask} onDeleteTask={handleDeleteTask} onBatchUpdateTasks={handleBatchUpdateTasks} />
                  ) : (
                    <CalendarLegacyTab me={me} setMe={setMe} data={data} persist={persist} />
                  )}
                </div>
              )}
              {tab === "places" && <PlacesMap places={data.places || []} userEmail={me.email} onSavePlace={handleSavePlace} onDeletePlace={handleDeletePlace} onToggleVisited={handleToggleVisited} />}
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
              {tab === "vault" && <AdultVault userAge={me.age} userEmail={me.email} partnerEmail={me.partnerEmail || undefined} partnerName={me.partnerEmail ? me.partnerEmail.split("@")[0] : undefined} vaultState={data.adultVault} onUpdateVault={handleUpdateVault} />}
              {tab === "medical" && <MedicalSection me={me} partnerEmail={me.partnerEmail} medications={data.medications || []} medicalRecords={data.medicalRecords || []} profiles={data.healthProfiles || {}} onSaveMedication={handleSaveMedication} onDeleteMedication={handleDeleteMedication} onSaveRecord={handleSaveRecord} onDeleteRecord={handleDeleteRecord} onSaveProfile={handleSaveProfile} />}
              {tab === "ai" && <InsightsTab data={data} me={me} />}
              {tab === "numero" && <NumerologyTab me={me} />}
              {tab === "social" && <SocialImportTab me={me} data={data} persist={persist} />}
              {tab === "couple" && <CoupleLinkTab me={me} setMe={setMe} data={data} onRefresh={refreshVoid} />}
              {tab === "pay" && <PayProfile me={me} setMe={setMe} onRefresh={refreshVoid} onOpenDeletion={() => setActiveLegalModal("deletion")} />}
              {tab === "admin" && <AdminPanel me={me} onRefresh={refreshVoid} />}
            </div>
          )}

          <footer className="mt-12 pt-8 border-t border-white/8 text-center text-xs text-white/55 space-y-4">
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-[11px]">
              <button type="button" onClick={() => setActiveLegalModal("privacy")} className="hover:text-white underline transition cursor-pointer">Privacy &amp; COPPA</button>
              <span className="text-white/25">•</span>
              <button type="button" onClick={() => setActiveLegalModal("terms")} className="hover:text-white underline transition cursor-pointer">Terms of Service</button>
              <span className="text-white/25">•</span>
              <button type="button" onClick={() => setActiveLegalModal("refund")} className="hover:text-white underline transition cursor-pointer">Refund Policy</button>
              <span className="text-white/25">•</span>
              <button type="button" onClick={() => setActiveLegalModal("cookie")} className="hover:text-white underline transition cursor-pointer">Cookie Policy</button>
              <span className="text-white/25">•</span>
              <button type="button" onClick={() => setActiveLegalModal("deletion")} className="text-[#E7A0B6] hover:text-white underline transition cursor-pointer">Request Data Deletion</button>
            </div>
            <div className="text-[10px] text-white/35 pb-2">
              {new Date().getFullYear()} {APP_NAME} — Your world, shared with your person. Zero keystroke recording · Self-hosted privacy.
            </div>
          </footer>
        </div>

        <div className="sm:hidden fixed bottom-0 inset-x-0 z-30 bg-[#0A0714]/95 backdrop-blur-xl border-t border-white/[0.08] px-2 py-1 flex items-center justify-around text-[10px]">
          {CORE_TABS.map(({ k, label, icon: Icon }) => (
            <button key={k} type="button" onClick={() => setTab(k)} className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] rounded-xl transition cursor-pointer ${tab === k ? "text-[#E7A0B6] font-semibold" : "text-[#F6EFE6]/50"}`}>
              <Icon className="w-[18px] h-[18px]" strokeWidth={1.5} />
              <span>{label}</span>
            </button>
          ))}
          <button type="button" onClick={() => setIsMoreOpen(true)} className={`flex flex-col items-center justify-center min-w-[44px] min-h-[44px] rounded-xl transition cursor-pointer ${isMoreTabActive ? "text-[#E7A0B6] font-semibold" : "text-[#F6EFE6]/60"}`}>
            <LayoutGrid className="w-[18px] h-[18px]" strokeWidth={1.5} />
            <span>More</span>
          </button>
        </div>

        <LauncherSheet
          isOpen={isMoreOpen}
          onClose={() => setIsMoreOpen(false)}
          sections={LAUNCHER_SECTIONS}
          tabs={TABS}
          activeTab={tab}
          isAdminAllowed={isVipOrCreator(me.email)}
          onSelect={(t) => setTab(t)}
        />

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
          diaryCount={(data.diary || []).length}
          myVibe={data.vibeStatus?.[me.email.toLowerCase()]}
          partnerVibe={me.partnerEmail ? data.vibeStatus?.[me.partnerEmail.toLowerCase()] : undefined}
          onCopyInviteLink={() => toast("Invite link copied")}
        />

        <LegalModals activeModal={activeLegalModal} onClose={() => setActiveLegalModal(null)} onConfirmDeletion={handleDataDeletion} />
        <CookieConsentBanner onOpenPolicy={() => setActiveLegalModal("cookie")} />
        <SoundscapePlayer />
      </div>
    </div>
  );
}
