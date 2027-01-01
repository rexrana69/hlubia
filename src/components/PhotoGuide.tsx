"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Download,
  Eye,
  EyeOff,
  FlipHorizontal2,
  Grid,
  Pause,
  Play,
  RefreshCw,
  Shuffle,
  Sparkles,
  BookOpen,
} from "lucide-react";
import { toast } from "@/components/LuxDialogs";

type PoseCategory = "face" | "hands" | "angle" | "full-body";

interface PoseItem {
  id: string;
  name: string;
  prompt: string;
  how: string;
  cat: PoseCategory;
  paths: React.ReactNode;
}

const POSES: PoseItem[] = [
  {
    id: "01",
    name: "Soft Smile",
    prompt: "Chin down, eyes up",
    how: "Head tilted slightly down, eyes lifted to the lens, shoulders relaxed. Easiest opener.",
    cat: "face",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M120 300 C130 330 170 330 180 300" className="pg-dash" />
      </>
    ),
  },
  {
    id: "02",
    name: "Over-the-Shoulder",
    prompt: "Turn, then look back",
    how: "Body angled 45 degrees, head turned back toward the camera.",
    cat: "angle",
    paths: (
      <>
        <circle cx="168" cy="205" r="50" className="pg-dash" />
        <path d="M168 255 C120 262 88 300 80 360 L72 470" className="pg-dash" />
        <path d="M168 255 C205 262 232 300 238 360 L244 470" className="pg-dash" />
        <path d="M118 250 C140 240 160 240 180 250" className="pg-dash" />
      </>
    ),
  },
  {
    id: "03",
    name: "Hand on Cheek",
    prompt: "Rest your cheek on your hand",
    how: "One hand raised, knuckles soft against the cheek, elbow low.",
    cat: "hands",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M196 250 C214 240 222 220 214 200 C208 186 196 190 196 204" className="pg-dash" />
      </>
    ),
  },
  {
    id: "04",
    name: "Look Away",
    prompt: "Look off to the side",
    how: "Eyes and chin turned slightly to one side for a natural candid frame.",
    cat: "angle",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M176 200 L196 196" className="pg-dash" />
        <path d="M176 220 L196 224" className="pg-dash" />
      </>
    ),
  },
  {
    id: "05",
    name: "Peace Sign",
    prompt: "Two fingers, near your eye",
    how: "Small V beside the eye with your elbow tucked naturally.",
    cat: "hands",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M196 196 L206 168" className="pg-dash" />
        <path d="M206 196 L220 170" className="pg-dash" />
      </>
    ),
  },
  {
    id: "06",
    name: "Hair Tuck",
    prompt: "Tuck your hair back",
    how: "One hand at the temple mid-motion — gives your hands something natural to do.",
    cat: "hands",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M104 196 C96 180 104 164 120 160" className="pg-dash" />
      </>
    ),
  },
  {
    id: "07",
    name: "High Angle",
    prompt: "Lift the phone, look up",
    how: "Phone slightly above eye level, chin lifted softly.",
    cat: "angle",
    paths: (
      <>
        <circle cx="150" cy="180" r="50" className="pg-dash" />
        <path d="M150 230 C112 230 82 266 74 324 L64 430" className="pg-dash" />
        <path d="M150 230 C188 230 218 266 226 324 L236 430" className="pg-dash" />
        <path d="M120 268 C130 296 170 296 180 268" className="pg-dash" />
      </>
    ),
  },
  {
    id: "08",
    name: "Half Turn",
    prompt: "Turn sideways, smile back",
    how: "Profile shoulders, face turned warmly toward the lens.",
    cat: "angle",
    paths: (
      <>
        <circle cx="150" cy="210" r="50" className="pg-dash" />
        <path d="M150 260 C128 262 112 300 108 360 L104 470" className="pg-dash" />
        <path d="M150 260 C172 262 188 300 192 360 L196 470" className="pg-dash" />
        <path d="M150 260 L150 470" className="pg-dash" />
      </>
    ),
  },
  {
    id: "09",
    name: "Step Back",
    prompt: "Step back, show your fit",
    how: "Full-body framing with room above head and feet visible.",
    cat: "full-body",
    paths: (
      <>
        <circle cx="150" cy="150" r="34" className="pg-dash" />
        <path d="M150 184 C120 184 100 210 96 250 L92 330" className="pg-dash" />
        <path d="M150 184 C180 184 200 210 204 250 L208 330" className="pg-dash" />
        <path d="M120 330 L112 470" className="pg-dash" />
        <path d="M180 330 L188 470" className="pg-dash" />
        <path d="M112 470 L100 500" className="pg-dash" />
        <path d="M188 470 L200 500" className="pg-dash" />
      </>
    ),
  },
  {
    id: "10",
    name: "Laugh It Off",
    prompt: "Laugh at the camera",
    how: "Real laugh, eyes soft, head tipped slightly back.",
    cat: "face",
    paths: (
      <>
        <circle cx="150" cy="200" r="52" className="pg-dash" />
        <path d="M150 252 C110 252 78 290 70 350 L60 460" className="pg-dash" />
        <path d="M150 252 C190 252 222 290 230 350 L240 460" className="pg-dash" />
        <path d="M128 222 C140 240 160 240 172 222" className="pg-dash" />
      </>
    ),
  },
  {
    id: "11",
    name: "Frame Your Face",
    prompt: "Make a frame with your hands",
    how: "Both hands form loose brackets beside your cheeks.",
    cat: "hands",
    paths: (
      <>
        <circle cx="150" cy="210" r="52" className="pg-dash" />
        <path d="M150 262 C110 262 78 300 70 360 L60 470" className="pg-dash" />
        <path d="M150 262 C190 262 222 300 230 360 L240 470" className="pg-dash" />
        <path d="M96 190 L96 250 L120 250" className="pg-dash" />
        <path d="M204 190 L204 250 L180 250" className="pg-dash" />
      </>
    ),
  },
  {
    id: "12",
    name: "Chin on Fist",
    prompt: "Chin on your fist, look up",
    how: "Fist resting lightly under the chin, eyes lifted.",
    cat: "face",
    paths: (
      <>
        <circle cx="150" cy="200" r="52" className="pg-dash" />
        <path d="M150 252 C110 252 78 290 70 350 L60 460" className="pg-dash" />
        <path d="M150 252 C190 252 222 290 230 350 L240 460" className="pg-dash" />
        <path d="M150 300 L150 360" className="pg-dash" />
        <path d="M128 300 L172 300" className="pg-dash" />
      </>
    ),
  },
];

