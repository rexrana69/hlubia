"use client";

import React, { useState, useMemo } from "react";
import type { CoupleShoppingItem } from "../lib/store";
import LuxurySelect from "./LuxurySelect";
import { luxConfirm, toast } from "./LuxDialogs";
import { Cookie, CupSoda, Leaf, Milk, Package, SprayCan, Wheat } from "lucide-react";

interface SmartGroceriesProps {
  items: CoupleShoppingItem[];
  userEmail: string;
  partnerName: string;
  onSaveItem: (item: CoupleShoppingItem) => void;
  onDeleteItem: (id: string) => void;
  onToggleItem: (id: string) => void;
  onClearCompleted: () => void;
}

const AISLES = [
  { id: "produce", label: "Produce & Veggies", icon: Leaf, color: "text-emerald-400" },
  { id: "dairy", label: "Dairy & Cold", icon: Milk, color: "text-amber-400" },
  { id: "pantry", label: "Pantry & Grains", icon: Wheat, color: "text-orange-400" },
  { id: "snacks", label: "Snacks & Sweets", icon: Cookie, color: "text-pink-400" },
  { id: "beverages", label: "Beverages & Drinks", icon: CupSoda, color: "text-cyan-400" },
  { id: "household", label: "Household & Clean", icon: SprayCan, color: "text-blue-400" },
  { id: "other", label: "General & Other", icon: Package, color: "text-purple-400" },
] as const;

const DINNER_RECIPES = [
  {
    name: "Creamy Garlic Parmesan Pasta",
    vibe: "Cozy & 20-min simple",
    ingredients: ["Fettuccine pasta", "Heavy cream", "Fresh garlic", "Parmesan cheese", "Baby spinach"],
  },
  {
    name: "Street-Style Chicken / Veggie Tacos",
    vibe: "Fun date night",
    ingredients: ["Corn tortillas", "Avocados (guac)", "Limes", "Cilantro", "Chicken or Paneer"],
  },
  {
    name: "Steamy Momos with Spicy Tomato Chutney",
    vibe: "Soul food heaven",
    ingredients: ["Momo wrappers", "Minced filling", "Tomatoes", "Sichuan pepper (timur)", "Fresh garlic"],
  },
  {
    name: "Teriyaki Glazed Salmon & Jasmine Rice",
    vibe: "Clean, healthy & delicious",
    ingredients: ["Salmon fillets", "Jasmine rice", "Broccoli", "Teriyaki sauce", "Sesame seeds"],
  },
  {
    name: "Crispy Thin-Crust Homemade Pizza",
    vibe: "Netflix & chill night",
    ingredients: ["Pizza dough", "Fresh mozzarella", "Basil", "Pizza sauce", "Cherry tomatoes"],
  },
  {
    name: "Thai Coconut Red Curry with Veggies",
    vibe: "Warm & fragrant",
    ingredients: ["Coconut milk can", "Red curry paste", "Bell peppers", "Tofu or Chicken", "Bamboo shoots"],
  },
];

