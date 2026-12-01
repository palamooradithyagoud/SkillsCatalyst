"use client";

import React, { useId, useMemo, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Eye, Play, Sparkles } from "lucide-react";
import SmoothReveal from "@/components/landing/SmoothReveal";
import {
  GAME_1_SUMMARY_NOTES,
  POSTER_COLOR_SCHEMES,
  PRIMARY_POSTER_EVENT,
} from "@/data/roadmaps/unit1CourseData";

type LayoutMode = "stack" | "split" | "center";
type TypeMode = "serif" | "sans" | "mono";

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace("#", "");
  if (clean.length !== 6) return [255, 255, 255];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return [r, g, b];
}

function relativeLuminance(hex: string): number {
  const [r, g, b] = hexToRgb(hex).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function getContrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export interface PosterPresetTrigger {
  headline: string;
  subtitle: string;
  detail?: string;
  ctaLabel?: string;
  nonce: number;
}

export default function PosterHierarchyGame({
  preset,
}: {
  preset?: PosterPresetTrigger | null;
}) {
  const shouldReduceMotion = useReducedMotion();
  const sliderId = useId();
  const headlineInputId = useId();

  const [headline, setHeadline] = useState(
    preset?.headline ?? PRIMARY_POSTER_EVENT.headline
  );
  const subtitle = preset?.subtitle ?? PRIMARY_POSTER_EVENT.subtitle;
  const detailLine = preset?.detail ?? PRIMARY_POSTER_EVENT.detail;
  const ctaText = preset?.ctaLabel ?? PRIMARY_POSTER_EVENT.ctaLabel;
  const [layoutMode, setLayoutMode] = useState<LayoutMode>("stack");
  const [schemeId, setSchemeId] = useState<string>(POSTER_COLOR_SCHEMES[0].id);
  const [typeMode, setTypeMode] = useState<TypeMode>("serif");
  const [headlineSize, setHeadlineSize] = useState<number>(54);
  const [isSquinting, setIsSquinting] = useState(false);
  const [showReadingOrder, setShowReadingOrder] = useState(false);

  const [triedSize, setTriedSize] = useState(false);
  const [triedColors, setTriedColors] = useState(false);
  const [triedSquint, setTriedSquint] = useState(false);

  const activeScheme = useMemo(
    () => POSTER_COLOR_SCHEMES.find((s) => s.id === schemeId) ?? POSTER_COLOR_SCHEMES[0],
    [schemeId]
  );

  const contrastRatio = useMemo(
    () => getContrastRatio(activeScheme.bg, activeScheme.text),
    [activeScheme]
  );

  const headlineLeads = headline.trim().length > 0 && headlineSize >= 40;
  const textReadable = contrastRatio >= 4.5;
  const triedCount = [triedSize, triedColors, triedSquint].filter(Boolean).length;

  const fontFamilyStyle =
    typeMode === "serif"
      ? 'Georgia, Cambria, "Times New Roman", Times, serif'
      : typeMode === "mono"
        ? 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace'
        : 'Inter, ui-sans-serif, system-ui, -apple-system, sans-serif';

  const experimentItems = [
    {
      done: triedSize,
      stepNum: 1,
      text: "Move the headline size slider. Notice what gets your attention first.",
    },
    {
      done: triedColors,
      stepNum: 2,
      text: "Try a different color set. Read the contrast check below the controls.",
    },
    {
      done: triedSquint,
      stepNum: 3,
      text: "Turn on Squint. Is the headline still the first thing you notice?",
    },
  ];

  return (
    <div id="poster-maker-game" className="space-y-4 scroll-mt-24">
      <SmoothReveal y={22} duration={0.65} amount={0.05}>
        {/* Main Dashed Studio Sandbox Box */}
        <div className="relative rounded-2xl border-[1.5px] border-dashed border-[#5B4DFF]/55 bg-slate-50/70 dark:bg-[#0D1017] p-4 sm:p-6 pt-7 sm:pt-7">
        {/* Top-left Play Pill */}
        <div className="absolute -top-3.5 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5B4DFF] text-white text-xs font-extrabold shadow-xs">
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Play</span>
        </div>

        {/* Interactive Checklist Tracker Card */}
        <div className="rounded-xl bg-white dark:bg-[#14171D] border border-slate-200/90 dark:border-white/[0.08] p-4 sm:p-5 space-y-3 mb-5">
          <div>
            <h3 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
              Your first two minutes
            </h3>
            <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
              Try these three small moves. Tick marks track what you explored, not how good your design is.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 sm:gap-3">
            {experimentItems.map((item) => (
              <div key={item.stepNum} className="flex items-start gap-2.5">
                <span
                  className={`w-5 h-5 rounded-full text-[11px] font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                    item.done
                      ? "bg-[#059669] text-white"
                      : "bg-slate-200 dark:bg-white/[0.12] text-slate-700 dark:text-neutral-200"
                  }`}
                >
                  {item.done ? <Check className="w-3 h-3 stroke-[3]" /> : item.stepNum}
                </span>
                <span className="text-xs text-slate-700 dark:text-neutral-300 leading-snug font-medium">
                  {item.text}
                </span>
              </div>
            ))}
          </div>

          <div className="text-xs font-bold text-slate-700 dark:text-neutral-300 flex items-center gap-2">
            <span>{triedCount} of 3 experiments tried</span>
            {triedCount === 3 && (
              <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-[#D5FF38] text-[#0D0F12] font-black">
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                Explored
              </span>
            )}
          </div>
        </div>

        {/* Workspace Grid: Left Poster Artboard + Right Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-[1.08fr_1fr] gap-5 sm:gap-6 items-start">
          {/* Checkerboard Artboard */}
          <div
            className="rounded-xl border border-slate-200 dark:border-white/[0.08] p-5 sm:p-7 flex items-center justify-center min-h-[370px] sm:min-h-[430px] relative overflow-hidden"
            style={{
              backgroundImage:
                "linear-gradient(45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(-45deg, rgba(148,163,184,0.12) 25%, transparent 25%), linear-gradient(45deg, transparent 75%, rgba(148,163,184,0.12) 75%), linear-gradient(-45deg, transparent 75%, rgba(148,163,184,0.12) 75%)",
              backgroundSize: "20px 20px",
              backgroundPosition: "0 0, 0 10px, 10px -10px, -10px 0px",
            }}
          >
            {/* Live Poster Surface + Unblurred Reading Order Overlay */}
            <div className="relative w-full max-w-[320px]">
              <motion.div
                layout={!shouldReduceMotion}
                style={{
                  backgroundColor: activeScheme.bg,
                  color: activeScheme.text,
                  filter: isSquinting ? "blur(5px)" : "none",
                }}
                className={`w-full min-h-[340px] sm:min-h-[370px] rounded-xl p-6 sm:p-7 shadow-[0_18px_40px_rgba(0,0,0,0.28)] relative overflow-hidden flex flex-col transition-all duration-300 ${
                  layoutMode === "center"
                    ? "items-center text-center justify-center gap-4"
                    : layoutMode === "split"
                      ? "justify-between text-left"
                      : "justify-start text-left gap-3.5 pt-14"
                }`}
              >
              {/* Signature Top-Right Accent Circle */}
              <div
                style={{ backgroundColor: activeScheme.accent }}
                className={`rounded-full pointer-events-none transition-all duration-300 ${
                  layoutMode === "center"
                    ? "w-20 h-20 opacity-85 mb-1"
                    : layoutMode === "split"
                      ? "w-28 h-28 absolute -bottom-8 -right-8 opacity-90"
                      : "w-28 h-28 absolute -top-9 -right-9 opacity-95"
                }`}
                aria-hidden="true"
              />

              {/* Headline */}
              <div className="relative z-10 w-full">
                <div
                  style={{
                    fontFamily: fontFamilyStyle,
                    fontSize: `clamp(24px, ${Math.round(headlineSize * 0.88)}px, ${headlineSize}px)`,
                    lineHeight: 1.03,
                  }}
                  className="font-black tracking-tight break-words"
                >
                  {headline.trim() || PRIMARY_POSTER_EVENT.headline}
                </div>
              </div>

              {/* Supporting Info */}
              <div
                className={`relative z-10 space-y-1.5 ${
                  layoutMode === "split" ? "my-auto py-3 border-y border-current/20 w-full" : ""
                }`}
              >
                <div
                  style={{ color: activeScheme.subtext }}
                  className="text-sm sm:text-base font-extrabold tracking-tight"
                >
                  {subtitle}
                </div>
                <div
                  style={{ color: activeScheme.subtext }}
                  className="text-xs font-medium opacity-85"
                >
                  {detailLine}
                </div>
              </div>

              {/* CTA Pill */}
              <div className="relative z-10 pt-2">
                <span
                  style={{
                    backgroundColor: activeScheme.ctaBg,
                    color: activeScheme.ctaText,
                  }}
                  className="inline-flex items-center justify-center px-4 py-1.5 rounded-full text-xs sm:text-sm font-black tracking-tight shadow-xs"
                >
                  {ctaText}
                </span>
              </div>
              </motion.div>

              {/* Reading Order Overlay */}
              {showReadingOrder && (
                <svg
                  viewBox="0 0 300 350"
                  className="absolute inset-0 w-full h-full pointer-events-none z-20"
                  aria-hidden="true"
                >
                  <path
                    d="M 55 95 C 195 105, 190 175, 95 205 C 50 220, 145 255, 78 275"
                    fill="none"
                    stroke="#F97316"
                    strokeWidth="2.5"
                    strokeDasharray="5 5"
                  />
                  {[
                    { cx: 52, cy: 90, label: "1" },
                    { cx: 95, cy: 205, label: "2" },
                    { cx: 78, cy: 275, label: "3" },
                  ].map((dot) => (
                    <g key={dot.label}>
                      <circle cx={dot.cx} cy={dot.cy} r="11" fill="#FACC15" stroke="#111827" strokeWidth="2" />
                      <text
                        x={dot.cx}
                        y={dot.cy + 4}
                        textAnchor="middle"
                        fontSize="11"
                        fontWeight="900"
                        fill="#111827"
                      >
                        {dot.label}
                      </text>
                    </g>
                  ))}
                </svg>
              )}
            </div>
          </div>

          {/* Right Live Controls */}
          <div className="space-y-4">
            {/* Headline Input */}
            <div className="space-y-1.5">
              <label
                htmlFor={headlineInputId}
                className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400"
              >
                Headline
              </label>
              <input
                id={headlineInputId}
                type="text"
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                maxLength={40}
                className="w-full px-3.5 py-2 rounded-xl bg-white dark:bg-[#14171D] border border-slate-200 dark:border-white/[0.12] text-sm font-semibold text-slate-900 dark:text-white focus:outline-none focus:border-[#5B4DFF] dark:focus:border-[#D5FF38] transition-colors"
              />
            </div>

            {/* Layout Selector */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                Layout
              </div>
              <div className="flex flex-wrap gap-2">
                {(["stack", "split", "center"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setLayoutMode(mode)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition-all cursor-pointer ${
                      layoutMode === mode
                        ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                        : "bg-white dark:bg-[#14171D] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-300 hover:border-slate-300"
                    }`}
                  >
                    {mode}
                  </button>
                ))}
              </div>
            </div>

            {/* Color Schemes */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                Colors
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                {POSTER_COLOR_SCHEMES.map((scheme) => {
                  const isSelected = scheme.id === activeScheme.id;
                  return (
                    <button
                      key={scheme.id}
                      type="button"
                      onClick={() => {
                        setSchemeId(scheme.id);
                        setTriedColors(true);
                      }}
                      aria-label={scheme.name}
                      title={scheme.name}
                      style={{ backgroundColor: scheme.bg }}
                      className={`w-9 h-9 rounded-full relative border-2 transition-transform cursor-pointer ${
                        isSelected
                          ? "border-[#5B4DFF] dark:border-[#D5FF38] scale-110 ring-2 ring-[#5B4DFF]/25 dark:ring-[#D5FF38]/30"
                          : "border-slate-300 dark:border-white/20 hover:scale-105"
                      }`}
                    >
                      <span
                        style={{ backgroundColor: scheme.ctaBg }}
                        className="w-3 h-3 rounded-full absolute bottom-1 right-1 border border-black/15"
                      />
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Font Type */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                Type
              </div>
              <div className="flex flex-wrap gap-2">
                {(["serif", "sans", "mono"] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setTypeMode(t)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-bold capitalize border transition-all cursor-pointer ${
                      typeMode === t
                        ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                        : "bg-white dark:bg-[#14171D] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-300 hover:border-slate-300"
                    }`}
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>

            {/* Headline Size Slider */}
            <div className="space-y-1.5">
              <label
                htmlFor={sliderId}
                className="block text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400 tabular-nums"
              >
                Headline Size · {headlineSize}PX
              </label>
              <input
                id={sliderId}
                type="range"
                min={28}
                max={72}
                value={headlineSize}
                onChange={(e) => {
                  setHeadlineSize(Number(e.target.value));
                  setTriedSize(true);
                }}
                className="w-full accent-[#5B4DFF] dark:accent-[#D5FF38] cursor-pointer"
              />
            </div>

            {/* Interactive View Toggles */}
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                aria-pressed={isSquinting}
                onClick={() => {
                  setIsSquinting((prev) => {
                    if (!prev) setTriedSquint(true);
                    return !prev;
                  });
                }}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  isSquinting
                    ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                    : "bg-white dark:bg-[#14171D] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-200"
                }`}
              >
                <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Squint</span>
              </button>

              <button
                type="button"
                aria-pressed={showReadingOrder}
                onClick={() => setShowReadingOrder((prev) => !prev)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
                  showReadingOrder
                    ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                    : "bg-white dark:bg-[#14171D] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-200"
                }`}
              >
                <span>Reading order</span>
              </button>
            </div>

            {/* Live Checks Readout */}
            <div className="rounded-xl bg-white dark:bg-[#14171D] border border-slate-200/90 dark:border-white/[0.08] p-3.5 space-y-1.5">
              <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                Checks
              </div>
              <div
                className={`text-xs font-semibold flex items-center gap-2 ${
                  headlineLeads
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                <span>{headlineLeads ? "✓" : "!"}</span>
                <span>
                  {headlineLeads
                    ? "The headline leads"
                    : "Increase headline size to at least 40px so it leads"}
                </span>
              </div>
              <div
                className={`text-xs font-semibold flex items-center gap-2 tabular-nums ${
                  textReadable
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-amber-600 dark:text-amber-400"
                }`}
              >
                <span>{textReadable ? "✓" : "!"}</span>
                <span>
                  {textReadable
                    ? `Text is readable (${contrastRatio.toFixed(1)}:1)`
                    : `Low contrast (${contrastRatio.toFixed(1)}:1) — pick stronger contrast`}
                </span>
              </div>
            </div>
          </div>
        </div>
        </div>
      </SmoothReveal>

      {/* 3 Numbered Takeaways matching Image 4 */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {GAME_1_SUMMARY_NOTES.map((note, idx) => (
          <SmoothReveal
            key={note.num}
            y={18}
            delay={idx * 0.07}
            duration={0.55}
            amount={0.08}
          >
            <div className="h-full rounded-xl bg-slate-50 dark:bg-[#181B22] border border-slate-200/80 dark:border-white/[0.08] p-3.5 flex items-start gap-3">
              <span
                style={{ backgroundColor: note.badgeBg, color: note.badgeText }}
                className="w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0"
              >
                {note.num}
              </span>
              <p className="text-xs sm:text-[13px] text-slate-700 dark:text-neutral-200 font-medium leading-snug">
                {note.text}
              </p>
            </div>
          </SmoothReveal>
        ))}
      </div>
    </div>
  );
}
