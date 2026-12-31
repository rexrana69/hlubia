"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  Check,
  Coffee,
  Columns2,
  Compass,
  ExternalLink,
  Heart,
  Landmark,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Plane,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Trees,
  X,
} from "lucide-react";
import type * as LeafletNS from "leaflet";
import type { CouplePlace } from "../lib/store";
import { sponsoredSpots, type SponsoredSpot } from "../lib/store";

interface PlacesMapProps {
  places: CouplePlace[];
  userEmail: string;
  onSavePlace: (place: CouplePlace) => void;
  onDeletePlace: (id: string) => void;
  onToggleVisited: (id: string) => void;
}

type CategoryId = CouplePlace["category"];

interface CategoryMeta {
  id: CategoryId;
  label: string;
  color: string;
  Icon: React.ComponentType<{ className?: string; strokeWidth?: number }>;
  svgPath: string;
}

const CATEGORIES: CategoryMeta[] = [
  {
    id: "romantic",
    label: "Romantic",
    color: "#E7A0B6",
    Icon: Heart,
    svgPath:
      "M12 20.4s-6.8-4.3-8.6-8.4C2 8.7 4 5.5 7.4 5.5c1.9 0 3.4 1.1 4.6 2.7 1.2-1.6 2.7-2.7 4.6-2.7 3.4 0 5.4 3.2 4 6.5-1.8 4.1-8.6 8.4-8.6 8.4z",
  },
  {
    id: "travel",
    label: "Travel",
    color: "#8BB4D9",
    Icon: Plane,
    svgPath:
      "M17.8 19.2 16 11l3.5-3.5c.8-.8.8-2.2 0-3-.8-.8-2.2-.8-3 0L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z",
  },
  {
    id: "nature",
    label: "Nature",
    color: "#7DB89B",
    Icon: Trees,
    svgPath:
      "M12 3 6.5 11h3l-3 5h4.5v5h2v-5H17.5l-3-5h3L12 3z",
  },
  {
    id: "food",
    label: "Food & Cafe",
    color: "#F3D7A1",
    Icon: Coffee,
    svgPath:
      "M4 9h12v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V9zm12 1h1.5a2.5 2.5 0 0 1 0 5H16M7 4v2m4-2v2",
  },
  {
    id: "culture",
    label: "Culture",
    color: "#B49AD8",
    Icon: Landmark,
    svgPath:
      "M3 10h18M12 3 3 8v2h18V8l-9-5zM6 10v8m4-8v8m4-8v8m4-8v8M3 20h18",
  },
  {
    id: "bucketlist",
    label: "Bucket List",
    color: "#D99AA9",
    Icon: Bookmark,
    svgPath:
      "M6 4h12a1 1 0 0 1 1 1v16l-7-4-7 4V5a1 1 0 0 1 1-1z",
  },
  {
    id: "memory",
    label: "Memory",
    color: "#C4786A",
    Icon: Sparkles,
    svgPath:
      "M12 3l1.9 5.3L19 10l-5.1 1.7L12 17l-1.9-5.3L5 10l5.1-1.7L12 3z",
  },
];

interface NominatimResult {
  display_name: string;
  lat: string;
  lon: string;
}

function getCategoryMeta(id: CategoryId): CategoryMeta {
  return CATEGORIES.find((c) => c.id === id) || CATEGORIES[0];
}

function buildPopupElement(place: CouplePlace, cat: CategoryMeta): HTMLElement {
  const wrap = document.createElement("div");
  wrap.style.minWidth = "190px";
  wrap.style.padding = "2px 2px 4px";
  wrap.style.color = "#F6EFE6";

  const badge = document.createElement("div");
  badge.style.display = "inline-flex";
  badge.style.alignItems = "center";
  badge.style.gap = "5px";
  badge.style.fontSize = "10px";
  badge.style.letterSpacing = "0.08em";
  badge.style.textTransform = "uppercase";
  badge.style.color = cat.color;
  badge.style.marginBottom = "4px";
  badge.textContent = cat.label + (place.status === "visited" ? " · Visited" : " · Wishlist");
  wrap.appendChild(badge);

  const title = document.createElement("div");
  title.style.fontSize = "14px";
  title.style.fontWeight = "600";
  title.style.color = "#F3D7A1";
  title.style.marginBottom = "2px";
  title.textContent = place.title;
  wrap.appendChild(title);

  const loc = document.createElement("div");
  loc.style.fontSize = "11px";
  loc.style.color = "rgba(246,239,230,0.62)";
  loc.textContent = place.locationName;
  wrap.appendChild(loc);

  if (place.notes) {
    const note = document.createElement("div");
    note.style.fontSize = "11px";
    note.style.color = "rgba(246,239,230,0.82)";
    note.style.marginTop = "6px";
    note.style.paddingTop = "6px";
    note.style.borderTop = "1px solid rgba(255,255,255,0.08)";
    note.textContent = place.notes;
    wrap.appendChild(note);
  }

  return wrap;
}

function buildPinHtml(cat: CategoryMeta, isVisited: boolean, isActive: boolean): string {
  const ring = isActive ? "#F3D7A1" : isVisited ? "#F3D7A1" : "rgba(246,239,230,0.75)";
  const scale = isActive ? "transform:scale(1.14);" : "";
  const shadow = isActive
    ? `0 0 0 5px ${cat.color}33, 0 10px 22px rgba(4,2,12,0.72)`
    : "0 6px 16px rgba(4,2,12,0.65)";

  const visitedDot = isVisited
    ? `<span style="position:absolute;top:-3px;right:-3px;width:14px;height:14px;border-radius:999px;background:#F3D7A1;border:2px solid #0A0714;display:flex;align-items:center;justify-content:center;"><svg width="8" height="8" viewBox="0 0 24 24" fill="none" stroke="#0A0714" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg></span>`
    : "";

  return `
    <div style="display:flex;flex-direction:column;align-items:center;cursor:pointer;${scale}transition:transform 0.16s cubic-bezier(0.16,1,0.3,1);">
      <div style="position:relative;width:36px;height:36px;border-radius:999px;background:#171233;border:2px solid ${ring};box-shadow:${shadow};display:flex;align-items:center;justify-content:center;">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="${cat.color}" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
          <path d="${cat.svgPath}" />
        </svg>
        ${visitedDot}
      </div>
      <div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:8px solid ${ring};margin-top:-1px;"></div>
    </div>
  `;
}

const OSM_TILES = "https://tile.openstreetmap.org/{z}/{x}/{y}.png";

