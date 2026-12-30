"use client";

import React, { useState, useMemo } from "react";
import type { CoupleExpense } from "../lib/store";
import LuxurySelect from "./LuxurySelect";
import { luxConfirm, toast } from "./LuxDialogs";
import { BarChart3, CreditCard, Handshake, House, Leaf, Lightbulb, Package, Plane, Plus, Receipt, Search, ShoppingBag, Ticket, Users, Utensils } from "lucide-react";

interface CoupleFinancesProps {
  expenses: CoupleExpense[];
  userEmail: string;
  partnerEmail: string;
  partnerName: string;
  onSaveExpense: (expense: CoupleExpense) => void;
  onDeleteExpense: (id: string) => void;
}

const CATEGORIES = [
  { id: "groceries", label: "Groceries", icon: Leaf, color: "from-emerald-500 to-teal-600" },
  { id: "dining", label: "Dining & Food", icon: Utensils, color: "from-amber-500 to-orange-600" },
  { id: "rent", label: "Rent & Mortgage", icon: House, color: "from-indigo-500 to-blue-600" },
  { id: "bills", label: "Bills & Utilities", icon: Lightbulb, color: "from-yellow-500 to-amber-600" },
  { id: "fun", label: "Dates & Entertainment", icon: Ticket, color: "from-pink-500 to-rose-600" },
  { id: "shopping", label: "Home & Shopping", icon: ShoppingBag, color: "from-purple-500 to-violet-600" },
  { id: "travel", label: "Travel & Fuel", icon: Plane, color: "from-cyan-500 to-blue-600" },
  { id: "other", label: "Other", icon: Package, color: "from-gray-500 to-slate-600" },
] as const;