type GridId =
  | "none"
  | "thirds"
  | "diagonal"
  | "radiating"
  | "horizontal"
  | "pyramid"
  | "circular"
  | "side_v"
  | "quadrant"
  | "split"
  | "cross"
  | "centered"
  | "v_thirds"
  | "golden"
  | "inverted_y"
  | "diamond"
  | "h_thirds";

const COMP_GRIDS: { id: Exclude<GridId, "none">; label: string; tip: string }[] = [
  { id: "thirds", label: "Rule of thirds", tip: "Place eyes or subject on the 4 intersecting power points." },
  { id: "diagonal", label: "Diagonal", tip: "Run stairs, walls, or gaze corner-to-corner for motion." },
  { id: "radiating", label: "Radiating", tip: "Aim hallways, roads, or arches toward one center point." },
  { id: "horizontal", label: "Horizontal line", tip: "Anchor the horizon clean and level across the frame." },
  { id: "pyramid", label: "Pyramid", tip: "Wide base, peak at top — timeless for temples and couples." },
  { id: "circular", label: "Circular", tip: "Frame subjects inside arches, spiral stairs, or rings." },
  { id: "side_v", label: "Side V", tip: "Open left/right space converging onto a distant subject." },
  { id: "quadrant", label: "Quadrant", tip: "Place the subject in one clean window or corner block." },
  { id: "split", label: "Split screen", tip: "Divide 50/50 for contrast, reflections, or duo shots." },
  { id: "cross", label: "Cross", tip: "Symmetrical X guides for bridges, roofs, and architecture." },
  { id: "centered", label: "Centered", tip: "Dead-center stillness for trees, doors, and calm portraits." },
  { id: "v_thirds", label: "Vertical thirds", tip: "Isolate a standing person in one vertical column." },
  { id: "golden", label: "Golden ratio", tip: "Curved Fibonacci spiral pulls the eye smoothly inward." },
  { id: "inverted_y", label: "Inverted Y", tip: "Ridgelines or roads splitting down from a peak behind you." },
  { id: "diamond", label: "Diamond", tip: "Shoot upward between buildings or framed canopies." },
  { id: "h_thirds", label: "Horizontal thirds", tip: "Stack foreground, subject, and sky in 3 clean bands." },
];

