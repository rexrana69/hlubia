import type { CoupleData, User } from "./store";

export const DEMO_USER_EMAIL = "aarav.demo@hlubia.app";
export const DEMO_PARTNER_EMAIL = "maya.demo@hlubia.app";

export const DEMO_USER: User = {
  email: DEMO_USER_EMAIL,
  name: "Aarav",
  pass: "demo",
  birthday: "2003-06-14",
  realBirthday: "2003-06-14",
  age: 23,
  coupleCode: "HLUBIA-DEMO",
  partnerEmail: DEMO_PARTNER_EMAIL,
  paid: true,
  linkCount: 1,
  payType: "free",
  createdAt: Date.now() - 1000 * 60 * 60 * 24 * 14,
  region: "Nepal",
  language: "Nepali-English",
  manualMood: "loving",
  gender: "male",
  relationshipType: "partner",
  trackers: {},
};

export function createDemoCoupleData(): CoupleData {
  const now = Date.now();
  const today = new Date().toISOString().split("T")[0];
  return {
    msgs: [
      { id: "dm1", from: DEMO_PARTNER_EMAIL, text: "Rain on the glass tonight. Tea is ready whenever you are.", ts: now - 1000 * 60 * 35 },
      { id: "dm2", from: DEMO_USER_EMAIL, text: "On my way — saving Pokhara on our Travel map for Sol 6.", ts: now - 1000 * 60 * 18 },
    ],
    todos: [
      { id: "dt1", text: "Pick up cardamom & oat milk", done: false, by: DEMO_USER_EMAIL, ts: now - 80000 },
      { id: "dt2", text: "Answer today's Spark question", done: true, by: DEMO_PARTNER_EMAIL, ts: now - 160000 },
    ],
    diary: [
      {
        id: "dd1",
        title: "Quiet lamp, two cups",
        text: "No noise, no notifications, just mapping out the next 12 months together.",
        by: DEMO_PARTNER_EMAIL,
        ts: now - 86400000,
      },
    ],
    links: [],
    moods: { aarav_demo_hlubia_app: "loving", maya_demo_hlubia_app: "calm" },
    events: [
      {
        id: "de1",
        title: "Valentine's Evening · Sol 6",
        date: today,
        time: "19:30",
        durationMin: 90,
        cat: "date",
        recur: "none",
        notes: "H-Sol-6 · Sol 6",
        by: DEMO_USER_EMAIL,
      },
    ],
    places: [
      {
        id: "dp1",
        title: "Fewa Lake Dusk Balcony",
        locationName: "Pokhara, Nepal",
        lat: 28.2096,
        lng: 83.9595,
        category: "romantic",
        status: "visited",
        rating: 5,
        notes: "Quiet evening water reflection",
        addedBy: DEMO_USER_EMAIL,
        ts: now - 86400000 * 3,
      },
    ],
    milestones: [
      { id: "dms1", title: "First Night in Hlubia", date: "2026-12-07", category: "custom" },
    ],
    expenses: [
      { id: "dx1", title: "Evening Coffee & Pastries", amount: 950, currency: "Rs.", paidBy: DEMO_USER_EMAIL, split: "equal", category: "dining", date: today, ts: now - 7200000 },
    ],
    savingsGoals: [
      { id: "sg1", title: "Pokhara Weekend Fund", target: 25000, saved: 9500, currency: "NPR", ts: now - 50000 },
      { id: "sg2", title: "Emergency Cushion", target: 100000, saved: 34000, currency: "NPR", ts: now - 40000 },
    ],
    memories: [
      {
        id: "dmem1",
        caption: "Two cups beside the rainy window",
        imageUrl: "/hlubia-room.png",
        aestheticFilter: "vintage35mm",
        vibeTag: "nightroom",
        date: today,
        addedBy: DEMO_PARTNER_EMAIL,
        likes: [DEMO_USER_EMAIL],
        ts: now - 100000,
      },
    ],
    streak: { count: 14, lastActiveDate: today, longestStreak: 14 },
    vibeStatus: {
      [DEMO_USER_EMAIL]: { emoji: "coffee", text: "Deep Focus · Warm tea", ts: now - 120000 },
      [DEMO_PARTNER_EMAIL]: { emoji: "rain", text: "Listening to rain on glass", ts: now - 60000 },
    },
    updatedAt: now,
  };
}