export default function CoupleFinances({
  expenses = [],
  userEmail,
  partnerEmail,
  partnerName,
  onSaveExpense,
  onDeleteExpense,
}: CoupleFinancesProps) {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [filterCategory, setFilterCategory] = useState<string>("all");
  const [searchTerm, setSearchTerm] = useState("");

  // Form State
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [currency, setCurrency] = useState("Rs.");
  const [category, setCategory] = useState<CoupleExpense["category"]>("groceries");
  const [paidBy, setPaidBy] = useState<string>(userEmail);
  const [split, setSplit] = useState<CoupleExpense["split"]>("equal");
  const [date, setDate] = useState(new Date().toISOString().split("T")[0]);
  const [notes, setNotes] = useState("");

  // Calculations for Split and Balance
  const { totalSpent, myPaidTotal, partnerPaidTotal, balanceText, netBalance } = useMemo(() => {
    let total = 0;
    let myPaid = 0;
    let partnerPaid = 0;

    // netBalance: positive means partner owes user, negative means user owes partner
    let net = 0;

    expenses.forEach((e) => {
      const amt = Number(e.amount) || 0;
      total += amt;
      const isMe = e.paidBy.toLowerCase() === userEmail.toLowerCase();
      if (isMe) myPaid += amt;
      else partnerPaid += amt;

      if (e.split === "equal") {
        const half = amt / 2;
        if (isMe) net += half;
        else net -= half;
      } else if (e.split === "full_partner") {
        // user paid, partner owes full
        if (isMe) net += amt;
      } else if (e.split === "full_me") {
        // partner paid, user owes full
        if (!isMe) net -= amt;
      }
    });

    let balText = "You both are all settled up! ";
    if (net > 0.01) {
      balText = `${partnerName || "Partner"} owes you ${currency} ${net.toFixed(2)}`;
    } else if (net < -0.01) {
      balText = `You owe ${partnerName || "Partner"} ${currency} ${Math.abs(net).toFixed(2)}`;
    }

    return {
      totalSpent: total,
      myPaidTotal: myPaid,
      partnerPaidTotal: partnerPaid,
      balanceText: balText,
      netBalance: net,
    };
  }, [expenses, userEmail, partnerName, currency]);

  // Category breakdown calculation
  const categoryStats = useMemo(() => {
    const map: Record<string, number> = {};
    expenses.forEach((e) => {
      map[e.category] = (map[e.category] || 0) + (Number(e.amount) || 0);
    });
    return CATEGORIES.map((cat) => ({
      ...cat,
      total: map[cat.id] || 0,
      percent: totalSpent > 0 ? Math.round(((map[cat.id] || 0) / totalSpent) * 100) : 0,
    })).filter((c) => c.total > 0);
  }, [expenses, totalSpent]);

  // Filtered expenses
  const filteredExpenses = useMemo(() => {
    return expenses.filter((e) => {
      const matchCat = filterCategory === "all" || e.category === filterCategory;
      const matchSearch =
        !searchTerm.trim() ||
        e.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
        (e.notes && e.notes.toLowerCase().includes(searchTerm.toLowerCase()));
      return matchCat && matchSearch;
    });
  }, [expenses, filterCategory, searchTerm]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(amount);
    if (!title.trim() || isNaN(val) || val <= 0) return;

    const newExpense: CoupleExpense = {
      id: "exp_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title: title.trim(),
      amount: val,
      currency,
      paidBy,
      split,
      category,
      date,
      notes: notes.trim() || undefined,
      ts: Date.now(),
    };

    onSaveExpense(newExpense);
    setTitle("");
    setAmount("");
    setNotes("");
    setIsAddOpen(false);
  };

  const handleSettleUp = async () => {
    if (Math.abs(netBalance) < 0.01) return;
    const confirmMsg =
      netBalance > 0
        ? `Mark that ${partnerName || "Partner"} paid you back ${currency} ${netBalance.toFixed(2)}?`
        : `Mark that you paid ${partnerName || "Partner"} ${currency} ${Math.abs(netBalance).toFixed(2)}?`;

    if (!(await luxConfirm(confirmMsg))) return;

    // Create an offsetting settlement transaction
    const isMePaying = netBalance < 0;
    const settleAmt = Math.abs(netBalance);
    const settleExpense: CoupleExpense = {
      id: "exp_" + Date.now(),
      title: " Balance Settlement",
      amount: settleAmt,
      currency,
      paidBy: isMePaying ? userEmail : (partnerEmail || "partner"),
      split: isMePaying ? "full_partner" : "full_me",
      category: "other",
      date: new Date().toISOString().split("T")[0],
      notes: "Settled up couple balance to zero",
      ts: Date.now(),
    };
    onSaveExpense(settleExpense);
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Header & Quick Stats */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
            <CreditCard className="w-5 h-5 text-[#DFC49D]" strokeWidth={1.5} /> Shared Couple Finances &amp; Split
          </h2>
          <p className="text-xs text-white/70 mt-0.5">
            Effortless 50/50 expense tracking, rent, groceries, and instant settlement for couples living together.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {Math.abs(netBalance) >= 0.01 && (
            <button
              onClick={handleSettleUp}
              className="px-3.5 py-2 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 hover:bg-emerald-500/30 text-xs font-bold transition flex items-center gap-1.5 shadow"
            >
              <span></span> Settle Up
            </button>
          )}
          <button
            onClick={() => setIsAddOpen(true)}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-semibold text-xs shadow-lg shadow-pink-500/25 transition flex items-center gap-1.5"
          >
            <span>+</span> Log Expense
          </button>
        </div>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Total Spent */}
        <div className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-4.5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span>Total Shared Spend</span>
            <span className="p-1.5 rounded-lg bg-white/10"></span>
          </div>
          <div className="text-2xl font-black text-white mt-2">
            {currency} {totalSpent.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
          </div>
          <div className="text-[11px] text-white/50 mt-1">
            {expenses.length} total logged expenses
          </div>
        </div>

        {/* Balance Status */}
        <div
          className={`rounded-2xl backdrop-blur-xl border p-4.5 flex flex-col justify-between shadow-xl transition-all ${
            netBalance > 0.01
              ? "bg-emerald-500/15 border-emerald-400/30"
              : netBalance < -0.01
              ? "bg-rose-500/15 border-rose-400/30"
              : "bg-white/10 border-white/20"
          }`}
        >
          <div className="flex items-center justify-between text-xs text-white/70">
            <span>Current Balance</span>
            <span className="p-1.5 rounded-lg bg-white/10"></span>
          </div>
          <div className="text-lg md:text-xl font-black text-white mt-2 leading-tight">
            {balanceText}
          </div>
          <div className="text-[11px] text-white/60 mt-1">
            {netBalance === 0 ? "Perfect 50/50 harmony" : "Auto-calculated from split records"}
          </div>
        </div>

        {/* Contribution Split */}
        <div className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-4.5 flex flex-col justify-between shadow-xl">
          <div className="flex items-center justify-between text-xs text-white/70">
            <span>Who Paid What</span>
            <span className="p-1.5 rounded-lg bg-white/10"></span>
          </div>
          <div className="space-y-1.5 mt-2">
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/80">You:</span>
              <span className="font-bold text-pink-300">
                {currency} {myPaidTotal.toFixed(2)}
              </span>
            </div>
            <div className="flex items-center justify-between text-xs">
              <span className="text-white/80">{partnerName || "Partner"}:</span>
              <span className="font-bold text-purple-300">
                {currency} {partnerPaidTotal.toFixed(2)}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Category breakdown bar if spent > 0 */}
      {categoryStats.length > 0 && (
        <div className="rounded-2xl bg-white/5 border border-white/15 p-4.5">
          <span className="text-xs font-bold text-white/80 block mb-2">Spending by Category</span>
          <div className="w-full h-3 rounded-full bg-white/10 overflow-hidden flex">
            {categoryStats.map((c) => (
              <div
                key={c.id}
                title={`${c.label}: ${c.percent}%`}
                style={{ width: `${c.percent}%` }}
                className={`h-full bg-gradient-to-r ${c.color} transition-all duration-500`}
              />
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-3 mt-3">
            {categoryStats.map((c) => (
              <div key={c.id} className="flex items-center gap-1.5 text-xs text-white/80">
                <c.icon className="w-3.5 h-3.5" />
                <span>{c.label}:</span>
                <span className="font-bold text-white">{c.percent}%</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Search & Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <div className="relative flex-1">
          <input
            type="text"
            placeholder="Search expenses (e.g. groceries, electricity, dinner)..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full px-3.5 py-2 pl-9 rounded-xl bg-white/10 border border-white/20 text-white text-xs placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
          />
          <span className="absolute left-3 top-2.5 text-xs text-white/40"></span>
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          <button
            onClick={() => setFilterCategory("all")}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              filterCategory === "all" ? "bg-white text-gray-900" : "bg-white/10 text-white/70 hover:text-white"
            }`}
          >
            All
          </button>
          {CATEGORIES.map((c) => (
            <button
              key={c.id}
              onClick={() => setFilterCategory(c.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1 ${
                filterCategory === c.id ? "bg-white text-gray-900" : "bg-white/10 text-white/70 hover:text-white"
              }`}
            >
              <c.icon className="w-3.5 h-3.5" />
              <span>{c.label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Expenses List */}
      <div className="space-y-2.5">
        {filteredExpenses.length === 0 ? (
          <div className="rounded-2xl bg-white/5 border border-white/15 p-8 text-center text-white/60">
            <span className="text-3xl"></span>
            <p className="text-sm font-semibold text-white mt-2">No expenses found</p>
            <p className="text-xs text-white/50 mt-1">
              Log shared apartment expenses, groceries, and date nights to keep your finances stress-free!
            </p>
          </div>
        ) : (
          filteredExpenses.map((exp) => {
            const cat = CATEGORIES.find((c) => c.id === exp.category) || CATEGORIES[7];
            const isMe = exp.paidBy.toLowerCase() === userEmail.toLowerCase();
            return (
              <div
                key={exp.id}
                className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-3.5 flex items-center justify-between gap-3 hover:bg-white/15 transition group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${cat.color} flex items-center justify-center text-lg flex-shrink-0 shadow`}>
                    <cat.icon className="w-4 h-4 text-white" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <h4 className="text-sm font-bold text-white truncate">{exp.title}</h4>
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-white/80 font-medium">
                        {cat.label}
                      </span>
                    </div>
                    <div className="text-[11px] text-white/60 flex items-center gap-2 mt-0.5">
                      <span>{exp.date}</span>
                      <span>•</span>
                      <span>
                        Paid by <strong className="text-white/90">{isMe ? "You" : partnerName || "Partner"}</strong>
                      </span>
                      <span>•</span>
                      <span className="italic">
                        {exp.split === "equal" ? "Split 50/50" : exp.split === "full_partner" ? "Partner owes all" : "You owe all"}
                      </span>
                    </div>
                    {exp.notes && (
                      <p className="text-[11px] text-pink-200/80 italic mt-0.5 truncate">&ldquo;{exp.notes}&rdquo;</p>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-shrink-0">
                  <div className="text-right">
                    <div className="text-base font-black text-white">
                      {exp.currency || "Rs."} {Number(exp.amount).toFixed(2)}
                    </div>
                    <div className="text-[10px] text-white/50">
                      {exp.split === "equal" ? `(${exp.currency || "Rs."} ${(Number(exp.amount) / 2).toFixed(2)} each)` : "Full"}
                    </div>
                  </div>
                  <button
                    onClick={async () => {
                      if (await luxConfirm(`Delete "${exp.title}"?`)) {
                        onDeleteExpense(exp.id);
                        toast("Expense deleted");
                      }
                    }}
                    className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-rose-500/20 text-white/40 hover:text-rose-300 transition"
                    title="Delete expense"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add Expense Modal */}
      {isAddOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-md animate-fadeIn">
          <div className="rounded-3xl bg-slate-900 border border-white/20 p-6 w-full max-w-lg shadow-2xl animate-slideUp">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-base font-bold text-white flex items-center gap-2">
                <span></span> Log Shared Couple Expense
              </h3>
              <button onClick={() => setIsAddOpen(false)} className="text-white/60 hover:text-white">✕</button>
            </div>

            <form onSubmit={handleSubmit} className="flex flex-col gap-4 mt-4">
              <div>
                <label className="text-xs text-white/80 block mb-1">Expense Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Supermarket Grocery, Apartment Electricity, Anniversary Dinner"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 block mb-1">Amount</label>
                  <div className="flex items-center gap-2">
                    <LuxurySelect
                      value={currency}
                      onChange={setCurrency}
                      options={["Rs.", "$", "€", "£", "₹"].map((c) => ({ value: c, label: c }))}
                      className="w-24 shrink-0"
                    />
                    <input
                      type="number"
                      step="0.01"
                      required
                      placeholder="0.00"
                      value={amount}
                      onChange={(e) => setAmount(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/40"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-xs text-white/80 block mb-1">Category</label>
                  <LuxurySelect
                    value={category}
                    onChange={(v) => setCategory(v as typeof category)}
                    options={CATEGORIES.map((c) => ({
                      value: c.id as typeof category,
                      label: c.label,
                      icon: <c.icon className="w-3.5 h-3.5" />,
                    }))}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 block mb-1">Who Paid?</label>
                  <LuxurySelect
                    value={paidBy}
                    onChange={setPaidBy}
                    options={[
                      { value: userEmail, label: `You (${userEmail.split("@")[0]})` },
                      ...(partnerEmail
                        ? [{ value: partnerEmail, label: `${partnerName || "Partner"} (${partnerEmail.split("@")[0]})` }]
                        : []),
                    ]}
                    className="w-full"
                  />
                </div>

                <div>
                  <label className="text-xs text-white/80 block mb-1">How to Split?</label>
                  <LuxurySelect
                    value={split}
                    onChange={(v) => setSplit(v as typeof split)}
                    options={[
                      { value: "equal" as typeof split, label: "Split 50 / 50 (Equal)" },
                      { value: "full_partner" as typeof split, label: "Partner Owes 100%" },
                      { value: "full_me" as typeof split, label: "I Owe 100%" },
                    ]}
                    className="w-full"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 block mb-1">Date</label>
                  <input
                    type="date"
                    required
                    value={date}
                    onChange={(e) => setDate(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs"
                  />
                </div>
                <div>
                  <label className="text-xs text-white/80 block mb-1">Receipt Note (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Paid via card, receipts saved"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-xs placeholder-white/40"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10 mt-2">
                <button
                  type="button"
                  onClick={() => setIsAddOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-white text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-bold text-xs shadow-lg shadow-pink-500/25"
                >
                  Save Expense
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}