export default function SmartGroceries({
  items = [],
  userEmail,
  partnerName,
  onSaveItem,
  onDeleteItem,
  onToggleItem,
  onClearCompleted,
}: SmartGroceriesProps) {
  const [inputText, setInputText] = useState("");
  const [quantity, setQuantity] = useState("");
  const [category, setCategory] = useState<CoupleShoppingItem["category"]>("produce");
  const [isUrgent, setIsUrgent] = useState(false);
  const [selectedAisle, setSelectedAisle] = useState<string>("all");
  const [showDinnerDecider, setShowDinnerDecider] = useState(false);
  const [dinnerIndex, setDinnerIndex] = useState(0);

  const pendingItems = useMemo(() => items.filter((i) => !i.done), [items]);
  const completedItems = useMemo(() => items.filter((i) => i.done), [items]);

  const filteredPending = useMemo(() => {
    if (selectedAisle === "all") return pendingItems;
    return pendingItems.filter((i) => i.category === selectedAisle);
  }, [pendingItems, selectedAisle]);

  const handleAddItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim()) return;

    const newItem: CoupleShoppingItem = {
      id: "shop_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      text: inputText.trim(),
      quantity: quantity.trim() || undefined,
      category,
      done: false,
      addedBy: userEmail,
      urgent: isUrgent,
      ts: Date.now(),
    };

    onSaveItem(newItem);
    setInputText("");
    setQuantity("");
    setIsUrgent(false);
  };

  const spinDinnerDecider = () => {
    const nextIdx = (dinnerIndex + 1 + Math.floor(Math.random() * (DINNER_RECIPES.length - 1))) % DINNER_RECIPES.length;
    setDinnerIndex(nextIdx);
  };

  const addDinnerIngredients = (recipe: typeof DINNER_RECIPES[0]) => {
    recipe.ingredients.forEach((ing) => {
      const item: CoupleShoppingItem = {
        id: "shop_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
        text: ing,
        category: "pantry",
        done: false,
        addedBy: userEmail,
        urgent: false,
        ts: Date.now(),
      };
      onSaveItem(item);
    });
    toast(`Added ${recipe.ingredients.length} ingredients for "${recipe.name}" to your shopping list.`);
  };

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Header & Dinner Decider Toggle */}
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-white flex items-center gap-2">
            <span></span> Smart Groceries &amp; Household Pantry
          </h2>
          <p className="text-xs text-white/70 mt-0.5">
            Aisle-by-aisle couple grocery list with real-time sync so you never double-buy or forget dinner ingredients.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowDinnerDecider(!showDinnerDecider)}
            className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-amber-500/30 to-orange-500/30 border border-amber-400/50 text-amber-200 hover:bg-amber-500/40 text-xs font-bold transition flex items-center gap-1.5 shadow"
          >
            <span></span> {showDinnerDecider ? "Hide Dinner Ideas" : "What to Cook Tonight?"}
          </button>
          {completedItems.length > 0 && (
            <button
              onClick={async () => {
                if (await luxConfirm(`Remove ${completedItems.length} purchased items?`)) {
                  onClearCompleted();
                  toast("Cleared purchased items");
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-rose-500/20 text-white/70 hover:text-rose-200 border border-white/20 text-xs font-semibold transition"
            >
              Clear Checked ({completedItems.length})
            </button>
          )}
        </div>
      </div>

      {/* Dinner Decider Drawer if open */}
      {showDinnerDecider && (
        <div className="rounded-2xl bg-gradient-to-br from-amber-950/40 via-orange-950/20 to-black/60 border border-amber-500/30 p-5 backdrop-blur-xl animate-fadeIn">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 pb-3 border-b border-amber-500/20">
            <div>
              <span className="text-[10px] uppercase tracking-wider font-bold text-amber-300 px-2 py-0.5 rounded-full bg-amber-500/20 border border-amber-400/30">
                Adult Dilemma Solved
              </span>
              <h3 className="text-base font-bold text-white mt-1.5 flex items-center gap-2">
                <span></span> {DINNER_RECIPES[dinnerIndex].name}
              </h3>
              <p className="text-xs text-amber-200/70">{DINNER_RECIPES[dinnerIndex].vibe}</p>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={spinDinnerDecider}
                className="px-3 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition flex items-center gap-1"
              >
                <span></span> Roll Next Idea
              </button>
              <button
                onClick={() => addDinnerIngredients(DINNER_RECIPES[dinnerIndex])}
                className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white text-xs font-bold shadow flex items-center gap-1"
              >
                <span></span> Add All to List
              </button>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <span className="text-xs text-white/60">Needed:</span>
            {DINNER_RECIPES[dinnerIndex].ingredients.map((ing) => (
              <span
                key={ing}
                className="text-xs px-2.5 py-1 rounded-lg bg-black/40 border border-amber-400/20 text-amber-100"
              >
                {ing}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Quick Add Form */}
      <form onSubmit={handleAddItem} className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-4 shadow-xl flex flex-col md:flex-row items-center gap-3">
        <div className="flex-1 w-full">
          <input
            type="text"
            required
            placeholder="Add item (e.g. Oat milk, Avocados, Laundry detergent, Dark chocolate)..."
            value={inputText}
            onChange={(e) => setInputText(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/40 focus:outline-none focus:ring-2 focus:ring-pink-400"
          />
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <input
            type="text"
            placeholder="Qty (e.g. 2, 500g)"
            value={quantity}
            onChange={(e) => setQuantity(e.target.value)}
            className="w-24 px-3 py-2.5 rounded-xl bg-white/10 border border-white/20 text-white text-xs placeholder-white/40"
          />

          <LuxurySelect
            value={category}
            onChange={(v) => setCategory(v as CoupleShoppingItem["category"])}
            options={AISLES.map((a) => ({
              value: a.id as CoupleShoppingItem["category"],
              label: a.label,
              icon: <a.icon className="w-3.5 h-3.5" />,
            }))}
            className="min-w-[170px]"
          />

          <button
            type="button"
            onClick={() => setIsUrgent(!isUrgent)}
            className={`px-3 py-2.5 rounded-xl text-xs font-bold transition flex items-center gap-1 ${
              isUrgent
                ? "bg-rose-500 text-white shadow-lg shadow-rose-500/30"
                : "bg-white/10 text-white/60 hover:text-white"
            }`}
            title="Mark as Urgent"
          >
            <span></span>
          </button>

          <button
            type="submit"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-bold text-xs shadow-lg shadow-pink-500/25 whitespace-nowrap"
          >
            + Add
          </button>
        </div>
      </form>

      {/* Aisle Filter Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
        <button
          onClick={() => setSelectedAisle("all")}
          className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
            selectedAisle === "all" ? "bg-white text-gray-900 shadow" : "bg-white/10 text-white/70 hover:text-white"
          }`}
        >
          All Aisles ({pendingItems.length})
        </button>
        {AISLES.map((a) => {
          const count = pendingItems.filter((i) => i.category === a.id).length;
          return (
            <button
              key={a.id}
              onClick={() => setSelectedAisle(a.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition flex items-center gap-1.5 ${
                selectedAisle === a.id ? "bg-white text-gray-900 shadow" : "bg-white/10 text-white/70 hover:text-white"
              }`}
            >
              <a.icon className="w-4 h-4" />
              <span>{a.label}</span>
              {count > 0 && (
                <span className={`text-[10px] px-1.5 py-0.2 rounded-full ${selectedAisle === a.id ? "bg-pink-100 text-pink-600" : "bg-white/20 text-white"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Pending Items List */}
      <div className="space-y-2">
        <div className="flex items-center justify-between text-xs text-white/70 px-1">
          <span>Items to buy ({filteredPending.length})</span>
          <span>Tap circle to mark bought</span>
        </div>

        {filteredPending.length === 0 ? (
          <div className="rounded-2xl bg-white/5 border border-white/15 p-8 text-center text-white/60">
            <span className="text-3xl"></span>
            <p className="text-sm font-semibold text-white mt-2">Shopping basket is empty</p>
            <p className="text-xs text-white/50 mt-1">
              Pantry is fully stocked! Add items anytime you or {partnerName || "your partner"} notice anything running low.
            </p>
          </div>
        ) : (
          filteredPending.map((item) => {
            const aisle = AISLES.find((a) => a.id === item.category) || AISLES[6];
            return (
              <div
                key={item.id}
                className="rounded-xl bg-white/10 backdrop-blur-md border border-white/15 p-3 flex items-center justify-between gap-3 hover:bg-white/15 transition group"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <button
                    onClick={() => onToggleItem(item.id)}
                    className="w-6 h-6 rounded-lg border-2 border-white/30 hover:border-pink-400 flex items-center justify-center transition flex-shrink-0"
                  >
                    <span className="opacity-0 group-hover:opacity-40 text-xs">✓</span>
                  </button>

                  <div className="flex items-center gap-2 min-w-0">
                    <aisle.icon className="w-4 h-4" />
                    <span className="text-sm font-semibold text-white truncate">{item.text}</span>
                    {item.quantity && (
                      <span className="text-[11px] px-2 py-0.5 rounded-full bg-white/10 border border-white/20 text-pink-200">
                        {item.quantity}
                      </span>
                    )}
                    {item.urgent && (
                      <span className="text-[10px] px-2 py-0.5 rounded-full bg-rose-500/20 border border-rose-400/40 text-rose-300 font-bold flex items-center gap-1 animate-pulse">
                         Urgent
                      </span>
                    )}
                  </div>
                </div>

                <div className="flex items-center gap-2 flex-shrink-0">
                  <span className="text-[10px] text-white/40 hidden sm:inline">
                    added by {item.addedBy.toLowerCase() === userEmail.toLowerCase() ? "you" : partnerName || "partner"}
                  </span>
                  <button
                    onClick={() => onDeleteItem(item.id)}
                    className="opacity-0 group-hover:opacity-100 p-1 rounded hover:bg-rose-500/20 text-white/40 hover:text-rose-300 transition"
                  >
                    ✕
                  </button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Completed Items Section */}
      {completedItems.length > 0 && (
        <div className="mt-4 pt-4 border-t border-white/10 space-y-2">
          <div className="flex items-center justify-between text-xs text-white/50 px-1">
            <span>Already Bought ({completedItems.length})</span>
          </div>

          {completedItems.map((item) => (
            <div
              key={item.id}
              className="rounded-xl bg-white/5 border border-white/5 p-2.5 flex items-center justify-between gap-3 opacity-60 hover:opacity-100 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => onToggleItem(item.id)}
                  className="w-5 h-5 rounded-lg bg-emerald-500/80 text-white flex items-center justify-center text-xs flex-shrink-0"
                >
                  ✓
                </button>
                <span className="text-xs text-white/80 line-through truncate">{item.text}</span>
                {item.quantity && (
                  <span className="text-[10px] text-white/40 italic">({item.quantity})</span>
                )}
              </div>
              <button
                onClick={() => onDeleteItem(item.id)}
                className="opacity-0 group-hover:opacity-100 text-xs text-white/30 hover:text-rose-300"
              >
                ✕
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}