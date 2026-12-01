"use client";

import React, { useState } from "react";
import { Eye, Play, CheckCircle2, HelpCircle } from "lucide-react";
import SmoothReveal from "@/components/landing/SmoothReveal";
import {
  PRIMARY_POSTER_EVENT,
  SQUINT_QUIZ_OPTIONS,
} from "@/data/roadmaps/unit1CourseData";

export default function SquintQuizGame() {
  const [squintOn, setSquintOn] = useState(false);
  const [selectedChoice, setSelectedChoice] = useState<"A" | "B" | "C" | null>(null);

  const selectedFeedback = SQUINT_QUIZ_OPTIONS.find((o) => o.id === selectedChoice) ?? null;

  return (
    <SmoothReveal y={22} duration={0.62} amount={0.08}>
      <div className="relative rounded-2xl border-[1.5px] border-dashed border-[#5B4DFF]/55 bg-slate-50/70 dark:bg-[#0D1017] p-4 sm:p-6 pt-7 sm:pt-7 space-y-4">
        {/* Top-left Play Pill */}
        <div className="absolute -top-3.5 left-4 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#5B4DFF] text-white text-xs font-extrabold shadow-xs">
          <Play className="w-3 h-3 fill-current" aria-hidden="true" />
          <span>Play</span>
        </div>

        {/* Header Row + Squint Button */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
            Which poster gets read in the right order?
          </h3>

          <button
            type="button"
            aria-pressed={squintOn}
            onClick={() => setSquintOn((prev) => !prev)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold border transition-all cursor-pointer ${
              squintOn
                ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                : "bg-white dark:bg-[#14171D] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-200 shadow-2xs"
            }`}
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Squint</span>
          </button>
        </div>

        {/* 3 Selectable Posters Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Option A: Cream Weak Flat Hierarchy */}
          <SmoothReveal y={18} scale={0.985} delay={0} duration={0.55} amount={0.08}>
            <button
              type="button"
              aria-label="Poster A"
              aria-pressed={selectedChoice === "A"}
              onClick={() => setSelectedChoice("A")}
              className={`w-full group rounded-xl p-2 bg-white dark:bg-[#14171D] border transition-all cursor-pointer text-left flex flex-col gap-2 ${
                selectedChoice === "A"
                  ? "border-amber-500 ring-2 ring-amber-500/25"
                  : "border-slate-200 dark:border-white/[0.1] hover:border-slate-400"
              }`}
            >
              <div
                className={`w-full aspect-[4/4.8] rounded-lg bg-[#EFE6CF] text-[#1C1917] p-4 flex flex-col justify-between transition-all duration-300 ${
                  squintOn ? "blur-[4px]" : ""
                }`}
              >
                <span className="text-xs font-bold">{PRIMARY_POSTER_EVENT.headline}</span>
                <span className="text-xs font-bold">{PRIMARY_POSTER_EVENT.shortTime}</span>
                <span className="text-xs font-bold">{PRIMARY_POSTER_EVENT.ctaLabel}</span>
              </div>
              <span className="text-center text-xs font-black text-slate-800 dark:text-neutral-200">
                A
              </span>
            </button>
          </SmoothReveal>

          {/* Option B: Correct Strong Hierarchy */}
          <SmoothReveal y={18} scale={0.985} delay={0.08} duration={0.55} amount={0.08}>
            <button
              type="button"
              aria-label="Poster B"
              aria-pressed={selectedChoice === "B"}
              onClick={() => setSelectedChoice("B")}
              className={`w-full group rounded-xl p-2 bg-white dark:bg-[#14171D] border transition-all cursor-pointer text-left flex flex-col gap-2 ${
                selectedChoice === "B"
                  ? "border-[#10B981] ring-2 ring-[#10B981]/30"
                  : "border-slate-200 dark:border-white/[0.1] hover:border-slate-400"
              }`}
            >
              <div
                className={`w-full aspect-[4/4.8] rounded-lg bg-[#101216] text-white p-4 flex flex-col justify-between transition-all duration-300 ${
                  squintOn ? "blur-[4px]" : ""
                }`}
              >
                <span
                  style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                  className="text-2xl font-bold leading-none tracking-tight"
                >
                  {PRIMARY_POSTER_EVENT.headline}
                </span>
                <span className="text-[11px] font-bold text-neutral-300">
                  {PRIMARY_POSTER_EVENT.shortTime}
                </span>
                <div>
                  <span className="inline-flex px-3 py-1 rounded-full bg-[#065F46] text-[#D5FF38] text-[10px] font-black">
                    {PRIMARY_POSTER_EVENT.ctaLabel}
                  </span>
                </div>
              </div>
              <span className="text-center text-xs font-black text-slate-800 dark:text-neutral-200">
                B
              </span>
            </button>
          </SmoothReveal>

          {/* Option C: Broken Hierarchy (Time Steals Focus) */}
          <SmoothReveal y={18} scale={0.985} delay={0.16} duration={0.55} amount={0.08}>
            <button
              type="button"
              aria-label="Poster C"
              aria-pressed={selectedChoice === "C"}
              onClick={() => setSelectedChoice("C")}
              className={`w-full group rounded-xl p-2 bg-white dark:bg-[#14171D] border transition-all cursor-pointer text-left flex flex-col gap-2 ${
                selectedChoice === "C"
                  ? "border-amber-500 ring-2 ring-amber-500/25"
                  : "border-slate-200 dark:border-white/[0.1] hover:border-slate-400"
              }`}
            >
              <div
                className={`w-full aspect-[4/4.8] rounded-lg bg-[#FACC15] text-[#111827] p-4 flex flex-col justify-between transition-all duration-300 ${
                  squintOn ? "blur-[4px]" : ""
                }`}
              >
                <span
                  style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                  className="text-base font-medium leading-tight"
                >
                  {PRIMARY_POSTER_EVENT.headline}
                </span>
                <span className="text-xl font-black text-[#F97316] leading-none">
                  {PRIMARY_POSTER_EVENT.shortTime}
                </span>
                <div>
                  <span className="inline-flex px-3.5 py-1.5 rounded-md bg-[#5B4DFF] text-white text-xs font-black">
                    {PRIMARY_POSTER_EVENT.ctaLabel}
                  </span>
                </div>
              </div>
              <span className="text-center text-xs font-black text-slate-800 dark:text-neutral-200">
                C
              </span>
            </button>
          </SmoothReveal>
        </div>

        {/* Live Feedback Banner */}
        {selectedFeedback && (
          <div
            className={`rounded-xl border p-3.5 flex items-start gap-2.5 text-xs ${
              selectedFeedback.isCorrect
                ? "bg-emerald-500/10 border-emerald-500/35 text-emerald-800 dark:text-emerald-200"
                : "bg-amber-500/10 border-amber-500/35 text-amber-800 dark:text-amber-200"
            }`}
          >
            {selectedFeedback.isCorrect ? (
              <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5" aria-hidden="true" />
            ) : (
              <HelpCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" aria-hidden="true" />
            )}
            <div className="space-y-0.5">
              <div className="font-extrabold">{selectedFeedback.feedbackTitle}</div>
              <div className="opacity-90 font-medium leading-relaxed">
                {selectedFeedback.feedbackDetail}
              </div>
            </div>
          </div>
        )}
      </div>
    </SmoothReveal>
  );
}