function mountBasemap(
  L: typeof LeafletNS,
  map: LeafletNS.Map,
  style: "dark" | "street" | "satellite",
  tileLayersRef: React.MutableRefObject<LeafletNS.TileLayer[]>
) {
  tileLayersRef.current.forEach((layer) => {
    try { map.removeLayer(layer); } catch { /* already gone */ }
  });
  tileLayersRef.current = [];
  const fallen = new Set<LeafletNS.TileLayer>();
  let osmOn = false;
  const add = (url: string, attribution: string, maxNativeZoom?: number) => {
    const layer = L.tileLayer(url, {
      attribution,
      maxZoom: 19,
      ...(maxNativeZoom ? { maxNativeZoom } : {}),
    });
    let errors = 0;
    layer.on("tileerror", () => {
      errors += 1;
      if (errors < 3 || fallen.has(layer)) return;
      fallen.add(layer);
      try { map.removeLayer(layer); } catch { /* already gone */ }
      tileLayersRef.current = tileLayersRef.current.filter((l) => l !== layer);
      if (!osmOn) {
        osmOn = true;
        const osm = L.tileLayer(OSM_TILES, {
          attribution: "&copy; OpenStreetMap contributors",
          maxZoom: 19,
        }).addTo(map);
        tileLayersRef.current.push(osm);
      }
    });
    layer.addTo(map);
    tileLayersRef.current.push(layer);
  };
  if (style === "street") {
    add(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Street_Map/MapServer/tile/{z}/{y}/{x}",
      "Tiles &copy; Esri &middot; OpenStreetMap"
    );
    return;
  }
  if (style === "satellite") {
    add(
      "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      "Tiles &copy; Esri Imagery"
    );
    return;
  }
  add(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Base/MapServer/tile/{z}/{y}/{x}",
    "Tiles &copy; Esri &middot; OpenStreetMap",
    16
  );
  add(
    "https://server.arcgisonline.com/ArcGIS/rest/services/Canvas/World_Dark_Gray_Reference/MapServer/tile/{z}/{y}/{x}",
    "Tiles &copy; Esri",
    16
  );
}

function syncMapMarkers(
  L: typeof LeafletNS,
  map: LeafletNS.Map,
  markersRef: React.MutableRefObject<LeafletNS.Marker[]>,
  list: CouplePlace[],
  activeId: string | null,
  shouldFit: boolean,
  onSelect: (place: CouplePlace) => void
): boolean {
  markersRef.current.forEach((m) => m.remove());
  markersRef.current = [];

  const bounds = L.latLngBounds([]);

  list.forEach((place) => {
    const cat = getCategoryMeta(place.category);
    const isVisited = place.status === "visited";
    const isActive = place.id === activeId;

    const customIcon = L.divIcon({
      className: "hlubia-map-pin",
      html: buildPinHtml(cat, isVisited, isActive),
      iconSize: [36, 44],
      iconAnchor: [18, 44],
      popupAnchor: [0, -44],
    });

    const marker = L.marker([place.lat, place.lng], { icon: customIcon }).addTo(map);
    marker.bindPopup(buildPopupElement(place, cat));
    marker.on("click", () => {
      onSelect(place);
    });

    markersRef.current.push(marker);
    bounds.extend([place.lat, place.lng]);
  });

  if (shouldFit && list.length > 0 && bounds.isValid()) {
    map.fitBounds(bounds, { padding: [52, 52], maxZoom: 13 });
    return true;
  }
  return false;
}