function GridOverlaySvg({ id, className = "" }: { id: GridId; className?: string }) {
  if (id === "none") return null;
  const stroke = "rgba(231, 160, 182, 0.72)";
  const sw = 1.4;
  return (
    <svg
      viewBox="0 0 120 90"
      preserveAspectRatio="none"
      className={className}
      aria-hidden="true"
    >
      {id === "thirds" && (
        <>
          <line x1="40" y1="0" x2="40" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="80" y1="0" x2="80" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="30" x2="120" y2="30" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="60" x2="120" y2="60" stroke={stroke} strokeWidth={sw} />
          <circle cx="40" cy="30" r="2.2" fill="#F3D7A1" />
          <circle cx="80" cy="30" r="2.2" fill="#F3D7A1" />
          <circle cx="40" cy="60" r="2.2" fill="#F3D7A1" />
          <circle cx="80" cy="60" r="2.2" fill="#F3D7A1" />
        </>
      )}
      {id === "diagonal" && <line x1="0" y1="0" x2="120" y2="90" stroke={stroke} strokeWidth={sw} />}
      {id === "radiating" && (
        <>
          <line x1="0" y1="0" x2="120" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="120" y1="0" x2="0" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="60" y1="0" x2="60" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="45" x2="120" y2="45" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "horizontal" && <line x1="0" y1="45" x2="120" y2="45" stroke={stroke} strokeWidth={sw} />}
      {id === "pyramid" && <polygon points="60,6 6,84 114,84" fill="none" stroke={stroke} strokeWidth={sw} />}
      {id === "circular" && <circle cx="60" cy="45" r="30" fill="none" stroke={stroke} strokeWidth={sw} />}
      {id === "side_v" && <polyline points="0,8 118,45 0,82" fill="none" stroke={stroke} strokeWidth={sw} />}
      {id === "quadrant" && (
        <>
          <line x1="72" y1="0" x2="72" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="54" x2="72" y2="54" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "split" && <line x1="60" y1="0" x2="60" y2="90" stroke={stroke} strokeWidth={sw} />}
      {id === "cross" && (
        <>
          <line x1="0" y1="0" x2="120" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="120" y1="0" x2="0" y2="90" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "centered" && (
        <>
          <line x1="60" y1="0" x2="60" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="45" x2="120" y2="45" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "v_thirds" && (
        <>
          <line x1="40" y1="0" x2="40" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="80" y1="0" x2="80" y2="90" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "golden" && (
        <>
          <rect x="4" y="4" width="112" height="82" fill="none" stroke={stroke} strokeWidth={sw * 0.8} />
          <line x1="74" y1="4" x2="74" y2="86" stroke={stroke} strokeWidth={sw * 0.8} />
          <line x1="74" y1="52" x2="116" y2="52" stroke={stroke} strokeWidth={sw * 0.8} />
          <path d="M4,86 Q4,4 74,4 Q116,4 116,52 Q116,86 74,86 Q60,86 60,68 Q60,52 74,52" fill="none" stroke="#F3D7A1" strokeWidth={sw * 1.15} />
        </>
      )}
      {id === "inverted_y" && (
        <>
          <line x1="60" y1="0" x2="60" y2="45" stroke={stroke} strokeWidth={sw} />
          <line x1="60" y1="45" x2="0" y2="90" stroke={stroke} strokeWidth={sw} />
          <line x1="60" y1="45" x2="120" y2="90" stroke={stroke} strokeWidth={sw} />
        </>
      )}
      {id === "diamond" && <polygon points="60,8 106,45 60,82 14,45" fill="none" stroke={stroke} strokeWidth={sw} />}
      {id === "h_thirds" && (
        <>
          <line x1="0" y1="30" x2="120" y2="30" stroke={stroke} strokeWidth={sw} />
          <line x1="0" y1="60" x2="120" y2="60" stroke={stroke} strokeWidth={sw} />
        </>
      )}
    </svg>
  );
}

const COMP_RULES_15: { num: string; title: string; tip: string; grid: GridId }[] = [
  { num: "01", title: "Rule of Thirds", tip: "Put eyes or subject at the intersecting points, never cramped at the edge.", grid: "thirds" },
  { num: "02", title: "Leading Lines", tip: "Use roads, railings, or halls to pull the viewer straight to your subject.", grid: "radiating" },
  { num: "03", title: "Symmetry", tip: "Stand centered in front of balanced architecture or water reflections.", grid: "centered" },
  { num: "04", title: "Frame Within Frame", tip: "Shoot through doorways, arches, windows, or hands to isolate the person.", grid: "quadrant" },
  { num: "05", title: "Negative Space", tip: "Leave calm empty sky or wall around a small subject for quiet luxury.", grid: "horizontal" },
  { num: "06", title: "Fill the Frame", tip: "Step closer so emotion, eyes, or texture own the whole rectangle.", grid: "circular" },
  { num: "07", title: "Depth (3 Layers)", tip: "Include a foreground object, midground subject, and distant background.", grid: "h_thirds" },
  { num: "08", title: "Diagonal Composition", tip: "Tilt along stairs or railings to add energy and movement.", grid: "diagonal" },
  { num: "09", title: "Patterns & Repetition", tip: "Repeat windows or arches — one lit or colored spot breaks the grid.", grid: "thirds" },
  { num: "10", title: "Foreground Interest", tip: "Blur flowers, a cup, or railing near the lens to add instant depth.", grid: "h_thirds" },
  { num: "11", title: "Balance", tip: "Pair a large subject on one side with a smaller visual counterweight.", grid: "split" },
  { num: "12", title: "Triangle Composition", tip: "Group couples or poses into a soft triangle for grounded stability.", grid: "pyramid" },
  { num: "13", title: "Golden Ratio", tip: "Follow the spiral curve for staircases, portraits, and close-ups.", grid: "golden" },
  { num: "14", title: "Figure to Ground", tip: "Place a bright face against dark background (or dark silhouette on bright sky).", grid: "v_thirds" },
  { num: "15", title: "Layering", tip: "Shoot hills, mist, or city lights in receding planes of tone.", grid: "h_thirds" },
];

const LS_POSE_BAG = "hlubia_pose_bag_v1";

function shuffleArray(arr: number[]): number[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function buildBalancedBag(lastIdx: number): number[] {
  const idxs = shuffleArray(POSES.map((_, i) => i));
  if (idxs[0] === lastIdx && idxs.length > 1) {
    [idxs[0], idxs[1]] = [idxs[1], idxs[0]];
  }
  for (let i = 1; i < idxs.length; i++) {
    if (POSES[idxs[i]].cat === POSES[idxs[i - 1]].cat) {
      for (let k = i + 1; k < idxs.length; k++) {
        if (POSES[idxs[k]].cat !== POSES[idxs[i - 1]].cat) {
          [idxs[i], idxs[k]] = [idxs[k], idxs[i]];
          break;
        }
      }
    }
  }
  return idxs;
}

export default function PhotoGuide() {
  const [subTab, setSubTab] = useState<"camera" | "grids" | "rules">("camera");
  const [gridId, setGridId] = useState<GridId>("thirds");
  const [showPoseOverlay, setShowPoseOverlay] = useState(true);
  const [autoRotate, setAutoRotate] = useState(false);
  const [idlePulse, setIdlePulse] = useState(false);
  const [facing, setFacing] = useState<"user" | "environment">("user");
  const [cameraOn, setCameraOn] = useState(false);
  const [cameraErr, setCameraErr] = useState("");
  const [capturedUrl, setCapturedUrl] = useState<string | null>(null);

  const [poseIdx, setPoseIdx] = useState<number>(0);
  const [upcoming, setUpcoming] = useState<number[]>([1, 2, 3]);
  const bagRef = useRef<number[]>([]);
  const lastIdxRef = useRef<number>(0);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const idleTimerRef = useRef<number | null>(null);

  const persistBag = useCallback((nextBag: number[], last: number) => {
    try {
      localStorage.setItem(LS_POSE_BAG, JSON.stringify({ bag: nextBag, last }));
    } catch {}
  }, []);

  const resetIdlePulse = useCallback(() => {
    setIdlePulse(false);
    if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    idleTimerRef.current = window.setTimeout(() => setIdlePulse(true), 4000);
  }, []);

  const drawNextPose = useCallback(() => {
    let bag = bagRef.current;
    if (bag.length === 0) bag = buildBalancedBag(lastIdxRef.current);
    const next = bag[0];
    const rest = bag.slice(1);
    bagRef.current = rest;
    lastIdxRef.current = next;
    setPoseIdx(next);
    const preview = rest.length >= 3 ? rest.slice(0, 3) : [...rest, ...buildBalancedBag(next)].slice(0, 3);
    setUpcoming(preview);
    persistBag(rest, next);
    resetIdlePulse();
  }, [persistBag, resetIdlePulse]);

  const jumpToPose = useCallback(
    (idx: number) => {
      const rest = bagRef.current.filter((x) => x !== idx);
      bagRef.current = rest;
      lastIdxRef.current = idx;
      setPoseIdx(idx);
      const preview = rest.length >= 3 ? rest.slice(0, 3) : [...rest, ...buildBalancedBag(idx)].slice(0, 3);
      setUpcoming(preview);
      persistBag(rest, idx);
      resetIdlePulse();
    },
    [persistBag, resetIdlePulse]
  );

  // Hydrate shuffle bag from localStorage after mount
  useEffect(() => {
    const t = window.setTimeout(() => {
      try {
        const raw = localStorage.getItem(LS_POSE_BAG);
        if (raw) {
          const parsed = JSON.parse(raw) as { bag?: number[]; last?: number };
          const validBag = Array.isArray(parsed.bag)
            ? parsed.bag.filter((n) => Number.isInteger(n) && n >= 0 && n < POSES.length)
            : [];
          const last = typeof parsed.last === "number" && parsed.last >= 0 && parsed.last < POSES.length ? parsed.last : -1;
          lastIdxRef.current = last;
          bagRef.current = validBag.length ? validBag : buildBalancedBag(last);
        } else {
          bagRef.current = buildBalancedBag(-1);
        }
      } catch {
        bagRef.current = buildBalancedBag(-1);
      }
      drawNextPose();
    }, 0);
    return () => {
      window.clearTimeout(t);
      if (idleTimerRef.current) window.clearTimeout(idleTimerRef.current);
    };
  }, [drawNextPose]);

  useEffect(() => {
    if (!autoRotate || subTab !== "camera") return;
    const id = window.setInterval(drawNextPose, 5000);
    return () => window.clearInterval(id);
  }, [autoRotate, subTab, drawNextPose]);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    setCameraOn(false);
  }, []);

  const startCamera = useCallback(
    async (mode: "user" | "environment") => {
      stopCamera();
      setCameraErr("");
      setCapturedUrl(null);
      if (typeof navigator === "undefined" || !navigator.mediaDevices?.getUserMedia) {
        setCameraErr("Camera API unavailable in this browser. Pose outlines & grids still work as reference.");
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: mode, width: { ideal: 1280 }, height: { ideal: 1600 } },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraOn(true);
      } catch {
        setCameraErr("Camera permission blocked or unavailable — showing guide preview instead.");
      }
    },
    [stopCamera]
  );

  useEffect(() => () => stopCamera(), [stopCamera]);

  const captureShot = () => {
    const video = videoRef.current;
    if (!video || !cameraOn || !video.videoWidth) {
      toast("Turn on the camera first to snap a photo.", "warn");
      return;
    }
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    if (facing === "user") {
      ctx.translate(canvas.width, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL("image/jpeg", 0.92);
    setCapturedUrl(dataUrl);
    drawNextPose();
    toast("Shot captured — ready to save.");
  };

  const downloadShot = () => {
    if (!capturedUrl) return;
    const a = document.createElement("a");
    a.href = capturedUrl;
    a.download = `hlubia-selfie-${POSES[poseIdx].id}.jpg`;
    a.click();
  };

  const activePose = POSES[poseIdx];

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-serif text-2xl text-[#F3D7A1] flex items-center gap-2">
            <Camera className="w-5 h-5 text-[#E7A0B6]" strokeWidth={1.6} />
            Photo &amp; Selfie Guide
          </h2>
          <p className="text-xs text-[#F6EFE6]/60 mt-0.5">
            12 selfie pose outlines, 16 framing grids, and 15 composition rules.
          </p>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-[#0A0714]/60 border border-white/[0.08] text-xs gap-1">
          {([
            { id: "camera", label: "Selfie Cam", Icon: Camera },
            { id: "grids", label: "16 Grids", Icon: Grid },
            { id: "rules", label: "15 Rules", Icon: BookOpen },
          ] as const).map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3 py-1.5 rounded-lg inline-flex items-center gap-1.5 transition cursor-pointer ${
                subTab === id ? "bg-[#3A2148] text-[#F3D7A1] font-medium" : "text-[#F6EFE6]/60 hover:text-[#F6EFE6]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" strokeWidth={1.6} />
              {label}
            </button>
          ))}
        </div>
      </div>

      {subTab === "camera" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Viewfinder */}
          <div className="lg:col-span-6 flex flex-col items-center">
            <div className="relative w-full max-w-[340px] aspect-[9/16] rounded-[30px] overflow-hidden bg-[#0A0714] border border-white/[0.12] shadow-[0_24px_56px_rgba(4,2,12,0.72)]">
              {/* Background fallback preview when camera is off */}
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/wallpapers/hlubia_wall_two_chairs.png"
                alt=""
                className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
                  cameraOn || capturedUrl ? "opacity-0" : "opacity-35"
                }`}
              />

              <video
                ref={videoRef}
                playsInline
                muted
                className={`absolute inset-0 w-full h-full object-cover ${facing === "user" ? "-scale-x-100" : ""} ${
                  cameraOn && !capturedUrl ? "opacity-100" : "opacity-0"
                }`}
              />

              {capturedUrl && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={capturedUrl} alt="Captured selfie" className="absolute inset-0 w-full h-full object-cover" />
              )}

              {/* Composition grid overlay */}
              {!capturedUrl && (
                <GridOverlaySvg id={gridId} className="absolute inset-0 w-full h-full pointer-events-none opacity-80" />
              )}

              {/* Selfie pose SVG outline */}
              {showPoseOverlay && !capturedUrl && (
                <svg
                  viewBox="0 0 300 650"
                  preserveAspectRatio="xMidYMid meet"
                  className="absolute inset-0 w-full h-full pointer-events-none pg-pose-svg"
                  aria-hidden="true"
                >
                  {activePose.paths}
                </svg>
              )}

              {/* Prompt chip */}
              {!capturedUrl && (
                <div
                  aria-live="polite"
                  className={`absolute top-4 left-1/2 -translate-x-1/2 max-w-[86%] px-3.5 py-1.5 rounded-full bg-[#0A0714]/84 border border-[#F3D7A1]/40 text-[#F3D7A1] text-xs font-medium whitespace-nowrap backdrop-blur-sm ${
                    idlePulse ? "pg-pulse" : ""
                  }`}
                >
                  {activePose.prompt}
                </div>
              )}

              {/* Pose label */}
              {!capturedUrl && (
                <div className="absolute bottom-[98px] left-1/2 -translate-x-1/2 text-[10px] tracking-[0.16em] uppercase text-[#F6EFE6]/75 bg-[#0A0714]/70 px-2.5 py-0.5 rounded-full whitespace-nowrap">
                  Pose {activePose.id} · {activePose.name}
                </div>
              )}

              {/* Next 3 pose thumbnails */}
              {!capturedUrl && (
                <div className="absolute right-3 bottom-[106px] flex flex-col gap-1.5">
                  {upcoming.map((idx) => (
                    <button
                      key={POSES[idx].id}
                      type="button"
                      onClick={() => jumpToPose(idx)}
                      title={POSES[idx].name}
                      className="w-8 h-10 rounded-lg bg-[#171233]/85 border border-white/[0.14] hover:border-[#F3D7A1] text-[10px] font-medium text-[#F3D7A1] transition cursor-pointer"
                    >
                      {POSES[idx].id}
                    </button>
                  ))}
                </div>
              )}

              {/* Bottom shutter bar */}
              <div className="absolute inset-x-0 bottom-0 p-4 pb-5 bg-gradient-to-t from-[#0A0714]/92 via-[#0A0714]/65 to-transparent flex items-center justify-between gap-2">
                {capturedUrl ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCapturedUrl(null)}
                      className="px-3.5 py-2 rounded-full bg-[#171233] border border-white/[0.12] text-xs text-[#F6EFE6] cursor-pointer"
                    >
                      Retake
                    </button>
                    <button
                      type="button"
                      onClick={downloadShot}
                      className="px-4 py-2 rounded-full bg-[#E7A0B6] text-[#0A0714] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Save Photo
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={drawNextPose}
                      aria-label="Shuffle pose"
                      className="w-10 h-10 rounded-full bg-[#171233]/88 border border-white/[0.12] text-[#F3D7A1] flex items-center justify-center hover:border-[#F3D7A1] cursor-pointer"
                    >
                      <Shuffle className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                    <button
                      type="button"
                      onClick={cameraOn ? captureShot : () => void startCamera(facing)}
                      aria-label={cameraOn ? "Take photo" : "Start camera"}
                      className="w-14 h-14 rounded-full border-2 border-[#F6EFE6] bg-[#E7A0B6] text-[#0A0714] flex items-center justify-center shadow-lg active:scale-95 transition cursor-pointer"
                    >
                      <Camera className="w-5 h-5" strokeWidth={1.9} />
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = facing === "user" ? "environment" : "user";
                        setFacing(next);
                        if (cameraOn) void startCamera(next);
                      }}
                      aria-label="Flip camera"
                      className="w-10 h-10 rounded-full bg-[#171233]/88 border border-white/[0.12] text-[#F3D7A1] flex items-center justify-center hover:border-[#F3D7A1] cursor-pointer"
                    >
                      <FlipHorizontal2 className="w-4 h-4" strokeWidth={1.6} />
                    </button>
                  </>
                )}
              </div>
            </div>

            {cameraErr && (
              <p className="text-[11px] text-[#C4786A] mt-2 text-center max-w-xs">{cameraErr}</p>
            )}
          </div>

          {/* Controls & current pose instructions */}
          <div className="lg:col-span-6 space-y-3">
            <div className="rounded-2xl bg-[#0A0714]/50 border border-white/[0.08] p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => (cameraOn ? stopCamera() : void startCamera(facing))}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer ${
                    cameraOn
                      ? "bg-[#C4786A]/25 border border-[#C4786A]/50 text-[#F6EFE6]"
                      : "bg-[#E7A0B6] text-[#0A0714]"
                  }`}
                >
                  {cameraOn ? <CameraOff className="w-3.5 h-3.5" /> : <Camera className="w-3.5 h-3.5" />}
                  {cameraOn ? "Stop Camera" : "Start Camera"}
                </button>
                <button
                  type="button"
                  onClick={() => setShowPoseOverlay((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-[#F6EFE6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {showPoseOverlay ? <Eye className="w-3.5 h-3.5 text-[#F3D7A1]" /> : <EyeOff className="w-3.5 h-3.5" />}
                  Outline {showPoseOverlay ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={() => setAutoRotate((v) => !v)}
                  className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-[#F6EFE6] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {autoRotate ? <Pause className="w-3.5 h-3.5 text-[#E7A0B6]" /> : <Play className="w-3.5 h-3.5 text-[#F3D7A1]" />}
                  Auto {autoRotate ? "ON" : "OFF"}
                </button>
                <button
                  type="button"
                  onClick={drawNextPose}
                  className="px-3 py-2 rounded-xl bg-white/[0.05] border border-white/[0.08] text-xs text-[#F3D7A1] inline-flex items-center gap-1.5 cursor-pointer"
                >
                  <RefreshCw className="w-3.5 h-3.5" /> Next
                </button>
              </div>

              <div>
                <div className="text-[10px] uppercase tracking-[0.14em] text-[#E7A0B6]">
                  Active Pose · {activePose.cat}
                </div>
                <div className="font-serif text-xl text-[#F3D7A1] mt-0.5">{activePose.name}</div>
                <p className="text-xs text-[#F6EFE6]/75 mt-1">{activePose.how}</p>
              </div>

              <div>
                <label htmlFor="pg-grid-sel" className="text-[11px] text-[#F6EFE6]/60 block mb-1">
                  Live Grid Overlay
                </label>
                <select
                  id="pg-grid-sel"
                  value={gridId}
                  onChange={(e) => setGridId(e.target.value as GridId)}
                  className="glass-input w-full px-3 py-2 text-xs"
                >
                  <option value="none" className="bg-[#171233]">No Grid</option>
                  {COMP_GRIDS.map((g) => (
                    <option key={g.id} value={g.id} className="bg-[#171233]">
                      {g.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Quick pick all 12 poses */}
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {POSES.map((p, idx) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => jumpToPose(idx)}
                  className={`p-2.5 rounded-xl border text-left transition cursor-pointer ${
                    idx === poseIdx
                      ? "bg-[#3A2148] border-[#E7A0B6]/55 text-[#F3D7A1]"
                      : "bg-[#0A0714]/45 border-white/[0.07] text-[#F6EFE6]/75 hover:border-white/[0.2]"
                  }`}
                >
                  <div className="text-[10px] font-mono opacity-65">{p.id} · {p.cat}</div>
                  <div className="text-xs font-medium mt-0.5 truncate">{p.name}</div>
                </button>
              ))}
            </div>
          </div>
        </div>
      )}

      {subTab === "grids" && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {COMP_GRIDS.map((g) => (
            <button
              key={g.id}
              type="button"
              onClick={() => {
                setGridId(g.id);
                setSubTab("camera");
                toast(`Applied ${g.label} grid to camera`);
              }}
              className={`rounded-2xl p-3 border text-left transition cursor-pointer space-y-2 ${
                gridId === g.id
                  ? "bg-[#3A2148]/70 border-[#E7A0B6]/55"
                  : "bg-[#0A0714]/45 border-white/[0.08] hover:border-[#F3D7A1]/40"
              }`}
            >
              <div className="aspect-[4/3] rounded-lg bg-[#171233] border border-white/[0.08] overflow-hidden">
                <GridOverlaySvg id={g.id} className="w-full h-full" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#F3D7A1]">{g.label}</div>
                <p className="text-[10px] text-[#F6EFE6]/60 mt-0.5 leading-snug">{g.tip}</p>
              </div>
            </button>
          ))}
        </div>
      )}

      {subTab === "rules" && (
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {COMP_RULES_15.map((r) => (
            <div
              key={r.num}
              className="rounded-2xl bg-[#0A0714]/45 border border-white/[0.08] p-3.5 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-[#3A2148] text-[#F3D7A1]">
                  {r.num}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setGridId(r.grid);
                    setSubTab("camera");
                    toast(`Opened camera with ${r.title}`);
                  }}
                  className="text-[10px] text-[#E7A0B6] hover:underline inline-flex items-center gap-1 cursor-pointer"
                >
                  <Sparkles className="w-3 h-3" /> Try
                </button>
              </div>
              <div className="aspect-[4/3] rounded-lg bg-[#171233] border border-white/[0.06] overflow-hidden">
                <GridOverlaySvg id={r.grid} className="w-full h-full" />
              </div>
              <div className="font-serif text-base text-[#F3D7A1]">{r.title}</div>
              <p className="text-[11px] text-[#F6EFE6]/68 leading-relaxed">{r.tip}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
