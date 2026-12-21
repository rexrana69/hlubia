"use client";

import React, { useEffect, useRef, useState, useMemo } from "react";
import type { CouplePlace } from "../lib/store";

interface PlacesMapProps {
  places: CouplePlace[];
  userEmail: string;
  onSavePlace: (place: CouplePlace) => void;
  onDeletePlace: (id: string) => void;
  onToggleVisited: (id: string) => void;
}

const CATEGORIES: { id: CouplePlace["category"]; label: string; icon: string; color: string }[] = [
  { id: "romantic", label: "Romantic Spot", icon: "", color: "#f43f5e" },
  { id: "travel", label: "Dream Vacation", icon: "", color: "#38bdf8" },
  { id: "nature", label: "Nature & Walk", icon: "", color: "#10b981" },
  { id: "food", label: "Food & Cafe", icon: "", color: "#fbbf24" },
  { id: "culture", label: "Art & Culture", icon: "", color: "#a855f7" },
  { id: "bucketlist", label: "Bucket List", icon: "", color: "#ec4899" },
  { id: "memory", label: "Cherished Memory", icon: "", color: "#e11d48" },
];

export default function PlacesMap({
  places,
  userEmail,
  onSavePlace,
  onDeletePlace,
  onToggleVisited,
}: PlacesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "wishlist" | "visited">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<any[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [activePlace, setActivePlace] = useState<CouplePlace | null>(null);
  const [viewMode, setViewMode] = useState<"split" | "map" | "list">("split");

  // Modal State for adding new place
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newLocationName, setNewLocationName] = useState("");
  const [newLat, setNewLat] = useState<number>(48.8566);
  const [newLng, setNewLng] = useState<number>(2.3522);
  const [newCategory, setNewCategory] = useState<CouplePlace["category"]>("romantic");
  const [newStatus, setNewStatus] = useState<"wishlist" | "visited">("wishlist");
  const [newRating, setNewRating] = useState<number>(5);
  const [newNotes, setNewNotes] = useState("");
  const [newTargetYear, setNewTargetYear] = useState("");
  const [newVisitedDate, setNewVisitedDate] = useState("");

  // Filtered places
  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      if (filterStatus === "wishlist" && p.status !== "wishlist") return false;
      if (filterStatus === "visited" && p.status !== "visited") return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      return true;
    });
  }, [places, filterStatus, selectedCategory]);

  // Leaflet initialization
  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      if (typeof window === "undefined" || !mapContainerRef.current) return;
      if (mapInstanceRef.current) return;

      const L = await import("leaflet");

      if (!isMounted || !mapContainerRef.current) return;

      // Default center: if there are places, center on the first one; else romantic Paris
      const centerLat = places.length > 0 ? places[0].lat : 48.8566;
      const centerLng = places.length > 0 ? places[0].lng : 2.3522;
      const initialZoom = places.length > 0 ? 5 : 4;

      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng],
        zoom: initialZoom,
        zoomControl: false,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      // Warm CartoDB Voyager / OpenStreetMap tiles
      L.tileLayer("https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png", {
        attribution: '&copy; <a href="https://carto.com/">CARTO</a> & OpenStreetMap',
        maxZoom: 19,
        subdomains: "abcd",
      }).addTo(map);

      // Map click handler to open quick-add modal at clicked coordinates
      map.on("click", (e: any) => {
        setNewLat(parseFloat(e.latlng.lat.toFixed(5)));
        setNewLng(parseFloat(e.latlng.lng.toFixed(5)));
        setNewLocationName(`Pin at ${e.latlng.lat.toFixed(3)}, ${e.latlng.lng.toFixed(3)}`);
        setIsAddModalOpen(true);
      });

      mapInstanceRef.current = map;
      renderMarkers(L, map);
    }

    initMap();

    return () => {
      isMounted = false;
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Update markers when filtered places change
  useEffect(() => {
    if (!mapInstanceRef.current) return;
    import("leaflet").then((L) => {
      renderMarkers(L, mapInstanceRef.current);
    });
  }, [filteredPlaces]);

  function renderMarkers(L: any, map: any) {
    if (!map) return;

    // Clear old markers
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];

    const bounds = L.latLngBounds([]);

    filteredPlaces.forEach((place) => {
      const cat = CATEGORIES.find((c) => c.id === place.category) || CATEGORIES[0];
      const isVisited = place.status === "visited";
      const iconHtml = `
        <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;transform:translate(-50%,-100%);transition:transform 0.2s ease;">
          <div style="background:${cat.color};width:40px;height:40px;border-radius:50%;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 16px rgba(0,0,0,0.45);border:2.5px solid ${isVisited ? '#fef08a' : '#ffffff'};font-size:20px;position:relative;">
            ${cat.icon}
            ${isVisited ? '<span style="position:absolute;top:-4px;right:-4px;background:#10b981;border-radius:50%;width:14px;height:14px;border:2px solid #fff;display:flex;align-items:center;justify-content:center;font-size:9px;">✓</span>' : ''}
          </div>
          <div style="width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:9px solid ${cat.color};margin-top:-1px;"></div>
        </div>
      `;

      const customIcon = L.divIcon({
        className: "soren-map-pin",
        html: iconHtml,
        iconSize: [40, 48],
        iconAnchor: [20, 48],
        popupAnchor: [0, -48],
      });

      const marker = L.marker([place.lat, place.lng], { icon: customIcon }).addTo(map);

      const popupContent = `
        <div style="font-family:inherit;color:#1e1e2f;min-width:180px;padding:4px;">
          <div style="font-weight:700;font-size:15px;margin-bottom:2px;display:flex;align-items:center;gap:6px;">
            <span>${cat.icon}</span> ${place.title}
          </div>
          <div style="font-size:12px;color:#6b7280;margin-bottom:6px;"> ${place.locationName}</div>
          <div style="font-size:12px;color:#374151;margin-bottom:6px;">${place.notes || 'No notes yet.'}</div>
          <div style="font-size:11px;font-weight:600;color:${isVisited ? '#059669' : '#d97706'};">
            ${isVisited ? ' Visited & Cherished' : ' On Our Wishlist'} ${place.targetYear ? '(' + place.targetYear + ')' : ''}
          </div>
        </div>
      `;

      marker.bindPopup(popupContent);
      marker.on("click", () => {
        setActivePlace(place);
      });

      markersRef.current.push(marker);
      bounds.extend([place.lat, place.lng]);
    });

    if (filteredPlaces.length > 0 && bounds.isValid()) {
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
    }
  }

  // Search geocoding using free OpenStreetMap Nominatim
  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setIsSearching(true);
    setSearchResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(
          searchQuery
        )}&limit=5&addressdetails=1`,
        { headers: { "Accept-Language": "en" } }
      );
      if (res.ok) {
        const data = await res.json();
        setSearchResults(data);
      }
    } catch (err) {
      console.warn("Geocoding failed", err);
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelectSearchResult(result: any) {
    const lat = parseFloat(result.lat);
    const lon = parseFloat(result.lon);
    setNewLat(lat);
    setNewLng(lon);
    setNewTitle(result.display_name.split(",")[0]);
    setNewLocationName(result.display_name);
    setSearchResults([]);
    setSearchQuery("");
    setIsAddModalOpen(true);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], 12, { duration: 1.5 });
    }
  }

  function handleFlyToPlace(place: CouplePlace) {
    setActivePlace(place);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([place.lat, place.lng], 13, { duration: 1.2 });
    }
  }

  function handleSaveNewPlace(e: React.FormEvent) {
    e.preventDefault();
    if (!newTitle.trim()) return;

    const place: CouplePlace = {
      id: "place_" + Date.now() + "_" + Math.random().toString(36).slice(2, 6),
      title: newTitle.trim(),
      locationName: newLocationName.trim() || newTitle.trim(),
      lat: newLat,
      lng: newLng,
      category: newCategory,
      status: newStatus,
      rating: newRating,
      notes: newNotes.trim() || undefined,
      targetYear: newTargetYear.trim() || undefined,
      visitedDate: newStatus === "visited" ? (newVisitedDate || new Date().toISOString().split("T")[0]) : undefined,
      addedBy: userEmail,
      ts: Date.now(),
    };

    onSavePlace(place);
    setIsAddModalOpen(false);
    // Reset form
    setNewTitle("");
    setNewLocationName("");
    setNewNotes("");
    setNewTargetYear("");
    setNewVisitedDate("");
  }

  const wishlistCount = places.filter((p) => p.status === "wishlist").length;
  const visitedCount = places.filter((p) => p.status === "visited").length;

  return (
    <div className="flex flex-col gap-5 w-full">
      {/* Top Banner / Stat Header */}
      <div className="rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 p-5 shadow-2xl flex flex-col md:flex-row items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-3xl"></span>
            <h2 className="text-xl md:text-2xl font-bold tracking-tight text-white">
              Our Journey Map & Bucket List
            </h2>
          </div>
          <p className="text-sm text-pink-200/80 mt-1">
            Pin the places you want to explore together, and celebrate the unforgettable memories you&apos;ve made.
          </p>
        </div>

        {/* Counter Pills & Action */}
        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3.5 py-1.5 rounded-full bg-pink-500/20 border border-pink-400/40 text-xs font-semibold text-pink-200 flex items-center gap-1.5">
            <span></span> {wishlistCount} Wishlist
          </div>
          <div className="px-3.5 py-1.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-xs font-semibold text-emerald-200 flex items-center gap-1.5">
            <span></span> {visitedCount} Visited
          </div>
          <button
            onClick={() => {
              setNewLat(places.length > 0 ? places[0].lat : 48.8566);
              setNewLng(places.length > 0 ? places[0].lng : 2.3522);
              setIsAddModalOpen(true);
            }}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-medium text-sm shadow-lg shadow-pink-500/25 transition-all transform active:scale-95 flex items-center gap-1.5"
          >
            <span>+</span> Add Place
          </button>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
        {/* Nominatim City / Place Search Bar */}
        <div className="relative flex-1">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                placeholder="Search any city or landmark (e.g. Kyoto, Paris, Venice)..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full px-4 py-2.5 pl-10 rounded-xl bg-white/10 border border-white/20 text-white text-sm placeholder-white/50 focus:outline-none focus:ring-2 focus:ring-pink-400"
              />
              <span className="absolute left-3.5 top-2.5 text-white/50 text-sm"></span>
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 border border-white/20 text-white text-sm font-medium transition disabled:opacity-50"
            >
              {isSearching ? "Searching..." : "Locate"}
            </button>
          </form>

          {/* Autocomplete Dropdown */}
          {searchResults.length > 0 && (
            <div className="absolute z-50 left-0 right-0 mt-2 bg-slate-900/95 backdrop-blur-xl border border-white/20 rounded-xl shadow-2xl overflow-hidden max-h-60 overflow-y-auto">
              {searchResults.map((res, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full text-left px-4 py-2.5 hover:bg-pink-600/30 text-xs md:text-sm text-white/90 border-b border-white/10 last:border-b-0 flex items-start gap-2"
                >
                  <span className="text-pink-400 mt-0.5"></span>
                  <div className="flex-1 truncate">
                    <span className="font-semibold text-white">{res.display_name.split(",")[0]}</span>
                    <span className="text-white/60 ml-1.5 text-xs truncate block">{res.display_name}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* View Mode & Filter Toggles */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1 md:pb-0">
          <div className="flex rounded-xl bg-white/10 p-0.5 border border-white/15 text-xs">
            <button
              onClick={() => setFilterStatus("all")}
              className={`px-3 py-1.5 rounded-lg transition ${
                filterStatus === "all" ? "bg-white/25 text-white font-semibold shadow" : "text-white/70"
              }`}
            >
              All
            </button>
            <button
              onClick={() => setFilterStatus("wishlist")}
              className={`px-3 py-1.5 rounded-lg transition ${
                filterStatus === "wishlist" ? "bg-pink-500/80 text-white font-semibold shadow" : "text-white/70"
              }`}
            >
               Wishlist
            </button>
            <button
              onClick={() => setFilterStatus("visited")}
              className={`px-3 py-1.5 rounded-lg transition ${
                filterStatus === "visited" ? "bg-emerald-500/80 text-white font-semibold shadow" : "text-white/70"
              }`}
            >
               Visited
            </button>
          </div>

          <div className="flex rounded-xl bg-white/10 p-0.5 border border-white/15 text-xs">
            <button
              onClick={() => setViewMode("split")}
              className={`px-2.5 py-1.5 rounded-lg transition ${viewMode === "split" ? "bg-white/25 text-white" : "text-white/60"}`}
              title="Split View"
            >
              ⊞ Split
            </button>
            <button
              onClick={() => setViewMode("map")}
              className={`px-2.5 py-1.5 rounded-lg transition ${viewMode === "map" ? "bg-white/25 text-white" : "text-white/60"}`}
              title="Map Only"
            >
               Map
            </button>
            <button
              onClick={() => setViewMode("list")}
              className={`px-2.5 py-1.5 rounded-lg transition ${viewMode === "list" ? "bg-white/25 text-white" : "text-white/60"}`}
              title="List Only"
            >
               List
            </button>
          </div>
        </div>
      </div>

      {/* Category Pills Bar */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1 no-scrollbar text-xs">
        <button
          onClick={() => setSelectedCategory("all")}
          className={`px-3 py-1.5 rounded-full border transition flex-shrink-0 ${
            selectedCategory === "all"
              ? "bg-white/30 border-white text-white font-medium"
              : "bg-white/5 border-white/15 text-white/70 hover:bg-white/10"
          }`}
        >
           All Categories
        </button>
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            onClick={() => setSelectedCategory(c.id)}
            className={`px-3 py-1.5 rounded-full border transition flex-shrink-0 flex items-center gap-1 ${
              selectedCategory === c.id
                ? "bg-white/30 border-white text-white font-medium shadow-sm"
                : "bg-white/5 border-white/15 text-white/70 hover:bg-white/10"
            }`}
          >
            <span>{c.icon}</span> {c.label}
          </button>
        ))}
      </div>

      {/* Main Grid: Interactive Map + Places List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Map Container */}
        {viewMode !== "list" && (
          <div
            className={`rounded-2xl overflow-hidden border border-white/20 shadow-2xl relative bg-slate-900/60 ${
              viewMode === "map" ? "lg:col-span-12 h-[680px]" : "lg:col-span-7 h-[560px]"
            }`}
          >
            <div ref={mapContainerRef} className="w-full h-full z-0" />
            <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-lg bg-black/60 backdrop-blur-md border border-white/15 text-[11px] text-white/90 pointer-events-none">
               Click anywhere on map to add a pin
            </div>
          </div>
        )}

        {/* Places List Panel */}
        {viewMode !== "map" && (
          <div
            className={`flex flex-col gap-3 overflow-y-auto max-h-[560px] pr-1 ${
              viewMode === "list" ? "lg:col-span-12" : "lg:col-span-5"
            }`}
          >
            {filteredPlaces.length === 0 ? (
              <div className="rounded-2xl bg-white/5 border border-white/15 p-8 text-center text-white/70">
                <div className="text-4xl mb-3"></div>
                <h4 className="font-semibold text-white text-base">No places pinned yet</h4>
                <p className="text-xs text-white/60 mt-1 max-w-xs mx-auto">
                  Search a destination above or click on the map to start your shared couple travel bucket list!
                </p>
                <button
                  onClick={() => setIsAddModalOpen(true)}
                  className="mt-4 px-4 py-2 rounded-xl bg-pink-500/80 hover:bg-pink-500 text-white text-xs font-semibold"
                >
                  Pin Our First Destination
                </button>
              </div>
            ) : (
              filteredPlaces.map((place) => {
                const cat = CATEGORIES.find((c) => c.id === place.category) || CATEGORIES[0];
                const isVisited = place.status === "visited";
                const isSelected = activePlace?.id === place.id;

                return (
                  <div
                    key={place.id}
                    onClick={() => handleFlyToPlace(place)}
                    className={`rounded-xl p-4 border transition cursor-pointer relative group ${
                      isSelected
                        ? "bg-pink-900/40 border-pink-400/80 shadow-lg"
                        : "bg-white/10 hover:bg-white/15 border-white/15"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0 shadow"
                          style={{ backgroundColor: `${cat.color}33`, border: `1.5px solid ${cat.color}` }}
                        >
                          {cat.icon}
                        </span>
                        <div>
                          <h4 className="font-bold text-white text-sm md:text-base flex items-center gap-2">
                            {place.title}
                            {isVisited && (
                              <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40 font-semibold">
                                Visited
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-white/60 flex items-center gap-1 mt-0.5">
                            <span></span> {place.locationName}
                          </p>
                        </div>
                      </div>

                      {/* Visited Toggle & Delete buttons */}
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisited(place.id);
                          }}
                          className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition ${
                            isVisited
                              ? "bg-emerald-500/20 border-emerald-400/50 text-emerald-200 hover:bg-emerald-500/30"
                              : "bg-pink-500/20 border-pink-400/50 text-pink-200 hover:bg-pink-500/30"
                          }`}
                          title={isVisited ? "Mark as Wishlist" : "Mark as Visited"}
                        >
                          {isVisited ? "✓ Visited" : "☆ Wishlist"}
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            if (confirm(`Remove "${place.title}" from places?`)) {
                              onDeletePlace(place.id);
                            }
                          }}
                          className="p-1 text-white/40 hover:text-rose-400 transition"
                          title="Delete"
                        >
                          ✕
                        </button>
                      </div>
                    </div>

                    {place.notes && (
                      <p className="text-xs text-white/80 bg-black/20 rounded-lg p-2.5 mt-2.5 border border-white/5">
                        &ldquo;{place.notes}&rdquo;
                      </p>
                    )}

                    <div className="flex items-center justify-between mt-3 text-[11px] text-white/50 pt-2 border-t border-white/10">
                      <div className="flex items-center gap-2">
                        {place.rating && (
                          <span className="text-rose-400">
                            {"".repeat(place.rating)}
                          </span>
                        )}
                        {place.targetYear && (
                          <span>Target: {place.targetYear}</span>
                        )}
                        {place.visitedDate && (
                          <span>Date: {place.visitedDate}</span>
                        )}
                      </div>

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-pink-300 hover:text-pink-200 hover:underline flex items-center gap-1 font-medium"
                      >
                        Navigate 
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Add / Edit Place Modal */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-md animate-fadeIn">
          <div className="rounded-2xl bg-slate-900 border border-white/20 p-6 w-full max-w-lg shadow-2xl animate-slideUp max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-white/15">
              <h3 className="text-lg font-bold text-white flex items-center gap-2">
                <span></span> Pin a New Destination
              </h3>
              <button
                onClick={() => setIsAddModalOpen(false)}
                className="text-white/60 hover:text-white text-lg p-1"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveNewPlace} className="flex flex-col gap-4 mt-4">
              <div>
                <label className="text-xs text-white/80 font-medium block mb-1">Place Name / Spot</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Kyoto Bamboo Grove, Le Jules Verne, Seaside Cabin"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                />
              </div>

              <div>
                <label className="text-xs text-white/80 font-medium block mb-1">Location Details / City</label>
                <input
                  type="text"
                  placeholder="e.g. Kyoto, Japan or Paris, France"
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 font-medium block mb-1">Category</label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/20 text-white text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.icon} {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-xs text-white/80 font-medium block mb-1">Status</label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as any)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/20 text-white text-sm"
                  >
                    <option value="wishlist"> Wishlist (To Visit)</option>
                    <option value="visited"> Visited (Memory)</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-white/80 font-medium block mb-1">
                    {newStatus === "visited" ? "Visited Date" : "Target Year/Season"}
                  </label>
                  {newStatus === "visited" ? (
                    <input
                      type="date"
                      value={newVisitedDate}
                      onChange={(e) => setNewVisitedDate(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                    />
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. 2027 or Next Summer"
                      value={newTargetYear}
                      onChange={(e) => setNewTargetYear(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                    />
                  )}
                </div>

                <div>
                  <label className="text-xs text-white/80 font-medium block mb-1">Couple Rating</label>
                  <select
                    value={newRating}
                    onChange={(e) => setNewRating(parseInt(e.target.value))}
                    className="w-full px-3 py-2 rounded-xl bg-slate-800 border border-white/20 text-white text-sm"
                  >
                    <option value="5"> 5 - Dream Must-Go</option>
                    <option value="4"> 4 - Highly Anticipated</option>
                    <option value="3"> 3 - Lovely Idea</option>
                    <option value="2"> 2 - Casual Walk</option>
                    <option value="1"> 1 - Curious</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs text-white/80 font-medium block mb-1">Our Notes / Why We Want To Go</label>
                <textarea
                  rows={3}
                  placeholder="What we want to do here, special date memory, or cute ideas..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white/10 border border-white/20 text-white text-sm"
                />
              </div>

              <div className="text-[11px] text-white/50 bg-black/20 p-2.5 rounded-xl border border-white/10 flex items-center justify-between">
                <span> Latitude: {newLat.toFixed(4)}</span>
                <span>Longitude: {newLng.toFixed(4)}</span>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/15">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-white text-sm"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-pink-500 to-rose-600 hover:from-pink-600 hover:to-rose-700 text-white font-medium text-sm shadow-lg shadow-pink-500/25"
                >
                  Save to Our Map
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