export default function PlacesMap({
  places,
  userEmail,
  onSavePlace,
  onDeletePlace,
  onToggleVisited,
}: PlacesMapProps) {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<LeafletNS.Map | null>(null);
  const leafletRef = useRef<typeof LeafletNS | null>(null);
  const tileLayersRef = useRef<LeafletNS.TileLayer[]>([]);
  const markersRef = useRef<LeafletNS.Marker[]>([]);
  const sponsoredMarkersRef = useRef<LeafletNS.Marker[]>([]);
  const [spots, setSpots] = useState<SponsoredSpot[]>(() => sponsoredSpots());
  const [viewport, setViewport] = useState<{ south: number; north: number; west: number; east: number } | null>(null);
  const userMarkerRef = useRef<LeafletNS.CircleMarker | null>(null);
  const hasFittedRef = useRef(false);
  const searchAbortRef = useRef<AbortController | null>(null);
  const statusTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<"all" | "wishlist" | "visited">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<NominatimResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [activePlaceId, setActivePlaceId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<"split" | "map" | "list">("split");
  const [mapStyle, setMapStyle] = useState<"google" | "dark" | "street" | "satellite">("google");
  const [myCoords, setMyCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [googleQuery, setGoogleQuery] = useState<string>(() =>
    places.length > 0 ? `${places[0].lat},${places[0].lng}` : "Kathmandu, Nepal"
  );
  const [googleZoom, setGoogleZoom] = useState<number>(places.length > 0 ? 14 : 13);
  const [isLocating, setIsLocating] = useState(false);
  const [mapNotice, setMapNotice] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Add-pin modal state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newLocationName, setNewLocationName] = useState("");
  const [newLat, setNewLat] = useState<number>(27.7172);
  const [newLng, setNewLng] = useState<number>(85.324);
  const [newCategory, setNewCategory] = useState<CategoryId>("romantic");
  const [newStatus, setNewStatus] = useState<"wishlist" | "visited">("wishlist");
  const [newRating, setNewRating] = useState<number>(5);
  const [newNotes, setNewNotes] = useState("");
  const [newTargetYear, setNewTargetYear] = useState("");
  const [newVisitedDate, setNewVisitedDate] = useState("");

  const activePlace = useMemo(
    () => (activePlaceId ? places.find((p) => p.id === activePlaceId) ?? null : null),
    [places, activePlaceId]
  );

  const filteredPlaces = useMemo(() => {
    return places.filter((p) => {
      if (filterStatus === "wishlist" && p.status !== "wishlist") return false;
      if (filterStatus === "visited" && p.status !== "visited") return false;
      if (selectedCategory !== "all" && p.category !== selectedCategory) return false;
      return true;
    });
  }, [places, filterStatus, selectedCategory]);

  const wishlistCount = useMemo(() => places.filter((p) => p.status === "wishlist").length, [places]);
  const visitedCount = useMemo(() => places.filter((p) => p.status === "visited").length, [places]);

  // Keyboard Escape handler for modal/drawer
  useEffect(() => {
    if (!isAddModalOpen && !activePlace) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        if (isAddModalOpen) setIsAddModalOpen(false);
        else {
          setActivePlaceId(null);
          setConfirmDeleteId(null);
        }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [isAddModalOpen, activePlace]);

  function flashNotice(msg: string) {
    setMapNotice(msg);
    if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    statusTimerRef.current = setTimeout(() => setMapNotice(null), 3200);
  }

  // Cleanup timers and aborts on unmount
  useEffect(() => {
    return () => {
      if (searchAbortRef.current) searchAbortRef.current.abort();
      if (statusTimerRef.current) clearTimeout(statusTimerRef.current);
    };
  }, []);

  // Initialize Leaflet once (map DOM stays mounted so toggling viewMode preserves pan/zoom)
  useEffect(() => {
    let isMounted = true;

    async function initMap() {
      if (typeof window === "undefined" || !mapContainerRef.current) return;
      if (mapInstanceRef.current) return;

      const L = await import("leaflet");
      if (!isMounted || !mapContainerRef.current) return;
      leafletRef.current = L;

      const centerLat = places.length > 0 ? places[0].lat : 27.7172;
      const centerLng = places.length > 0 ? places[0].lng : 85.324;
      const initialZoom = places.length > 0 ? 5 : 4;

      const map = L.map(mapContainerRef.current, {
        center: [centerLat, centerLng],
        zoom: initialZoom,
        zoomControl: false,
      });

      L.control.zoom({ position: "bottomright" }).addTo(map);

      mountBasemap(L, map, "dark", tileLayersRef);

      map.on("moveend", () => {
        const b = map.getBounds();
        setViewport({
          south: b.getSouth(),
          north: b.getNorth(),
          west: b.getWest(),
          east: b.getEast(),
        });
      });
      map.fire("moveend");

      map.on("click", (e: LeafletNS.LeafletMouseEvent) => {
        const lat = Number(e.latlng.lat.toFixed(5));
        const lng = Number(e.latlng.lng.toFixed(5));
        setNewLat(lat);
        setNewLng(lng);
        setNewTitle("");
        setNewLocationName(`${lat.toFixed(3)}, ${lng.toFixed(3)}`);
        setIsAddModalOpen(true);
      });

      mapInstanceRef.current = map;
      // Ensure mobile layout / animated wrapper settles without clipping tile panes
      const t1 = window.setTimeout(() => map.invalidateSize({ animate: false }), 120);
      const t2 = window.setTimeout(() => map.invalidateSize({ animate: false }), 480);
      const ro =
        typeof ResizeObserver !== "undefined" && mapContainerRef.current
          ? new ResizeObserver(() => map.invalidateSize({ animate: false }))
          : null;
      if (ro && mapContainerRef.current) ro.observe(mapContainerRef.current);

      if (
        syncMapMarkers(L, map, markersRef, filteredPlaces, null, true, (place) => {
          setActivePlaceId(place.id);
          setConfirmDeleteId(null);
        })
      ) {
        hasFittedRef.current = true;
      }

      return () => {
        window.clearTimeout(t1);
        window.clearTimeout(t2);
        ro?.disconnect();
      };
    }

    let cleanupInner: (() => void) | undefined;
    void initMap().then((fn) => {
      cleanupInner = fn;
    });

    return () => {
      isMounted = false;
      cleanupInner?.();
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
      markersRef.current = [];
      userMarkerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Switch Leaflet basemap when user toggles Dark / Street / Satellite
  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L || mapStyle === "google") return;
    mountBasemap(L, map, mapStyle, tileLayersRef);
    const t = window.setTimeout(() => {
      map.invalidateSize({ animate: false });
      map.setView(map.getCenter(), map.getZoom(), { animate: false });
    }, 60);
    return () => window.clearTimeout(t);
  }, [mapStyle]);

  // Recalculate map container dimensions whenever viewMode toggles
  useEffect(() => {
    if (viewMode === "list" || mapStyle === "google" || !mapInstanceRef.current) return;
    const t = setTimeout(() => {
      mapInstanceRef.current?.invalidateSize({ animate: false });
    }, 60);
    return () => clearTimeout(t);
  }, [viewMode, mapStyle]);

  useEffect(() => {
    const sync = () => setSpots(sponsoredSpots());
    window.addEventListener("hlubia-spots-updated", sync);
    return () => window.removeEventListener("hlubia-spots-updated", sync);
  }, []);

  const visibleSponsored = useMemo(() => {
    const q = googleQuery.toLowerCase();
    return spots.filter((s) => {
      if (!s.active || !Number.isFinite(s.lat) || !Number.isFinite(s.lng)) return false;
      const city = (s.city || "").trim().toLowerCase();
      const cityMatch = Boolean(city) && q.includes(city);
      if (!viewport) return cityMatch;
      const inView = s.lat >= viewport.south && s.lat <= viewport.north && s.lng >= viewport.west && s.lng <= viewport.east;
      return inView || cityMatch;
    });
  }, [spots, viewport, googleQuery]);

  useEffect(() => {
    const map = mapInstanceRef.current;
    const L = leafletRef.current;
    if (!map || !L || mapStyle === "google") return;
    sponsoredMarkersRef.current.forEach((m) => m.remove());
    sponsoredMarkersRef.current = [];
    const esc = (value: string) =>
      value.replace(/[&<>"']/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch] || ch));
    for (const spot of visibleSponsored) {
      const icon = L.divIcon({
        className: "hlubia-sponsored-pin",
        html: `<div style="background:#F3D7A1;color:#0A0714;font:600 10px/1.2 sans-serif;padding:3px 6px;border-radius:999px;border:1px solid #E7A0B6;white-space:nowrap;">Sponsored</div>`,
        iconSize: [72, 20],
        iconAnchor: [36, 20],
      });
      const marker = L.marker([spot.lat, spot.lng], { icon, zIndexOffset: 400 }).addTo(map);
      const promo = spot.promoCode ? `<div style="margin-top:4px;font-family:monospace;">Code ${esc(spot.promoCode)}</div>` : "";
      marker.bindPopup(
        `<div style="font:13px sans-serif;color:#0A0714;"><div style="font-size:10px;letter-spacing:.08em;text-transform:uppercase;color:#3A2148;">Sponsored</div><strong>${esc(spot.title)}</strong>${promo}</div>`
      );
      sponsoredMarkersRef.current.push(marker);
    }
  }, [visibleSponsored, mapStyle]);

  // Re-render SVG pins whenever filtered places or active selection change
  useEffect(() => {
    if (!mapInstanceRef.current || !leafletRef.current) return;
    const fitted = syncMapMarkers(
      leafletRef.current,
      mapInstanceRef.current,
      markersRef,
      filteredPlaces,
      activePlace?.id ?? null,
      !hasFittedRef.current,
      (place) => {
        setActivePlaceId(place.id);
        setConfirmDeleteId(null);
      }
    );
    if (fitted) hasFittedRef.current = true;
  }, [filteredPlaces, activePlace?.id]);

  // Re-fit bounds when user explicitly changes filters
  useEffect(() => {
    if (!mapInstanceRef.current || !leafletRef.current) return;
    const L = leafletRef.current;
    const map = mapInstanceRef.current;
    if (filteredPlaces.length === 0) return;
    const bounds = L.latLngBounds(filteredPlaces.map((p) => [p.lat, p.lng]));
    if (bounds.isValid()) {
      map.fitBounds(bounds, { padding: [52, 52], maxZoom: 13 });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filterStatus, selectedCategory]);

  // Explicit user-triggered geolocation only (zero silent tracking)
  function handleLocateMe() {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      flashNotice("Location access is unavailable in this browser.");
      return;
    }
    setIsLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setIsLocating(false);
        const { latitude, longitude } = pos.coords;
        setMyCoords({ lat: latitude, lng: longitude });
        setGoogleQuery(`${latitude.toFixed(6)},${longitude.toFixed(6)}`);
        setGoogleZoom(16);
        const map = mapInstanceRef.current;
        const L = leafletRef.current;
        if (map && L) {
          if (userMarkerRef.current) userMarkerRef.current.remove();
          userMarkerRef.current = L.circleMarker([latitude, longitude], {
            radius: 7,
            color: "#F3D7A1",
            weight: 2,
            fillColor: "#E7A0B6",
            fillOpacity: 0.9,
          }).addTo(map);
          map.flyTo([latitude, longitude], 15, { duration: 0.9 });
        }
        if (viewMode === "list") setViewMode("split");
        flashNotice(`Live location: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`);
      },
      () => {
        setIsLocating(false);
        flashNotice("Location permission declined. Allow GPS in browser settings to center.");
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
    );
  }

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;

    if (mapStyle === "google") {
      setGoogleQuery(q);
      setGoogleZoom(15);
      if (viewMode === "list") setViewMode("split");
    }

    if (searchAbortRef.current) searchAbortRef.current.abort();
    const controller = new AbortController();
    searchAbortRef.current = controller;

    setIsSearching(true);
    setSearchError(null);
    setSearchResults([]);
    try {
      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(q)}&limit=5&addressdetails=1`,
        {
          headers: { "Accept-Language": "en" },
          signal: controller.signal,
        }
      );
      if (!res.ok) throw new Error("Lookup failed");
      const data: NominatimResult[] = await res.json();
      setSearchResults(data);
      if (data.length === 0) setSearchError("No matching places found.");
    } catch (err: unknown) {
      if (!(err instanceof Error && err.name === "AbortError")) {
        setSearchError("Search is unavailable right now. Click the map to drop a pin manually.");
      }
    } finally {
      setIsSearching(false);
    }
  }

  function handleSelectSearchResult(result: NominatimResult) {
    const lat = Number(result.lat);
    const lon = Number(result.lon);
    setNewLat(lat);
    setNewLng(lon);
    setGoogleQuery(`${lat.toFixed(6)},${lon.toFixed(6)}`);
    setGoogleZoom(15);
    setNewTitle(result.display_name.split(",")[0].trim());
    setNewLocationName(result.display_name);
    setSearchResults([]);
    setSearchQuery("");
    setSearchError(null);
    if (viewMode === "list") setViewMode("split");
    setIsAddModalOpen(true);

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lon], 12, { duration: 1.0 });
    }
  }

  function handleFlyToPlace(place: CouplePlace) {
    setActivePlaceId(place.id);
    setConfirmDeleteId(null);
    setGoogleQuery(`${place.lat},${place.lng}`);
    setGoogleZoom(16);
    if (viewMode === "list") setViewMode("split");
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([place.lat, place.lng], 13, { duration: 0.9 });
    }
  }

  function openBlankModal() {
    const center = mapInstanceRef.current?.getCenter?.();
    setNewLat(center ? Number(center.lat.toFixed(5)) : places[0]?.lat ?? 27.7172);
    setNewLng(center ? Number(center.lng.toFixed(5)) : places[0]?.lng ?? 85.324);
    setNewTitle("");
    setNewLocationName("");
    setNewNotes("");
    setNewTargetYear("");
    setNewVisitedDate("");
    setIsAddModalOpen(true);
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
      visitedDate: newStatus === "visited" ? newVisitedDate || new Date().toISOString().split("T")[0] : undefined,
      addedBy: userEmail,
      ts: Date.now(),
    };

    onSavePlace(place);
    setActivePlaceId(place.id);
    setIsAddModalOpen(false);
    setNewTitle("");
    setNewLocationName("");
    setNewNotes("");
    setNewTargetYear("");
    setNewVisitedDate("");
    flashNotice(`Pinned "${place.title}" to your map.`);
    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([place.lat, place.lng], 12, { duration: 0.9 });
    }
  }

  function handleConfirmDelete(id: string, title: string) {
    onDeletePlace(id);
    setConfirmDeleteId(null);
    if (activePlace?.id === id) setActivePlaceId(null);
    flashNotice(`Removed "${title}".`);
  }

  const activeCat = activePlace ? getCategoryMeta(activePlace.category) : null;

  return (
    <div className="flex flex-col gap-4 w-full">
      {/* Compact Candlelight Header */}
      <div className="rounded-[22px] bg-[#171233]/82 border border-white/[0.08] p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-xl bg-[#3A2148]/75 border border-white/[0.08] flex items-center justify-center text-[#F3D7A1] shrink-0">
              <Compass className="w-4 h-4" strokeWidth={1.6} aria-hidden="true" />
            </span>
            <h2 className="font-serif text-xl sm:text-2xl font-medium text-[#F3D7A1] tracking-tight">
              Travel &amp; Life Map
            </h2>
          </div>
          <p className="text-xs sm:text-[13px] text-[#F6EFE6]/55">
            Pin places you want to visit together and keep the ones you&apos;ve lived.
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <div className="px-3 py-1.5 rounded-full bg-[#3A2148]/45 border border-white/[0.08] text-xs text-[#F6EFE6]/80 flex items-center gap-1.5 hd-tnum">
            <Bookmark className="w-3.5 h-3.5 text-[#E7A0B6]" strokeWidth={1.6} aria-hidden="true" />
            <span>{wishlistCount} Wishlist</span>
          </div>
          <div className="px-3 py-1.5 rounded-full bg-[#3A2148]/45 border border-white/[0.08] text-xs text-[#F6EFE6]/80 flex items-center gap-1.5 hd-tnum">
            <Check className="w-3.5 h-3.5 text-[#F3D7A1]" strokeWidth={1.9} aria-hidden="true" />
            <span>{visitedCount} Visited</span>
          </div>
          <button
            type="button"
            onClick={openBlankModal}
            className="px-4 py-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] font-semibold text-xs sm:text-sm hover:brightness-105 active:scale-[0.985] transition-[transform,filter] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" strokeWidth={2.2} aria-hidden="true" />
            <span>Add Pin</span>
          </button>
        </div>
      </div>

      {/* Search + Status + View Controls */}
      <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center justify-between">
        <div className="relative flex-1 min-w-0">
          <form onSubmit={handleSearch} className="flex gap-2">
            <div className="relative flex-1 min-w-0">
              <Search
                className="w-4 h-4 text-[#F6EFE6]/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                strokeWidth={1.6}
                aria-hidden="true"
              />
              <input
                type="text"
                placeholder="Search a city or landmark (e.g. Pokhara, Kyoto, Paris)..."
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  if (!e.target.value.trim()) {
                    setSearchResults([]);
                    setSearchError(null);
                  }
                }}
                className="w-full py-2.5 pl-10 pr-9 rounded-xl bg-[#171233]/85 border border-white/[0.08] text-[#F6EFE6] text-sm placeholder-[#F6EFE6]/40 focus:outline-none focus:border-[#E7A0B6]/60"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery("");
                    setSearchResults([]);
                    setSearchError(null);
                  }}
                  aria-label="Clear search"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#F6EFE6]/45 hover:text-[#F6EFE6] p-1 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              )}
            </div>
            <button
              type="submit"
              disabled={isSearching}
              className="px-4 py-2.5 rounded-xl bg-[#171233]/85 hover:bg-[#3A2148]/70 border border-white/[0.08] text-[#F6EFE6] text-xs sm:text-sm font-medium transition-colors disabled:opacity-50 inline-flex items-center gap-1.5 shrink-0 cursor-pointer"
            >
              {isSearching && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>{isSearching ? "Finding" : "Locate"}</span>
            </button>
          </form>

          {searchError && searchResults.length === 0 && (
            <p className="mt-1.5 text-[11px] text-[#C4786A] px-1">{searchError}</p>
          )}

          {searchResults.length > 0 && (
            <div className="absolute z-40 left-0 right-0 mt-2 bg-[#171233]/98 backdrop-blur-md border border-white/[0.1] rounded-xl shadow-[0_24px_56px_rgba(4,2,12,0.8)] overflow-hidden max-h-60 overflow-y-auto">
              {searchResults.map((res, idx) => (
                <button
                  key={`${res.lat}-${res.lon}-${idx}`}
                  type="button"
                  onClick={() => handleSelectSearchResult(res)}
                  className="w-full text-left px-3.5 py-2.5 hover:bg-[#3A2148]/65 text-xs sm:text-sm text-[#F6EFE6] border-b border-white/[0.06] last:border-b-0 flex items-start gap-2.5 transition-colors cursor-pointer"
                >
                  <MapPin className="w-4 h-4 text-[#E7A0B6] shrink-0 mt-0.5" strokeWidth={1.6} aria-hidden="true" />
                  <div className="min-w-0 flex-1">
                    <span className="font-medium text-[#F3D7A1] block truncate">
                      {res.display_name.split(",")[0]}
                    </span>
                    <span className="text-[#F6EFE6]/50 text-[11px] block truncate">
                      {res.display_name}
                    </span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
          {/* Status Filter */}
          <div className="inline-flex rounded-xl bg-[#171233]/85 p-1 border border-white/[0.08] text-xs shrink-0">
            {(["all", "wishlist", "visited"] as const).map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFilterStatus(status)}
                className={`px-3 py-1 rounded-lg capitalize transition-colors cursor-pointer ${
                  filterStatus === status
                    ? "bg-[#3A2148] text-[#F3D7A1] font-medium"
                    : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
                }`}
              >
                {status}
              </button>
            ))}
          </div>

          {/* View Mode */}
          <div className="inline-flex rounded-xl bg-[#171233]/85 p-1 border border-white/[0.08] text-xs shrink-0">
            <button
              type="button"
              onClick={() => setViewMode("split")}
              aria-label="Split view"
              title="Split View"
              className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === "split" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
              }`}
            >
              <Columns2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden sm:inline">Split</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("map")}
              aria-label="Map only"
              title="Map Only"
              className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === "map" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
              }`}
            >
              <MapIcon className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden sm:inline">Map</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              aria-label="List only"
              title="List Only"
              className={`px-2.5 py-1 rounded-lg inline-flex items-center gap-1 transition-colors cursor-pointer ${
                viewMode === "list" ? "bg-[#3A2148] text-[#F3D7A1]" : "text-[#F6EFE6]/55 hover:text-[#F6EFE6]"
              }`}
            >
              <List className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span className="hidden sm:inline">List</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Filter Pills */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-0.5 text-xs">
        <button
          type="button"
          onClick={() => setSelectedCategory("all")}
          className={`px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            selectedCategory === "all"
              ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1] font-medium"
              : "bg-[#171233]/65 border-white/[0.08] text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
          }`}
        >
          All Categories
        </button>
        {CATEGORIES.map((c) => {
          const CatIcon = c.Icon;
          const active = selectedCategory === c.id;
          return (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className={`px-3 py-1.5 rounded-full border transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                active
                  ? "bg-[#3A2148] border-[#E7A0B6]/45 text-[#F3D7A1] font-medium"
                  : "bg-[#171233]/65 border-white/[0.08] text-[#F6EFE6]/65 hover:text-[#F6EFE6]"
              }`}
            >
              <CatIcon className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
              <span>{c.label}</span>
            </button>
          );
        })}
      </div>

      {/* Map Layer & Google Maps Quick Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="inline-flex rounded-xl bg-[#171233]/85 p-1 border border-white/[0.08] gap-0.5">
          {(
            [
              { id: "google", label: "Google Maps" },
              { id: "dark", label: "Dark Pins" },
              { id: "street", label: "Street" },
              { id: "satellite", label: "Satellite" },
            ] as const
          ).map((layer) => (
            <button
              key={layer.id}
              type="button"
              onClick={() => setMapStyle(layer.id)}
              className={`px-3 py-1 rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                mapStyle === layer.id
                  ? "bg-[#3A2148] text-[#F3D7A1] font-medium"
                  : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              {layer.label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {([
            { label: "Cafes", q: "cafes" },
            { label: "Food", q: "restaurants" },
            { label: "Parks", q: "parks" },
          ] as const).map((preset) => (
            <button
              key={preset.q}
              type="button"
              onClick={() => {
                const near = myCoords
                  ? `${preset.q} near ${myCoords.lat.toFixed(5)},${myCoords.lng.toFixed(5)}`
                  : `${preset.q} near ${googleQuery}`;
                setMapStyle("google");
                setGoogleQuery(near);
                setGoogleZoom(15);
                if (viewMode === "list") setViewMode("split");
              }}
              className="px-2.5 py-1 rounded-full bg-[#171233]/75 hover:bg-[#3A2148] border border-white/[0.08] text-[#F6EFE6]/75 hover:text-[#F3D7A1] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
          <a
            href={
              myCoords
                ? `https://www.google.com/maps/search/?api=1&query=${myCoords.lat},${myCoords.lng}`
                : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(googleQuery)}`
            }
            target="_blank"
            rel="noopener noreferrer"
            className="px-2.5 py-1 rounded-full bg-[#E7A0B6]/15 hover:bg-[#E7A0B6]/25 border border-[#E7A0B6]/35 text-[#E7A0B6] inline-flex items-center gap-1"
          >
            <span>Open Google</span>
            <ExternalLink className="w-3 h-3" strokeWidth={1.7} />
          </a>
        </div>
      </div>

      {/* Main Split / Map / List Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* Map stays mounted and hides via CSS so Leaflet keeps pan/zoom state */}
        <div
          className={`rounded-[22px] overflow-hidden border border-white/[0.08] shadow-[0_24px_56px_rgba(4,2,12,0.55)] relative bg-[#0A0714] min-w-0 ${
            viewMode === "list"
              ? "hidden"
              : viewMode === "map"
              ? "lg:col-span-12 h-[480px] sm:h-[600px]"
              : "lg:col-span-7 h-[420px] sm:h-[520px] lg:h-[580px]"
          }`}
        >
          {/* Real Google Maps embed (keyless, official Google embed — shows cafes, businesses, streets & transit) */}
          {mapStyle === "google" && (
            <iframe
              key={`${googleQuery}-${googleZoom}`}
              title="Google Maps View"
              src={`https://maps.google.com/maps?q=${encodeURIComponent(googleQuery)}&z=${googleZoom}&output=embed&hl=en`}
              className="absolute inset-0 z-[1] w-full h-full min-h-[320px] border-0"
              style={{ minHeight: 320 }}
              loading="eager"
              referrerPolicy="no-referrer-when-downgrade"
              allowFullScreen
            />
          )}

          <div
            ref={mapContainerRef}
            className={`absolute inset-0 z-0 min-h-[320px] ${mapStyle === "google" ? "invisible pointer-events-none" : ""}`}
          />

          {/* Top-left quiet hint */}
          <div className="absolute top-3 left-3 z-10 px-3 py-1.5 rounded-full bg-[#0A0714]/86 backdrop-blur-sm border border-white/[0.1] text-[11px] text-[#F6EFE6]/85 pointer-events-none inline-flex items-center gap-1.5">
            <MapPin className="w-3 h-3 text-[#E7A0B6]" strokeWidth={1.8} aria-hidden="true" />
            <span>{mapStyle === "google" ? "Google Maps · switch to Dark Pins to drop" : "Click map to drop a pin"}</span>
          </div>
          {visibleSponsored.length > 0 && (
            <div className="absolute bottom-3 left-3 right-16 z-10 flex flex-wrap gap-1.5 pointer-events-none">
              {visibleSponsored.slice(0, 3).map((spot) => (
                <span key={spot.id} className="px-2.5 py-1 rounded-full bg-[#F3D7A1] text-[#0A0714] text-[10px] font-semibold">
                  Sponsored · {spot.title}{spot.promoCode ? ` · ${spot.promoCode}` : ""}
                </span>
              ))}
            </div>
          )}

          {/* Top-right explicit current-location button (zero silent tracking) */}
          <button
            type="button"
            onClick={handleLocateMe}
            disabled={isLocating}
            aria-label="Center map on my current location"
            title="Current location (explicit click only)"
            className="absolute top-3 right-3 z-10 px-3 py-1.5 rounded-full bg-[#0A0714]/86 hover:bg-[#3A2148] backdrop-blur-sm border border-white/[0.12] text-[11px] font-medium text-[#F6EFE6] inline-flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isLocating ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-[#E7A0B6]" aria-hidden="true" />
            ) : (
              <LocateFixed className="w-3.5 h-3.5 text-[#F3D7A1]" strokeWidth={1.7} aria-hidden="true" />
            )}
            <span className="hidden sm:inline">{isLocating ? "Locating..." : "My Location"}</span>
          </button>

          {/* Ephemeral notice toast */}
          {mapNotice && (
            <div className="absolute bottom-4 left-3 z-20 px-3.5 py-2 rounded-xl bg-[#171233]/95 border border-[#E7A0B6]/35 text-xs text-[#F6EFE6] shadow-lg animate-fadeIn motion-reduce:animate-none">
              {mapNotice}
            </div>
          )}

          {/* Slide-over detail card when a place is selected */}
          {activePlace && activeCat && (
            <div className="absolute inset-x-3 bottom-3 sm:inset-x-auto sm:left-3 sm:bottom-3 sm:w-[310px] z-20 rounded-2xl bg-[#171233]/95 backdrop-blur-md border border-white/[0.12] p-4 shadow-[0_20px_50px_rgba(4,2,12,0.8)] animate-slideUp motion-reduce:animate-none">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <span
                    className="text-[10px] uppercase tracking-[0.12em] font-medium"
                    style={{ color: activeCat.color }}
                  >
                    {activeCat.label} · {activePlace.status === "visited" ? "Visited" : "Wishlist"}
                  </span>
                  <h4 className="font-serif text-lg font-medium text-[#F3D7A1] leading-tight mt-0.5 truncate">
                    {activePlace.title}
                  </h4>
                  <p className="text-[11px] text-[#F6EFE6]/55 truncate mt-0.5">
                    {activePlace.locationName}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActivePlaceId(null);
                    setConfirmDeleteId(null);
                  }}
                  aria-label="Close place details"
                  className="w-7 h-7 rounded-full bg-white/[0.06] hover:bg-white/[0.12] text-[#F6EFE6]/65 hover:text-[#F6EFE6] flex items-center justify-center shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              {activePlace.notes && (
                <p className="mt-2.5 text-xs text-[#F6EFE6]/80 leading-relaxed bg-[#0A0714]/55 rounded-xl p-2.5 border border-white/[0.06]">
                  {activePlace.notes}
                </p>
              )}

              <div className="mt-3 flex items-center justify-between gap-2 text-[11px] text-[#F6EFE6]/50 hd-tnum">
                <span>
                  {activePlace.lat.toFixed(3)}, {activePlace.lng.toFixed(3)}
                </span>
                {activePlace.visitedDate && <span>Visited {activePlace.visitedDate}</span>}
                {!activePlace.visitedDate && activePlace.targetYear && <span>Target {activePlace.targetYear}</span>}
              </div>

              <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onToggleVisited(activePlace.id)}
                    className={`px-2.5 py-1.5 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer inline-flex items-center gap-1 ${
                      activePlace.status === "visited"
                        ? "bg-[#3A2148] border-[#F3D7A1]/40 text-[#F3D7A1]"
                        : "bg-[#E7A0B6] border-transparent text-[#0A0714]"
                    }`}
                  >
                    <Check className="w-3 h-3" strokeWidth={2.2} aria-hidden="true" />
                    <span>{activePlace.status === "visited" ? "Visited" : "Mark Visited"}</span>
                  </button>

                  {confirmDeleteId === activePlace.id ? (
                    <button
                      type="button"
                      onClick={() => handleConfirmDelete(activePlace.id, activePlace.title)}
                      className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[#C4786A] text-[#0A0714] cursor-pointer"
                    >
                      Confirm Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(activePlace.id)}
                      aria-label="Remove pin"
                      className="p-1.5 rounded-lg bg-white/[0.05] hover:bg-[#C4786A]/20 text-[#F6EFE6]/55 hover:text-[#C4786A] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                    </button>
                  )}
                </div>

                <a
                  href={
                    myCoords
                      ? `https://www.google.com/maps/dir/?api=1&origin=${myCoords.lat},${myCoords.lng}&destination=${activePlace.lat},${activePlace.lng}`
                      : `https://www.google.com/maps/search/?api=1&query=${activePlace.lat},${activePlace.lng}`
                  }
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[11px] text-[#F3D7A1] hover:text-[#E7A0B6] inline-flex items-center gap-1 font-medium"
                >
                  <span>Directions</span>
                  <ExternalLink className="w-3 h-3" strokeWidth={1.7} aria-hidden="true" />
                </a>
              </div>
            </div>
          )}
        </div>

        {/* Places List Panel */}
        {viewMode !== "map" && (
          <div
            className={`flex flex-col gap-2.5 overflow-y-auto max-h-[580px] pr-1 min-w-0 ${
              viewMode === "list" ? "lg:col-span-12" : "lg:col-span-5"
            }`}
          >
            {filteredPlaces.length === 0 ? (
              <div className="rounded-[22px] bg-[#171233]/72 border border-white/[0.08] p-8 text-center space-y-3">
                <div className="mx-auto w-11 h-11 rounded-2xl bg-[#3A2148]/60 border border-white/[0.08] flex items-center justify-center text-[#F3D7A1]">
                  <MapPin className="w-5 h-5" strokeWidth={1.6} aria-hidden="true" />
                </div>
                <h4 className="font-serif text-lg font-medium text-[#F3D7A1]">
                  No places pinned yet
                </h4>
                <p className="text-xs text-[#F6EFE6]/55 max-w-xs mx-auto leading-relaxed">
                  Search a city above or tap anywhere on the map to begin your shared travel &amp; memory list.
                </p>
                <button
                  type="button"
                  onClick={openBlankModal}
                  className="mt-1 px-4 py-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold hover:brightness-105 transition-[filter] cursor-pointer"
                >
                  Pin First Destination
                </button>
              </div>
            ) : (
              filteredPlaces.map((place) => {
                const cat = getCategoryMeta(place.category);
                const CatIcon = cat.Icon;
                const isVisited = place.status === "visited";
                const isSelected = activePlace?.id === place.id;
                const isConfirming = confirmDeleteId === place.id;

                return (
                  <div
                    key={place.id}
                    onClick={() => handleFlyToPlace(place)}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleFlyToPlace(place);
                      }
                    }}
                    className={`rounded-2xl p-4 border transition-[background-color,border-color,transform] duration-150 cursor-pointer cv-auto ${
                      isSelected
                        ? "bg-[#3A2148]/55 border-[#E7A0B6]/50"
                        : "bg-[#171233]/75 hover:bg-[#171233]/95 border-white/[0.08] hover:border-white/[0.16]"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border"
                          style={{
                            backgroundColor: `${cat.color}1C`,
                            borderColor: `${cat.color}44`,
                            color: cat.color,
                          }}
                        >
                          <CatIcon className="w-4 h-4" strokeWidth={1.7} aria-hidden="true" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="font-medium text-[#F6EFE6] text-sm flex items-center gap-2 flex-wrap">
                            <span className="truncate">{place.title}</span>
                            {isVisited && (
                              <span className="text-[10px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-full bg-[#3A2148]/80 text-[#F3D7A1] border border-[#F3D7A1]/25">
                                Visited
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-[#F6EFE6]/50 truncate mt-0.5">
                            {place.locationName}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onToggleVisited(place.id);
                          }}
                          aria-label={isVisited ? "Move to wishlist" : "Mark as visited"}
                          className={`px-2.5 py-1 rounded-lg text-[11px] font-medium border transition-colors cursor-pointer ${
                            isVisited
                              ? "bg-[#3A2148]/70 border-[#F3D7A1]/35 text-[#F3D7A1]"
                              : "bg-white/[0.05] border-white/[0.1] text-[#F6EFE6]/70 hover:text-[#F6EFE6]"
                          }`}
                        >
                          {isVisited ? "Visited" : "Wishlist"}
                        </button>
                        {isConfirming ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleConfirmDelete(place.id, place.title);
                            }}
                            className="px-2 py-1 rounded-lg text-[11px] font-semibold bg-[#C4786A] text-[#0A0714] cursor-pointer"
                          >
                            Remove
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeleteId(place.id);
                            }}
                            aria-label={`Remove ${place.title}`}
                            className="p-1.5 rounded-lg text-[#F6EFE6]/40 hover:text-[#C4786A] hover:bg-[#C4786A]/15 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" strokeWidth={1.6} aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>

                    {place.notes && (
                      <p className="text-xs text-[#F6EFE6]/75 bg-[#0A0714]/45 rounded-xl px-3 py-2 mt-2.5 border border-white/[0.06] leading-relaxed">
                        {place.notes}
                      </p>
                    )}

                    <div className="flex items-center justify-between mt-3 pt-2.5 border-t border-white/[0.06] text-[11px] text-[#F6EFE6]/45 hd-tnum">
                      <div className="flex items-center gap-3">
                        {place.rating ? (
                          <span className="inline-flex items-center gap-0.5 text-[#E7A0B6]" aria-label={`${place.rating} out of 5`}>
                            {Array.from({ length: place.rating }).map((_, i) => (
                              <Heart key={i} className="w-3 h-3 fill-[#E7A0B6]" strokeWidth={1.5} aria-hidden="true" />
                            ))}
                          </span>
                        ) : null}
                        {place.visitedDate && <span>{place.visitedDate}</span>}
                        {!place.visitedDate && place.targetYear && <span>Target {place.targetYear}</span>}
                      </div>

                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${place.lat},${place.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={(e) => e.stopPropagation()}
                        className="text-[#F3D7A1] hover:text-[#E7A0B6] inline-flex items-center gap-1 font-medium"
                      >
                        <span>Maps</span>
                        <ExternalLink className="w-3 h-3" strokeWidth={1.7} aria-hidden="true" />
                      </a>
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}
      </div>

      {/* Candlelight Add Pin Modal */}
      {isAddModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="hlubia-add-pin-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0A0714]/82 backdrop-blur-sm animate-fadeIn motion-reduce:animate-none"
          onClick={() => setIsAddModalOpen(false)}
        >
          <div
            className="rounded-[24px] bg-[#171233] border border-white/[0.1] p-5 sm:p-6 w-full max-w-lg shadow-[0_32px_80px_rgba(4,2,12,0.85)] animate-slideUp motion-reduce:animate-none max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3.5 border-b border-white/[0.08]">
              <h3
                id="hlubia-add-pin-title"
                className="font-serif text-xl font-medium text-[#F3D7A1] flex items-center gap-2"
              >
                <MapPin className="w-4.5 h-4.5 text-[#E7A0B6]" strokeWidth={1.7} aria-hidden="true" />
                <span>Pin a Destination</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                aria-label="Close modal"
                className="w-8 h-8 rounded-full bg-white/[0.05] hover:bg-white/[0.12] text-[#F6EFE6]/70 hover:text-[#F6EFE6] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleSaveNewPlace} className="flex flex-col gap-4 mt-4">
              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                  Place Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Phewa Lake, Kyoto Bamboo Grove"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0714]/70 border border-white/[0.1] text-[#F6EFE6] text-sm focus:outline-none focus:border-[#E7A0B6]/60"
                />
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                  City or Neighborhood
                </label>
                <input
                  type="text"
                  placeholder="e.g. Pokhara, Nepal"
                  value={newLocationName}
                  onChange={(e) => setNewLocationName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0714]/70 border border-white/[0.1] text-[#F6EFE6] text-sm focus:outline-none focus:border-[#E7A0B6]/60"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                    Category
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value as CategoryId)}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0A0714]/80 border border-white/[0.1] text-[#F6EFE6] text-sm"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                    Status
                  </label>
                  <select
                    value={newStatus}
                    onChange={(e) => setNewStatus(e.target.value as "wishlist" | "visited")}
                    className="w-full px-3 py-2.5 rounded-xl bg-[#0A0714]/80 border border-white/[0.1] text-[#F6EFE6] text-sm"
                  >
                    <option value="wishlist">Wishlist</option>
                    <option value="visited">Visited</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                    {newStatus === "visited" ? "Visited Date" : "Target Season"}
                  </label>
                  {newStatus === "visited" ? (
                    <input
                      type="date"
                      value={newVisitedDate}
                      onChange={(e) => setNewVisitedDate(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#0A0714]/70 border border-white/[0.1] text-[#F6EFE6] text-sm"
                    />
                  ) : (
                    <input
                      type="text"
                      placeholder="e.g. Autumn 2027"
                      value={newTargetYear}
                      onChange={(e) => setNewTargetYear(e.target.value)}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#0A0714]/70 border border-white/[0.1] text-[#F6EFE6] text-sm"
                    />
                  )}
                </div>

                <div>
                  <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                    Priority
                  </label>
                  <div className="flex items-center gap-1 h-[42px] px-3 rounded-xl bg-[#0A0714]/70 border border-white/[0.1]">
                    {[1, 2, 3, 4, 5].map((value) => (
                      <button
                        key={value}
                        type="button"
                        onClick={() => setNewRating(value)}
                        aria-label={`Rate ${value} out of 5`}
                        className="p-0.5 cursor-pointer"
                      >
                        <Heart
                          className={`w-4 h-4 transition-colors ${
                            value <= newRating ? "text-[#E7A0B6] fill-[#E7A0B6]" : "text-[#F6EFE6]/25"
                          }`}
                          strokeWidth={1.6}
                          aria-hidden="true"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="text-[11px] uppercase tracking-[0.1em] text-[#F6EFE6]/55 block mb-1.5">
                  Notes
                </label>
                <textarea
                  rows={3}
                  placeholder="Why this spot matters, what to try, or a memory from the day..."
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#0A0714]/70 border border-white/[0.1] text-[#F6EFE6] text-sm focus:outline-none focus:border-[#E7A0B6]/60 resize-none"
                />
              </div>

              <div className="text-[11px] text-[#F6EFE6]/45 bg-[#0A0714]/55 px-3 py-2 rounded-xl border border-white/[0.06] flex items-center justify-between hd-tnum">
                <span>Lat {newLat.toFixed(4)}</span>
                <span>Lng {newLng.toFixed(4)}</span>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="px-4 py-2 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] text-[#F6EFE6]/80 text-xs sm:text-sm font-medium transition-colors cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 rounded-xl bg-[#E7A0B6] text-[#0A0714] text-xs sm:text-sm font-semibold hover:brightness-105 active:scale-[0.985] transition-[transform,filter] cursor-pointer"
                >
                  Save Pin
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
