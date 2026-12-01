"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  ExternalLink,
  Hammer,
  Menu,
  Play,
  Sparkles,
  X,
} from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import SmoothReveal, { SMOOTH_EASE } from "@/components/landing/SmoothReveal";
import AiDesignStudioAnimation from "@/components/roadmaps/AiDesignStudioAnimation";
import PosterHierarchyGame, {
  PosterPresetTrigger,
} from "@/components/roadmaps/learn/PosterHierarchyGame";
import SquintQuizGame from "@/components/roadmaps/learn/SquintQuizGame";
import {
  BUILD_IT_CHALLENGE,
  POSTER_ANATOMY_PARTS,
  PRIMARY_POSTER_EVENT,
  READING_ORDER_STEPS,
  REAL_WEBSITE_SKETCHES,
  THREE_DESIGN_TESTS,
  UNIT_1_LESSONS,
  UNIT_1_META,
  WORDS_TO_KNOW,
} from "@/data/roadmaps/unit1CourseData";

const EYE_SCAN_PATH =
  "M 192 48 C 234 80, 224 134, 174 156 C 118 182, 206 232, 122 268";

interface UnitStudioLearnViewProps {
  roadmapId: string;
  roadmapTitle: string;
}

export default function UnitStudioLearnView({
  roadmapId,
  roadmapTitle,
}: UnitStudioLearnViewProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shouldReduceMotion = useReducedMotion();

  const paramLesson = searchParams?.get("lesson") || "1.1";
  const [navOverride, setNavOverride] = useState<{
    forParam: string;
    target: string;
  } | null>(null);
  const selectedView =
    navOverride && navOverride.forParam === paramLesson
      ? navOverride.target
      : paramLesson;
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [videoSlotNotice, setVideoSlotNotice] = useState(false);
  const [activeAnatomyPin, setActiveAnatomyPin] = useState<number | null>(null);
  const [activeEyeStep, setActiveEyeStep] = useState<number | null>(null);
  const [checkedBuildSteps, setCheckedBuildSteps] = useState<Record<number, boolean>>({});
  const [posterPreset, setPosterPreset] = useState<PosterPresetTrigger | null>(null);

  useEffect(() => {
    if (typeof document !== "undefined") {
      document.body.setAttribute("data-roadmap-detail", "true");
      document.body.setAttribute("data-hide-bottombar", "true");
    }
    return () => {
      if (typeof document !== "undefined") {
        document.body.removeAttribute("data-roadmap-detail");
        document.body.removeAttribute("data-hide-bottombar");
      }
    };
  }, []);

  const lessonIdx = UNIT_1_LESSONS.findIndex((l) => l.code === selectedView);
  const activeLesson =
    lessonIdx >= 0 ? UNIT_1_LESSONS[lessonIdx] : UNIT_1_LESSONS[0];
  const isOverview = selectedView === "overview";

  const handleSelectNav = (target: string) => {
    setNavOverride({ forParam: paramLesson, target });
    setVideoSlotNotice(false);
    setIsMobileSidebarOpen(false);
    const nextUrl =
      target === "overview"
        ? `/roadmaps/${roadmapId}/learn?unit=1&lesson=overview`
        : `/roadmaps/${roadmapId}/learn?unit=1&lesson=${encodeURIComponent(target)}`;
    router.replace(nextUrl, { scroll: false });
    if (typeof window !== "undefined") {
      window.scrollTo({ top: 0, behavior: shouldReduceMotion ? "auto" : "smooth" });
    }
  };

  const handleLoadBuildPreset = () => {
    setPosterPreset({
      headline: BUILD_IT_CHALLENGE.starterHeadline,
      subtitle: BUILD_IT_CHALLENGE.starterSubtitle,
      detail: BUILD_IT_CHALLENGE.starterDetail,
      ctaLabel: BUILD_IT_CHALLENGE.starterCtaLabel,
      nonce: Date.now(),
    });
    const el = document.getElementById("poster-maker-game");
    el?.scrollIntoView({ behavior: shouldReduceMotion ? "auto" : "smooth", block: "start" });
  };

  const renderSidebarNav = () => (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <span className="w-7 h-7 rounded-full bg-[#5B4DFF] text-white text-xs font-black flex items-center justify-center shrink-0">
          {UNIT_1_META.unitNumber}
        </span>
        <span className="text-sm font-black text-slate-900 dark:text-white tracking-tight leading-snug">
          {UNIT_1_META.title}
        </span>
      </div>

      <div className="relative pl-3 border-l border-slate-200 dark:border-white/[0.12] space-y-1">
        <button
          type="button"
          onClick={() => handleSelectNav("overview")}
          className={`w-full text-left px-2.5 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
            isOverview
              ? "bg-[#5B4DFF]/10 dark:bg-[#D5FF38]/12 text-[#5B4DFF] dark:text-[#D5FF38]"
              : "text-slate-600 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-white/[0.06]"
          }`}
        >
          Unit overview
        </button>

        {UNIT_1_LESSONS.map((lesson) => {
          const isActive = !isOverview && selectedView === lesson.code;
          return (
            <button
              key={lesson.code}
              type="button"
              onClick={() => handleSelectNav(lesson.code)}
              className={`w-full flex items-start gap-2 text-left px-2.5 py-2 rounded-lg text-xs transition-colors cursor-pointer ${
                isActive
                  ? "bg-[#5B4DFF]/10 dark:bg-[#D5FF38]/12 text-slate-900 dark:text-white font-bold"
                  : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100/70 dark:hover:bg-white/[0.05] font-medium"
              }`}
            >
              <span className="font-mono text-[11px] font-bold shrink-0 opacity-85 mt-[1px]">
                {lesson.code}
              </span>
              <span className="leading-snug">{lesson.title}</span>
            </button>
          );
        })}
      </div>

      <div className="pt-2 border-t border-slate-200/80 dark:border-white/[0.08]">
        <div
          aria-disabled="true"
          title="Unit 2 lessons are coming soon"
          className="w-full px-3 py-2.5 rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50 dark:bg-white/[0.03] flex items-center justify-between text-slate-500 dark:text-neutral-400 select-none"
        >
          <div className="text-left">
            <span className="block text-[9.5px] font-black uppercase tracking-[0.08em] text-slate-400 dark:text-neutral-500">
              Next · Coming soon
            </span>
            <span className="text-xs font-extrabold text-slate-700 dark:text-neutral-300">
              Unit 2
            </span>
          </div>
          <ChevronRight className="w-4 h-4 opacity-70" aria-hidden="true" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="max-w-7xl mx-auto pb-16 relative rounded-[24px] sm:rounded-[28px] p-3 sm:p-6 lg:p-8 bg-slate-50/70 dark:bg-[#090B0E] [background-image:radial-gradient(#d1d5db_1px,transparent_1px)] dark:[background-image:radial-gradient(rgba(255,255,255,0.1)_1px,transparent_1px)] [background-size:20px_20px] border border-slate-200/80 dark:border-white/[0.07]">
      {/* Mobile Compact Unit Control Bar matching Image 1 top pill */}
      <div className="flex lg:hidden items-center justify-between gap-2 mb-4">
        <div className="inline-flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsMobileSidebarOpen(true)}
            aria-label="Open Unit 1 outline"
            className="w-9 h-9 rounded-full bg-slate-900 dark:bg-[#181B22] border border-white/10 text-white flex items-center justify-center shadow-sm cursor-pointer"
          >
            <Menu className="w-4 h-4" />
          </button>
          <span className="px-3.5 py-1.5 rounded-full bg-slate-900 dark:bg-[#181B22] border border-white/10 text-white text-xs font-bold shadow-sm">
            {isOverview
              ? "Unit 1 Overview"
              : `Lesson ${lessonIdx + 1} of ${UNIT_1_LESSONS.length}`}
          </span>
        </div>

        <Link
          href={`/roadmaps/${roadmapId}`}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white dark:bg-[#14171D] border border-slate-200 dark:border-white/[0.12] text-xs font-bold text-slate-700 dark:text-neutral-200"
        >
          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
          <span>{roadmapTitle}</span>
        </Link>
      </div>

      {/* Mobile Unit Sidebar Drawer */}
      <AnimatePresence>
        {isMobileSidebarOpen && (
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-xs lg:hidden flex"
            onClick={() => setIsMobileSidebarOpen(false)}
          >
            <motion.div
              initial={shouldReduceMotion ? false : { x: "-100%" }}
              animate={{ x: 0 }}
              exit={shouldReduceMotion ? undefined : { x: "-100%" }}
              transition={{ duration: 0.25, ease: SMOOTH_EASE }}
              onClick={(e) => e.stopPropagation()}
              className="w-[290px] max-w-[85vw] h-full bg-white dark:bg-[#14171D] border-r border-slate-200 dark:border-white/[0.1] p-5 overflow-y-auto"
            >
              <div className="flex items-center justify-between mb-4">
                <span className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                  Part 1 · Unit 1
                </span>
                <button
                  type="button"
                  onClick={() => setIsMobileSidebarOpen(false)}
                  aria-label="Close outline"
                  className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 dark:hover:bg-white/[0.08]"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {renderSidebarNav()}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Split Layout: Left Sticky Unit 1 Sidebar + Right Video & Interactive Content */}
      <div className="flex flex-col lg:flex-row gap-6 items-start">
        {/* Desktop Floating Sidebar Card */}
        <aside className="hidden lg:block w-[256px] shrink-0 sticky top-20 rounded-2xl bg-white dark:bg-[#14171D] border border-slate-200/90 dark:border-white/[0.08] p-4 shadow-sm">
          {renderSidebarNav()}
        </aside>

        {/* Right Workspace Column */}
        <div className="flex-1 min-w-0 w-full space-y-4">
          {/* Desktop Breadcrumb Bar */}
          <div className="hidden lg:flex items-center gap-3 text-xs font-semibold text-slate-500 dark:text-neutral-400">
            <Link
              href={`/roadmaps/${roadmapId}`}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white dark:bg-[#14171D] border border-slate-200 dark:border-white/[0.1] text-slate-800 dark:text-white font-bold hover:border-slate-300 dark:hover:border-white/25 transition-colors shadow-2xs"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{roadmapTitle}</span>
            </Link>
            <span>Unit 1</span>
            <span>/</span>
            <span className="text-slate-900 dark:text-white font-bold">
              {isOverview ? "Unit overview" : `Lesson ${lessonIdx + 1}`}
            </span>
          </div>

          {/* Primary Lesson Canvas Card */}
          {isOverview ? (
            <div className="rounded-[22px] bg-white dark:bg-[#14171D] border border-slate-200/90 dark:border-white/[0.09] p-5 sm:p-8 shadow-sm space-y-6">
              <div className="space-y-2">
                <span className="inline-flex px-2.5 py-0.5 rounded-md bg-[#5B4DFF] text-white text-[10.5px] font-black uppercase tracking-wider">
                  PART 1 · UNIT 1 OVERVIEW
                </span>
                <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight">
                  {UNIT_1_META.title}
                </h1>
                <p className="text-sm text-slate-600 dark:text-neutral-300 max-w-2xl">
                  {UNIT_1_META.overviewSummary}
                </p>
              </div>

              <div className="rounded-2xl border border-[#5B4DFF]/40 bg-[#5B4DFF]/[0.06] dark:bg-[#0D1017] p-5">
                <AiDesignStudioAnimation />
              </div>

              <div>
                <button
                  type="button"
                  onClick={() => handleSelectNav("1.1")}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D5FF38] hover:bg-[#c8f232] text-[#0D0F12] font-black text-sm cursor-pointer active:scale-[0.98] transition-all"
                >
                  <span>Start Lesson 1.1: Make something in two minutes</span>
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-[22px] bg-white dark:bg-[#14171D] border border-slate-200/90 dark:border-white/[0.09] p-5 sm:p-8 lg:p-10 shadow-sm space-y-8">
              {/* Lesson Title & Goal */}
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, ease: SMOOTH_EASE }}
                className="space-y-3"
              >
                <span className="inline-flex items-center px-3 py-1 rounded-full border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.04] text-[11px] font-bold text-slate-600 dark:text-neutral-300">
                  Lesson {lessonIdx + 1} of {UNIT_1_LESSONS.length} · {activeLesson.duration}
                </span>

                <h1 className="text-2xl sm:text-4xl font-black text-slate-900 dark:text-white tracking-tight leading-tight">
                  {activeLesson.title}
                </h1>

                <div className="inline-flex flex-wrap items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100/90 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] text-xs sm:text-[13px] text-slate-700 dark:text-neutral-200">
                  <strong className="text-slate-900 dark:text-white font-black">
                    Goal:
                  </strong>
                  <span>{activeLesson.goal}</span>
                </div>
              </motion.div>

              {/* Reserved Video Player Space (Right Side Below Lesson Header) */}
              <motion.div
                initial={shouldReduceMotion ? false : { opacity: 0, y: 20, scale: 0.99 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ duration: 0.6, delay: 0.08, ease: SMOOTH_EASE }}
                className="rounded-2xl bg-[#0B0D12] border border-slate-200 dark:border-white/[0.12] overflow-hidden relative min-h-[220px] sm:min-h-0 sm:aspect-video flex flex-col justify-between gap-3 p-4 sm:p-6 shadow-md"
              >
                {/* Ambient dark stage grid */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 opacity-25 pointer-events-none"
                  style={{
                    backgroundImage:
                      "radial-gradient(rgba(213,255,56,0.22) 1px, transparent 1px)",
                    backgroundSize: "24px 24px",
                  }}
                />

                <div className="relative z-10 flex items-center justify-between gap-2 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.12em] text-neutral-400">
                  <span>Unit 1 · Lesson {activeLesson.code}</span>
                  <span className="px-2 py-0.5 rounded bg-white/[0.07] text-[#D5FF38] border border-white/[0.08]">
                    Video Slot Ready
                  </span>
                </div>

                <div className="relative z-10 flex flex-col items-center text-center my-auto gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={() => setVideoSlotNotice((prev) => !prev)}
                    aria-label="Preview lesson video slot"
                    className="w-12 h-12 sm:w-16 sm:h-16 rounded-full bg-white hover:bg-[#D5FF38] text-[#0B0D12] flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-all cursor-pointer"
                  >
                    <Play className="w-5 h-5 sm:w-6 sm:h-6 fill-current ml-0.5" aria-hidden="true" />
                  </button>
                  <div className="space-y-1 max-w-md px-2">
                    <div className="text-sm sm:text-base font-extrabold text-white">
                      {activeLesson.title} — Lesson Video
                    </div>
                    <p className="text-[11.5px] sm:text-xs text-neutral-400">
                      {videoSlotNotice
                        ? "Reserved 16:9 player space — attach your recorded lesson video source here later."
                        : "Dedicated space reserved for your walkthrough video player."}
                    </p>
                  </div>
                </div>

                <div className="relative z-10 flex items-center justify-between text-[10px] sm:text-[11px] text-neutral-500 font-semibold">
                  <span>{activeLesson.duration} walkthrough</span>
                  <span>16:9 HD Player Container</span>
                </div>
              </motion.div>

              {/* Lesson Interactive Body */}
              {activeLesson.hasFullInteractiveLesson ? (
                <div className="space-y-11 pt-2">
                  {/* Tip Callout + Brief Intro */}
                  <SmoothReveal y={20} duration={0.6} amount={0.08}>
                    <div className="space-y-5">
                      <div className="rounded-xl bg-slate-100/80 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-5 space-y-2 max-w-2xl">
                        <div className="flex items-center gap-2">
                          <span className="px-2.5 py-0.5 rounded-full bg-[#065F46] text-white text-[11px] font-black">
                            Tip
                          </span>
                          <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                            Your first design starts here
                          </span>
                        </div>
                        <p className="text-xs sm:text-[13.5px] text-slate-700 dark:text-neutral-300 leading-relaxed">
                          No design experience or extra tools needed. Spend about two minutes
                          making your first version below, then explore the rest of this 7-minute
                          lesson at your own pace. There is no timer and no perfect answer.
                        </p>
                      </div>

                      <div className="space-y-3 text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed max-w-3xl">
                        <p>
                          {PRIMARY_POSTER_EVENT.venue} needs an event poster for{" "}
                          <strong className="text-slate-900 dark:text-white font-bold">
                            {PRIMARY_POSTER_EVENT.headline}
                          </strong>
                          . Make it your own, tweak the controls, and watch the checks react live.
                        </p>
                        <p>
                          <strong className="text-slate-900 dark:text-white font-bold">
                            Your brief:
                          </strong>{" "}
                          help someone scanning Thursday events notice{" "}
                          {PRIMARY_POSTER_EVENT.headline}, spot the time and venue cleanly, and
                          know to tap{" "}
                          <span className="font-bold">{PRIMARY_POSTER_EVENT.ctaLabel}</span>.
                          Success means they can answer: what is it, when is it, and what do I do
                          next?
                        </p>
                      </div>
                    </div>
                  </SmoothReveal>

                  {/* Interactive Game 1: Poster Hierarchy Studio (Images 3 & 4) */}
                  <PosterHierarchyGame
                    key={posterPreset ? posterPreset.nonce : "default"}
                    preset={posterPreset}
                  />

                  {/* Section: What you just did has names */}
                  <SmoothReveal y={22} duration={0.6} amount={0.08}>
                    <div className="space-y-4">
                      <div className="space-y-2 max-w-2xl">
                        <h2 className="text-xl sm:text-3xl font-black text-slate-900 dark:text-white tracking-tight">
                          What you just did has names
                        </h2>
                        <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                          Every poster, app screen and website is made of the same few parts. Once
                          you can name them, you can talk about design, brief AI precisely and spot
                          what&apos;s wrong.
                        </p>
                      </div>

                      <div className="rounded-2xl bg-slate-50 dark:bg-[#111319] border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[270px_1fr] gap-6 items-center">
                        {/* Annotated Dark Poster Diagram */}
                        <div className="relative mx-auto w-full max-w-[244px] rounded-xl bg-[#101216] p-5 text-white border border-dashed border-white/25 min-h-[300px] flex flex-col justify-between shadow-lg">
                          <div className="space-y-1.5">
                            <div
                              style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                              className={`text-2xl font-bold leading-tight transition-colors ${
                                activeAnatomyPin === 1 ? "text-[#D5FF38]" : "text-white"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.headline}
                            </div>
                            <div
                              className={`text-[11px] font-bold transition-colors ${
                                activeAnatomyPin === 2 ? "text-[#D5FF38]" : "text-emerald-400"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.compactSubtitle}
                            </div>
                          </div>

                          {/* Layered Geometric Artwork for Part 3 (Image or shape) */}
                          <div
                            className={`relative mx-auto my-2 flex items-center justify-center w-24 h-16 transition-transform duration-300 ${
                              activeAnatomyPin === 3 ? "scale-110" : ""
                            }`}
                            aria-hidden="true"
                          >
                            <div className="w-16 h-16 rounded-2xl rotate-6 bg-[#5B4DFF]/85 border border-white/20" />
                            <div className="w-11 h-11 rounded-full bg-[#D5FF38] -ml-5 shadow-md" />
                          </div>

                          <div>
                            <span
                              className={`inline-flex px-3.5 py-1 rounded-full text-[11px] font-black transition-all ${
                                activeAnatomyPin === 4
                                  ? "bg-[#D5FF38] text-[#0D0F12] scale-105"
                                  : "bg-[#065F46] text-white"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.ctaLabel}
                            </span>
                          </div>

                          {/* Callout Pins 1-6 */}
                          {POSTER_ANATOMY_PARTS.map((part) => {
                            const isHot = activeAnatomyPin === part.num;
                            return (
                              <button
                                key={part.num}
                                type="button"
                                onMouseEnter={() => setActiveAnatomyPin(part.num)}
                                onMouseLeave={() => setActiveAnatomyPin(null)}
                                onClick={() =>
                                  setActiveAnatomyPin((p) => (p === part.num ? null : part.num))
                                }
                                style={part.pinPosition}
                                className={`absolute w-6 h-6 rounded-full text-[11px] font-black border-2 border-[#101216] flex items-center justify-center transition-transform cursor-pointer ${
                                  isHot
                                    ? "bg-[#D5FF38] text-[#0D0F12] scale-115 shadow-[0_0_0_4px_rgba(213,255,56,0.22)]"
                                    : "bg-[#FACC15] text-[#111827]"
                                }`}
                                aria-label={`Inspect part ${part.num}: ${part.label}`}
                              >
                                {part.num}
                              </button>
                            );
                          })}
                        </div>

                        {/* Definitions 1-6 (Staggered Scroll Reveal) */}
                        <div className="space-y-2.5">
                          {POSTER_ANATOMY_PARTS.map((part, idx) => {
                            const isHot = activeAnatomyPin === part.num;
                            return (
                              <SmoothReveal
                                key={part.num}
                                y={14}
                                delay={idx * 0.045}
                                duration={0.48}
                                amount={0.08}
                              >
                                <div
                                  onMouseEnter={() => setActiveAnatomyPin(part.num)}
                                  onMouseLeave={() => setActiveAnatomyPin(null)}
                                  className={`flex items-start gap-3 p-1.5 rounded-lg transition-colors cursor-default ${
                                    isHot ? "bg-[#5B4DFF]/10 dark:bg-[#D5FF38]/10" : ""
                                  }`}
                                >
                                  <span
                                    className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                      isHot
                                        ? "bg-[#D5FF38] text-[#0D0F12]"
                                        : "bg-[#FACC15] text-[#111827]"
                                    }`}
                                  >
                                    {part.num}
                                  </span>
                                  <p className="text-xs sm:text-[13.5px] text-slate-700 dark:text-neutral-200 leading-snug">
                                    <strong className="text-slate-900 dark:text-white font-extrabold">
                                      {part.label}:
                                    </strong>{" "}
                                    {part.description}
                                  </p>
                                </div>
                              </SmoothReveal>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  </SmoothReveal>

                  {/* Section: Reading order hierarchy (Img 2 Fixed & Animated) */}
                  <SmoothReveal y={22} duration={0.62} amount={0.08}>
                    <div className="space-y-4">
                      <p className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed max-w-2xl">
                        Designers call the reading order{" "}
                        <strong className="text-slate-900 dark:text-white font-bold">
                          hierarchy
                        </strong>
                        . A good poster decides what you read first, second and third, so nobody
                        has to work it out. Here&apos;s the path your eye takes on one that works:
                      </p>

                      <div className="rounded-2xl bg-slate-50 dark:bg-[#111319] border border-slate-200/90 dark:border-white/[0.08] p-5 sm:p-7 grid grid-cols-1 md:grid-cols-[276px_1fr] gap-6 items-center">
                        {/* Aligned 3-Zone Poster + Animated S-Curve Eye-Scan Path */}
                        <div className="relative mx-auto w-full max-w-[252px] rounded-xl bg-[#101216] px-6 py-6 pl-7 text-white min-h-[310px] flex flex-col justify-between shadow-lg border border-white/[0.08]">
                          {/* Zone 1: Headline (Aligned directly with Badge 1) */}
                          <div className="relative z-10 pr-8">
                            <motion.span
                              animate={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      scale: [1.18, 1.18, 1, 1],
                                      boxShadow: [
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 0px rgba(250,204,21,0)",
                                        "0 0 0 0px rgba(250,204,21,0)",
                                      ],
                                    }
                              }
                              transition={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      duration: 4.5,
                                      times: [0, 0.22, 0.36, 1],
                                      repeat: Infinity,
                                    }
                              }
                              className={`absolute -left-10 top-1 w-6 h-6 rounded-full border-2 border-[#101216] text-[11px] font-black flex items-center justify-center z-30 transition-colors ${
                                activeEyeStep === 1
                                  ? "bg-[#D5FF38] text-[#0D0F12] scale-115"
                                  : "bg-[#FACC15] text-[#111827]"
                              }`}
                            >
                              1
                            </motion.span>
                            <div
                              style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", serif' }}
                              className={`text-[28px] font-bold leading-[0.98] tracking-tight transition-colors ${
                                activeEyeStep === 1 ? "text-[#D5FF38]" : "text-white"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.headline}
                            </div>
                          </div>

                          {/* Zone 2: When & Where (Aligned directly with Badge 2 — zero blank gap!) */}
                          <div className="relative z-10 pr-10 py-1">
                            <motion.span
                              animate={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      scale: [1, 1.18, 1.18, 1],
                                      boxShadow: [
                                        "0 0 0 0px rgba(250,204,21,0)",
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 0px rgba(250,204,21,0)",
                                      ],
                                    }
                              }
                              transition={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      duration: 4.5,
                                      times: [0, 0.36, 0.56, 0.72],
                                      repeat: Infinity,
                                    }
                              }
                              className={`absolute -left-10 top-1.5 w-6 h-6 rounded-full border-2 border-[#101216] text-[11px] font-black flex items-center justify-center z-30 transition-colors ${
                                activeEyeStep === 2
                                  ? "bg-[#D5FF38] text-[#0D0F12] scale-115"
                                  : "bg-[#FACC15] text-[#111827]"
                              }`}
                            >
                              2
                            </motion.span>
                            <div
                              className={`text-xs font-extrabold transition-colors ${
                                activeEyeStep === 2 ? "text-[#D5FF38]" : "text-emerald-400"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.compactSubtitle}
                            </div>
                            <div className="text-[11px] text-neutral-400 leading-snug mt-1">
                              {PRIMARY_POSTER_EVENT.detail}
                            </div>
                          </div>

                          {/* Zone 3: CTA Action (Aligned directly with Badge 3) */}
                          <div className="relative z-10">
                            <motion.span
                              animate={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      scale: [1, 1, 1.18, 1.18, 1],
                                      boxShadow: [
                                        "0 0 0 0px rgba(250,204,21,0)",
                                        "0 0 0 0px rgba(250,204,21,0)",
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 5px rgba(250,204,21,0.35)",
                                        "0 0 0 0px rgba(250,204,21,0)",
                                      ],
                                    }
                              }
                              transition={
                                shouldReduceMotion
                                  ? undefined
                                  : {
                                      duration: 4.5,
                                      times: [0, 0.72, 0.84, 0.96, 1],
                                      repeat: Infinity,
                                    }
                              }
                              className={`absolute -left-10 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full border-2 border-[#101216] text-[11px] font-black flex items-center justify-center z-30 transition-colors ${
                                activeEyeStep === 3
                                  ? "bg-[#D5FF38] text-[#0D0F12] scale-115"
                                  : "bg-[#FACC15] text-[#111827]"
                              }`}
                            >
                              3
                            </motion.span>
                            <span
                              className={`inline-flex px-4 py-1.5 rounded-full text-[11px] font-black transition-all ${
                                activeEyeStep === 3
                                  ? "bg-[#D5FF38] text-[#0D0F12] scale-105"
                                  : "bg-[#065F46] text-[#D5FF38]"
                              }`}
                            >
                              {PRIMARY_POSTER_EVENT.ctaLabel}
                            </span>
                          </div>

                          {/* Animated S-Curve Eye Scan Path */}
                          <svg
                            viewBox="0 0 252 310"
                            className="absolute inset-0 w-full h-full pointer-events-none z-20"
                            aria-hidden="true"
                          >
                            {/* Soft Glow Base Path */}
                            <path
                              d={EYE_SCAN_PATH}
                              fill="none"
                              stroke="rgba(239,68,68,0.28)"
                              strokeWidth="3"
                              strokeLinecap="round"
                            />

                            {/* Flowing Dashed Scan Trail */}
                            <motion.path
                              d={EYE_SCAN_PATH}
                              fill="none"
                              stroke="#EF4444"
                              strokeWidth="2.2"
                              strokeDasharray="5 5"
                              strokeLinecap="round"
                              animate={
                                shouldReduceMotion
                                  ? undefined
                                  : { strokeDashoffset: [0, -20] }
                              }
                              transition={
                                shouldReduceMotion
                                  ? undefined
                                  : { duration: 1.6, repeat: Infinity, ease: "linear" }
                              }
                            />

                            {/* Checkpoint Anchor Nodes (1 -> 2 -> 3) */}
                            {[
                              { cx: 192, cy: 48 },
                              { cx: 174, cy: 156 },
                              { cx: 122, cy: 268 },
                            ].map((pt, i) => (
                              <circle
                                key={i}
                                cx={pt.cx}
                                cy={pt.cy}
                                r="3.5"
                                fill="#101216"
                                stroke="#EF4444"
                                strokeWidth="1.75"
                              />
                            ))}

                            {/* Gliding Eye Focal Beacon */}
                            {shouldReduceMotion ? (
                              <circle
                                cx="122"
                                cy="268"
                                r="5.5"
                                fill="#EF4444"
                                stroke="#FFFFFF"
                                strokeWidth="1.5"
                              />
                            ) : (
                              <g>
                                <animateMotion
                                  path={EYE_SCAN_PATH}
                                  dur="4.5s"
                                  repeatCount="indefinite"
                                  keyPoints="0;0.5;0.5;1;1"
                                  keyTimes="0;0.38;0.54;0.88;1"
                                  calcMode="spline"
                                  keySplines="0.4 0 0.2 1;0 0 1 1;0.4 0 0.2 1;0 0 1 1"
                                />
                                <circle r="11" fill="rgba(239,68,68,0.28)">
                                  <animate
                                    attributeName="r"
                                    values="8;13;8"
                                    dur="1.4s"
                                    repeatCount="indefinite"
                                  />
                                </circle>
                                <circle
                                  r="5.5"
                                  fill="#EF4444"
                                  stroke="#FFFFFF"
                                  strokeWidth="1.75"
                                />
                              </g>
                            )}
                          </svg>
                        </div>

                        {/* Interactive Hierarchy Rules 1-3 (Staggered Scroll Reveal) */}
                        <div className="space-y-3">
                          {READING_ORDER_STEPS.map((step, idx) => {
                            const isHot = activeEyeStep === step.num;
                            return (
                              <SmoothReveal
                                key={step.num}
                                y={14}
                                delay={idx * 0.06}
                                duration={0.5}
                                amount={0.08}
                              >
                                <div
                                  onMouseEnter={() => setActiveEyeStep(step.num)}
                                  onMouseLeave={() => setActiveEyeStep(null)}
                                  className={`flex items-start gap-3 p-2 -mx-2 rounded-xl transition-colors cursor-default ${
                                    isHot ? "bg-[#5B4DFF]/10 dark:bg-[#D5FF38]/10" : ""
                                  }`}
                                >
                                  <span
                                    className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 mt-0.5 transition-colors ${
                                      isHot
                                        ? "bg-[#D5FF38] text-[#0D0F12]"
                                        : "bg-[#FACC15] text-[#111827]"
                                    }`}
                                  >
                                    {step.num}
                                  </span>
                                  <p className="text-xs sm:text-[13.5px] text-slate-700 dark:text-neutral-200 leading-snug font-medium">
                                    {step.text}
                                  </p>
                                </div>
                              </SmoothReveal>
                            );
                          })}
                          <p className="text-xs text-slate-500 dark:text-neutral-400 pt-1">
                            Everything else stays quiet on purpose.
                          </p>
                        </div>
                      </div>

                      <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
                        Size isn&apos;t the only lever. Weight (bold or light), color and space around
                        something all pull the eye. Use one or two of them on purpose, not all of
                        them at once.
                      </p>
                    </div>
                  </SmoothReveal>

                  {/* Section: WORDS TO KNOW (Staggered Card Reveals) */}
                  <div className="space-y-3">
                    <SmoothReveal y={16} duration={0.5} amount={0.08}>
                      <div className="text-[11px] font-extrabold uppercase tracking-[0.09em] text-slate-500 dark:text-neutral-400">
                        Words to know
                      </div>
                    </SmoothReveal>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {WORDS_TO_KNOW.map((item, idx) => (
                        <SmoothReveal
                          key={item.term}
                          y={18}
                          scale={0.985}
                          delay={idx * 0.055}
                          duration={0.54}
                          amount={0.08}
                        >
                          <div className="h-full rounded-xl border border-slate-200 dark:border-white/[0.1] bg-slate-50/50 dark:bg-[#111319] p-4 space-y-1">
                            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                              {item.term}
                            </h3>
                            <p className="text-xs sm:text-[13px] text-slate-600 dark:text-neutral-300 leading-relaxed">
                              {item.definition}
                            </p>
                          </div>
                        </SmoothReveal>
                      ))}
                    </div>
                  </div>

                  {/* Interactive Game 2: Squint Quiz */}
                  <div className="space-y-4">
                    <SmoothReveal y={18} duration={0.55} amount={0.08}>
                      <p className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed max-w-2xl">
                        Now train your eye. Which of these three gets read in the right order? Turn
                        on Squint to blur them, the way you&apos;d see a poster from across the
                        room.
                      </p>
                    </SmoothReveal>
                    <SquintQuizGame />
                  </div>

                  {/* Three Tests + See it on Real Websites (Staggered Reveals) */}
                  <div className="space-y-8">
                    <div className="space-y-4">
                      <SmoothReveal y={18} duration={0.55} amount={0.08}>
                        <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                          Three tests you can run on any design
                        </h2>
                      </SmoothReveal>

                      <div className="relative space-y-4 pl-2">
                        <div
                          aria-hidden="true"
                          className="absolute left-[13px] top-3 bottom-3 w-px border-l border-dashed border-slate-300 dark:border-white/[0.18]"
                        />
                        {THREE_DESIGN_TESTS.map((test, idx) => (
                          <SmoothReveal
                            key={test.num}
                            y={18}
                            delay={idx * 0.075}
                            duration={0.55}
                            amount={0.08}
                          >
                            <div className="relative flex items-start gap-3.5">
                              <span className="relative z-10 w-6 h-6 rounded-full bg-[#5B4DFF] text-white text-xs font-black flex items-center justify-center shrink-0 mt-0.5">
                                {test.num}
                              </span>
                              <div className="space-y-0.5">
                                <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                  {test.title}
                                </h3>
                                <p className="text-xs sm:text-[13.5px] text-slate-600 dark:text-neutral-300 leading-relaxed max-w-2xl">
                                  {test.description}
                                </p>
                              </div>
                            </div>
                          </SmoothReveal>
                        ))}
                      </div>
                    </div>

                    <div className="space-y-3">
                      <SmoothReveal y={18} duration={0.55} amount={0.08}>
                        <div>
                          <h2 className="text-lg sm:text-xl font-black text-slate-900 dark:text-white tracking-tight">
                            See it on real websites
                          </h2>
                          <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 mt-1">
                            Open these in a new tab and squint. Each one has a clear first, second
                            and third thing to look at.
                          </p>
                        </div>
                      </SmoothReveal>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {REAL_WEBSITE_SKETCHES.map((site, idx) => (
                          <SmoothReveal
                            key={site.domain}
                            y={20}
                            scale={0.985}
                            delay={idx * 0.08}
                            duration={0.58}
                            amount={0.08}
                          >
                            <a
                              href={site.href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="group rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-50/60 dark:bg-[#111319] overflow-hidden hover:border-[#5B4DFF] dark:hover:border-[#D5FF38] transition-colors block"
                            >
                              {/* Browser Chrome Bar */}
                              <div className="px-3 py-2 border-b border-slate-200 dark:border-white/[0.1] flex items-center gap-2 bg-white dark:bg-[#181B22]">
                                <div className="flex items-center gap-1.5 shrink-0">
                                  <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
                                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400" />
                                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400" />
                                </div>
                                <div className="flex-1 text-center text-[11px] font-semibold text-slate-600 dark:text-neutral-300 bg-slate-100 dark:bg-white/[0.06] rounded-md py-0.5 flex items-center justify-center gap-1">
                                  <span>{site.domain}</span>
                                  <ExternalLink className="w-2.5 h-2.5 opacity-60 group-hover:opacity-100" />
                                </div>
                              </div>

                              {/* Coded Layout Sketch Body */}
                              <div className="p-4 space-y-3 relative min-h-[160px]">
                                <div className="flex items-center justify-between">
                                  <span
                                    style={{ backgroundColor: site.brandColor }}
                                    className="w-10 h-2.5 rounded-full"
                                  />
                                  <div className="flex gap-1.5">
                                    <span className="w-5 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" />
                                    <span className="w-5 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" />
                                    <span className="w-5 h-1.5 rounded-full bg-slate-300 dark:bg-white/20" />
                                  </div>
                                </div>

                                <div className="space-y-1.5 pt-1">
                                  <div className="h-3 w-4/5 rounded bg-slate-800 dark:bg-white/85" />
                                  <div className="h-3 w-3/5 rounded bg-slate-800 dark:bg-white/85" />
                                  <div className="h-2 w-11/12 rounded bg-slate-300 dark:bg-white/20" />
                                  <div className="h-2 w-2/3 rounded bg-slate-300 dark:bg-white/20" />
                                </div>

                                {site.buttonStyle === "outline-pair" ? (
                                  <div className="flex items-center gap-2 pt-1">
                                    <span
                                      style={{ backgroundColor: site.brandColor }}
                                      className="h-5 w-14 rounded-full"
                                    />
                                    <span className="h-5 w-14 rounded-full border border-slate-300 dark:border-white/25" />
                                  </div>
                                ) : (
                                  <div className="pt-1">
                                    <span
                                      style={{ backgroundColor: site.brandColor }}
                                      className="inline-block h-2.5 w-20 rounded-full"
                                    />
                                  </div>
                                )}

                                <span className="absolute bottom-2 right-3 text-[9px] font-extrabold uppercase tracking-wider text-slate-400 dark:text-neutral-500">
                                  Layout Sketch
                                </span>
                              </div>
                            </a>
                          </SmoothReveal>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* BUILD IT Assignment Card */}
                  <SmoothReveal y={24} duration={0.62} amount={0.08}>
                    <div className="relative rounded-2xl border-2 border-slate-900 dark:border-[#D5FF38] bg-[#FAF2D8] dark:bg-[#191711] p-5 sm:p-7 pt-7 sm:pt-8 shadow-[4px_4px_0_#0f172a] dark:shadow-[4px_4px_0_#D5FF38] space-y-4">
                      {/* Floating BUILD IT Badge */}
                      <div className="absolute -top-3.5 left-5 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#F97352] border-2 border-slate-900 dark:border-[#14171D] text-slate-950 text-[11px] font-black uppercase tracking-wider">
                        <Hammer className="w-3 h-3" aria-hidden="true" />
                        <span>{BUILD_IT_CHALLENGE.badge}</span>
                      </div>

                      <div className="space-y-2">
                        <h2 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
                          {BUILD_IT_CHALLENGE.title}
                        </h2>
                        <p className="text-xs sm:text-sm text-slate-800 dark:text-neutral-200 leading-relaxed max-w-2xl">
                          {BUILD_IT_CHALLENGE.description}
                        </p>
                      </div>

                      <div className="space-y-2.5 pt-1">
                        {BUILD_IT_CHALLENGE.steps.map((stepText, idx) => {
                          const stepNum = idx + 1;
                          const isDone = !!checkedBuildSteps[stepNum];
                          return (
                            <SmoothReveal
                              key={stepNum}
                              y={12}
                              delay={idx * 0.045}
                              duration={0.45}
                              amount={0.05}
                            >
                              <button
                                type="button"
                                onClick={() =>
                                  setCheckedBuildSteps((prev) => ({
                                    ...prev,
                                    [stepNum]: !prev[stepNum],
                                  }))
                                }
                                className="w-full flex items-start gap-3 text-left group cursor-pointer"
                              >
                                <span
                                  className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center shrink-0 transition-colors ${
                                    isDone
                                      ? "bg-[#059669] text-white"
                                      : "bg-slate-900 dark:bg-[#D5FF38] text-white dark:text-[#0D0F12]"
                                  }`}
                                >
                                  {isDone ? <Check className="w-3.5 h-3.5 stroke-[3]" /> : stepNum}
                                </span>
                                <span
                                  className={`text-xs sm:text-sm font-medium leading-snug pt-0.5 transition-opacity ${
                                    isDone
                                      ? "line-through text-slate-500 dark:text-neutral-400"
                                      : "text-slate-900 dark:text-neutral-100 group-hover:underline"
                                  }`}
                                >
                                  {stepText}
                                </span>
                              </button>
                            </SmoothReveal>
                          );
                        })}
                      </div>

                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={handleLoadBuildPreset}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 dark:bg-[#D5FF38] text-white dark:text-[#0D0F12] font-extrabold text-xs hover:opacity-90 active:scale-[0.98] transition-all cursor-pointer"
                        >
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>
                            Try &ldquo;{BUILD_IT_CHALLENGE.starterHeadline}&rdquo; in Poster Maker ↑
                          </span>
                        </button>
                      </div>
                    </div>
                  </SmoothReveal>
                </div>
              ) : (
                /* Other Unit 1 Lessons 1.2–1.8 Compact Workspace with Video Slot Ready */
                <div className="rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200 dark:border-white/[0.08] p-5 space-y-3">
                  <div className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Lesson {activeLesson.code} Summary
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                    {activeLesson.summary}
                  </p>
                  <button
                    type="button"
                    onClick={() => handleSelectNav("1.1")}
                    className="inline-flex items-center gap-1.5 text-xs font-extrabold text-[#5B4DFF] dark:text-[#D5FF38] hover:underline cursor-pointer"
                  >
                    <span>Explore Lesson 1.1 interactive games →</span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
