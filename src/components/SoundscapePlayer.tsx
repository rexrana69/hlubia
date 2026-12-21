"use client";

import React, { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

// Hlubia Ambient Audio Spec:
// - 76s seamless loop at ~62 BPM in warm D major (no minor key, no drums, no hats, no guitar, no lyrics)
// - 4 sparse felt piano notes with generous space
// - Soft warm pad entering after a few seconds
// - Very quiet rain on glass (no thunder)
// - One distant bell once per loop
// - Strictly capped at 25% volume (MAX_VOLUME = 0.25)
// - NEVER autoplays; remembers mute state in localStorage

const MAX_VOLUME = 0.25;
const LS_MUTE_KEY = "hlubia_audio_muted_v1";
const LOOP_DURATION_MS = 76000; // 76 seconds

// Warm D major frequencies (A4 = 440)
const PIANO_SEQUENCE: { delayMs: number; freq: number; gain: number; decay: number }[] = [
  { delayMs: 900,   freq: 293.66, gain: 0.22, decay: 6.8 }, // D4
  { delayMs: 11800, freq: 369.99, gain: 0.19, decay: 6.5 }, // F#4
  { delayMs: 25400, freq: 440.00, gain: 0.18, decay: 7.2 }, // A4
  { delayMs: 41200, freq: 587.33, gain: 0.15, decay: 8.4 }, // D5
];

export default function SoundscapePlayer() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [volume, setVolume] = useState(0.18); // Default well under 25% cap
  const [showSlider, setShowSlider] = useState(false);

  const ctxRef = useRef<AudioContext | null>(null);
  const masterRef = useRef<GainNode | null>(null);
  const activeNodesRef = useRef<AudioNode[]>([]);
  const timersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const loopIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimers = () => {
    timersRef.current.forEach((t) => clearTimeout(t));
    timersRef.current = [];
    if (loopIntervalRef.current) {
      clearInterval(loopIntervalRef.current);
      loopIntervalRef.current = null;
    }
  };

  const stopAudio = () => {
    clearTimers();
    activeNodesRef.current.forEach((n) => {
      try {
        if ("stop" in n && typeof (n as OscillatorNode).stop === "function") {
          (n as OscillatorNode).stop();
        }
        n.disconnect();
      } catch {}
    });
    activeNodesRef.current = [];
    setIsPlaying(false);
  };

  const triggerFeltPianoNote = (ctx: AudioContext, master: GainNode, freq: number, gainAmt: number, decay: number) => {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const harm = ctx.createOscillator();
    const lp = ctx.createBiquadFilter();
    const env = ctx.createGain();

    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, now);
    harm.type = "sine";
    harm.frequency.setValueAtTime(freq * 2, now);

    // Muffled felt hammer warmth
    lp.type = "lowpass";
    lp.frequency.setValueAtTime(680, now);
    lp.frequency.exponentialRampToValueAtTime(280, now + decay);

    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(gainAmt, now + 0.08);
    env.gain.exponentialRampToValueAtTime(0.0001, now + decay);

    const harmGain = ctx.createGain();
    harmGain.gain.setValueAtTime(0.14, now);

    osc.connect(lp);
    harm.connect(harmGain);
    harmGain.connect(lp);
    lp.connect(env);
    env.connect(master);

    osc.start(now);
    harm.start(now);
    osc.stop(now + decay + 0.2);
    harm.stop(now + decay + 0.2);
  };

  const triggerDistantBell = (ctx: AudioContext, master: GainNode) => {
    const now = ctx.currentTime;
    // Soft harmonic D5/A5 bell once per loop
    [587.33, 880.0].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(f, now);
      env.gain.setValueAtTime(0.0001, now);
      env.gain.linearRampToValueAtTime(idx === 0 ? 0.065 : 0.025, now + 0.04);
      env.gain.exponentialRampToValueAtTime(0.0001, now + 9.5);
      osc.connect(env);
      env.connect(master);
      osc.start(now);
      osc.stop(now + 9.8);
    });
  };

  const scheduleCycle = (ctx: AudioContext, master: GainNode) => {
    PIANO_SEQUENCE.forEach((n) => {
      const t = setTimeout(() => {
        if (ctx.state === "running") triggerFeltPianoNote(ctx, master, n.freq, n.gain, n.decay);
      }, n.delayMs);
      timersRef.current.push(t);
    });

    // One distant bell near minute mark once per 76s loop
    const bellT = setTimeout(() => {
      if (ctx.state === "running") triggerDistantBell(ctx, master);
    }, 59000);
    timersRef.current.push(bellT);
  };

  const startAudio = () => {
    stopAudio();
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctxRef.current) {
      const ctx = new AudioCtx();
      const master = ctx.createGain();
      master.gain.setValueAtTime(Math.min(MAX_VOLUME, volume), ctx.currentTime);
      master.connect(ctx.destination);
      ctxRef.current = ctx;
      masterRef.current = master;
    }
    const ctx = ctxRef.current;
    const master = masterRef.current!;
    if (ctx.state === "suspended") void ctx.resume();

    // 1. Quiet rain on glass (filtered pink noise, zero thunder)
    const bufferSize = ctx.sampleRate * 3;
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.045) * 0.14;
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = buffer;
    rainSrc.loop = true;

    const rainLP = ctx.createBiquadFilter();
    rainLP.type = "lowpass";
    rainLP.frequency.setValueAtTime(520, ctx.currentTime);

    const rainGain = ctx.createGain();
    rainGain.gain.setValueAtTime(0.001, ctx.currentTime);
    rainGain.gain.linearRampToValueAtTime(0.18, ctx.currentTime + 2.5);

    rainSrc.connect(rainLP);
    rainLP.connect(rainGain);
    rainGain.connect(master);
    rainSrc.start();

    // 2. Soft warm D-major pad fading in gently after 3.5s
    const padFreqs = [146.83, 220.0]; // D3 + A3 open fifth warmth
    const padNodes: AudioNode[] = [];
    padFreqs.forEach((pf) => {
      const osc = ctx.createOscillator();
      const lp = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = "sine";
      osc.frequency.setValueAtTime(pf, ctx.currentTime);
      lp.type = "lowpass";
      lp.frequency.setValueAtTime(360, ctx.currentTime);
      g.gain.setValueAtTime(0.0001, ctx.currentTime);
      g.gain.linearRampToValueAtTime(0.038, ctx.currentTime + 6.5);
      osc.connect(lp);
      lp.connect(g);
      g.connect(master);
      osc.start();
      padNodes.push(osc, lp, g);
    });

    activeNodesRef.current = [rainSrc, rainLP, rainGain, ...padNodes];
    setIsPlaying(true);

    // 3. Schedule 4-note felt piano + 1 bell cycle (loops every 76s)
    scheduleCycle(ctx, master);
    loopIntervalRef.current = setInterval(() => {
      scheduleCycle(ctx, master);
    }, LOOP_DURATION_MS);

    try {
      localStorage.setItem(LS_MUTE_KEY, "0");
    } catch {}
  };

  const togglePlay = () => {
    if (isPlaying) {
      stopAudio();
      try {
        localStorage.setItem(LS_MUTE_KEY, "1");
      } catch {}
    } else {
      startAudio();
    }
  };

  const handleVolume = (val: number) => {
    const capped = Math.max(0, Math.min(MAX_VOLUME, val));
    setVolume(capped);
    if (masterRef.current && ctxRef.current) {
      masterRef.current.gain.setTargetAtTime(capped, ctxRef.current.currentTime, 0.08);
    }
  };

  useEffect(() => {
    const onExternalStart = () => {
      // Splash heart tap: only start if user didn't explicitly mute on a previous visit
      let savedMute: string | null = null;
      try {
        savedMute = localStorage.getItem(LS_MUTE_KEY);
      } catch {}
      if (savedMute !== "1" && !isPlaying) {
        startAudio();
      }
    };
    const onExternalToggle = () => togglePlay();

    window.addEventListener("hlubia-start-audio", onExternalStart);
    window.addEventListener("hlubia-toggle-audio", onExternalToggle);
    return () => {
      window.removeEventListener("hlubia-start-audio", onExternalStart);
      window.removeEventListener("hlubia-toggle-audio", onExternalToggle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isPlaying, volume]);

  useEffect(() => {
    return () => {
      stopAudio();
      if (ctxRef.current) {
        try { void ctxRef.current.close(); } catch {}
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div className="fixed bottom-20 sm:bottom-5 right-4 z-40 flex items-center gap-2 select-none">
      {showSlider && (
        <div className="rounded-full bg-[#171233]/92 backdrop-blur-xl border border-white/[0.08] px-3 py-1.5 flex items-center gap-2 shadow-xl">
          <input
            type="range"
            min="0"
            max={MAX_VOLUME}
            step="0.01"
            value={volume}
            onChange={(e) => handleVolume(parseFloat(e.target.value))}
            aria-label="Ambient volume (capped at 25%)"
            className="w-20 h-1 bg-white/15 rounded-full appearance-none cursor-pointer accent-[#E7A0B6]"
          />
          <span className="text-[10px] tabular-nums text-[#F6EFE6]/65 w-7 text-right">
            {Math.round(volume * 100)}%
          </span>
        </div>
      )}

      <div className="flex items-center gap-1 p-1 rounded-full bg-[#171233]/88 backdrop-blur-xl border border-white/[0.08] shadow-[0_12px_32px_rgba(0,0,0,0.55)]">
        <button
          type="button"
          onClick={togglePlay}
          className={`w-8 h-8 rounded-full flex items-center justify-center transition ${
            isPlaying
              ? "bg-[#E7A0B6] text-[#0A0714]"
              : "bg-white/[0.06] text-[#F6EFE6]/70 hover:text-[#F6EFE6]"
          }`}
          title={isPlaying ? "Mute room piano & rain" : "Play warm felt piano & quiet rain"}
        >
          {isPlaying ? <Volume2 className="w-3.5 h-3.5" strokeWidth={1.7} /> : <VolumeX className="w-3.5 h-3.5" strokeWidth={1.7} />}
        </button>
        <button
          type="button"
          onClick={() => setShowSlider((s) => !s)}
          className="hidden sm:inline-flex px-2.5 text-[11px] text-[#F6EFE6]/70 hover:text-[#F3D7A1] transition"
        >
          {isPlaying ? "Room · 62 bpm" : "Sound off"}
        </button>
      </div>
    </div>
  );
}
