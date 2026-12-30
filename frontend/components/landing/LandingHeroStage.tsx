"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import {
  motion,
  useTransform,
  type MotionValue,
} from "framer-motion";
import { ArrowUpRight } from "lucide-react";

interface LandingHeroStageProps {
  shouldReduceMotion: boolean;
  heroScrollProgress: MotionValue<number>;
}

const BUTTER_EXPO_EASE = [0.24, 0.92, 0.28, 1] as const;
const BUTTER_OPACITY_EASE = [0.22, 1, 0.36, 1] as const;

const ONEFIN_CARD_SPRING = {
  duration: 1.45,
  ease: BUTTER_EXPO_EASE,
  delay: 0.08,
  opacity: { duration: 0.46, ease: BUTTER_OPACITY_EASE, delay: 0.08 },
};

const ONEFIN_BEHIND_SPRING = {
  duration: 1.54,
  ease: BUTTER_EXPO_EASE,
  delay: 0.14,
  opacity: { duration: 0.48, ease: BUTTER_OPACITY_EASE, delay: 0.14 },
};

const ONEFIN_PHONE_SPRING = {
  duration: 1.36,
  ease: BUTTER_EXPO_EASE,
  delay: 0.03,
  opacity: { duration: 0.42, ease: BUTTER_OPACITY_EASE, delay: 0.03 },
};

const HOVER_TRANSITION = {
  type: "spring" as const,
  stiffness: 280,
  damping: 24,
  mass: 0.65,
};

const GPU_LAYER_STYLE = {
  willChange: "transform, opacity",
  backfaceVisibility: "hidden" as const,
  WebkitBackfaceVisibility: "hidden" as const,
};

const GPU_CARD_STYLE = {
  ...GPU_LAYER_STYLE,
  transformOrigin: "center center",
};

export default function LandingHeroStage({
  shouldReduceMotion,
  heroScrollProgress,
}: LandingHeroStageProps) {
  // Gentle scroll-linked depth when scrolling past the hero
  const phoneParallaxY = useTransform(heroScrollProgress, [0, 1], [0, 24]);
  const glassAuraScale = useTransform(heroScrollProgress, [0, 1], [1, 0.96]);
  const leftCardsScrollX = useTransform(heroScrollProgress, [0, 1], [0, -32]);
  const rightCardsScrollX = useTransform(heroScrollProgress, [0, 1], [0, 32]);
  const cardsScrollY = useTransform(heroScrollProgress, [0, 1], [0, -36]);

  return (
    <div
      data-testid="landing-hero-ShowcaseStage"
      className="scHeroPhoneStage relative w-full max-w-[1160px] mx-auto flex items-end justify-center pt-10 sm:pt-14 lg:pt-16 pb-4 sm:pb-6 select-none"
    >
      {/* ── Frosted Glass Containment Frame Behind Phone ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[15%] sm:top-[17%] bottom-[10%] flex justify-center z-0"
      >
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 56, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={shouldReduceMotion ? { duration: 0.01 } : ONEFIN_PHONE_SPRING}
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, scale: glassAuraScale }
          }
          className="scHeroGlassAura"
        />
      </div>

      {/* ── Phone & Tightly Layered Cards Cluster (Matching onefin.framer.website) ── */}
      <div className="relative z-10 w-[214px] sm:w-[262px] md:w-[292px] lg:w-[318px] mx-auto flex justify-center">
        {/* ════════════════════════════════════════════════════════════════
            LEFT BEHIND CARD (Onefin "Your Balance" Arc & Tilt): HACKATHONS
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, x: leftCardsScrollX, y: cardsScrollY }
          }
          className="absolute top-0 sm:top-[5%] -left-[60px] sm:-left-[184px] md:-left-[220px] lg:-left-[244px] z-10 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: -210, y: -70, rotate: -36, scale: 0.92 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: -12, scale: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0.01 } : ONEFIN_BEHIND_SPRING
            }
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -5, rotate: -9, scale: 1.03, transition: HOVER_TRANSITION }
            }
            style={GPU_CARD_STYLE}
          >
            <Link
              href="/explore?tab=events"
              data-testid="hero-card-hackathons"
              className="scHeroFloatingCard block w-[154px] sm:w-[232px] lg:w-[262px] rounded-[18px] sm:rounded-[24px] p-2.5 sm:p-3.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5 sm:mb-2">
                <span className="text-[11px] sm:text-xs font-bold tracking-tight text-white">
                  Hackathons
                </span>
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#D5FF38] text-[#080A06] text-[9px] sm:text-[10px] font-extrabold leading-none">
                  Live
                </span>
              </div>

              {/* Image-2 Hackathon Banner Thumbnail */}
              <div className="relative w-full h-[44px] sm:h-[64px] rounded-xl overflow-hidden border border-white/10 bg-[#0B0D09] mb-1.5 sm:mb-2">
                <Image
                  src="/images/events-showcase/ai-hackathon-banner.jpg"
                  alt="India's voice-first hackathon card"
                  fill
                  sizes="262px"
                  priority
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-1 sm:bottom-1.5 left-1.5 sm:left-2 right-1.5 sm:right-2 flex items-center justify-between gap-1">
                  <span className="text-[8.5px] sm:text-[10.5px] font-bold text-white whitespace-nowrap">
                    ₹30L* Pool
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#D5FF38] text-black text-[8px] sm:text-[9px] font-extrabold shrink-0">
                    Register
                    <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#1A1C19] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                  <Image
                    src="/images/hub/gold_trophy.png"
                    alt="Competitions trophy"
                    width={22}
                    height={22}
                    className="object-contain"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[9.5px] sm:text-[11px] font-semibold text-neutral-200 whitespace-nowrap">
                    Voice-First &amp; Campus
                  </p>
                  <p className="text-[8px] sm:text-[9.5px] text-neutral-400 whitespace-nowrap">
                    Tech competitions
                  </p>
                </div>
              </div>
            </Link>
          </motion.div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════
            LEFT FRONT STRIP (Onefin "$27,40K /week" Motion): SCHOLARSHIPS
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, x: leftCardsScrollX, y: cardsScrollY }
          }
          className="absolute top-[42%] sm:top-[44%] -left-[60px] sm:-left-[136px] md:-left-[156px] lg:-left-[174px] z-30 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: -100, y: -82, rotate: -5, scale: 0.92 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: 9, scale: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0.01 } : ONEFIN_CARD_SPRING
            }
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -5, rotate: 6, scale: 1.035, transition: HOVER_TRANSITION }
            }
            style={GPU_CARD_STYLE}
          >
            <Link
              href="/explore?tab=scholarships"
              data-testid="hero-card-scholarships"
              className="scHeroFloatingStrip flex items-center justify-between gap-1.5 sm:gap-3 w-[166px] sm:w-[238px] lg:w-[264px] rounded-[15px] sm:rounded-[20px] px-2 sm:px-3.5 py-2 sm:py-2.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#1A1C19] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                  <Image
                    src="/images/hub/scholarships.png"
                    alt="Verified scholarships icon"
                    width={32}
                    height={32}
                    priority
                    className="object-contain group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] sm:text-[14px] font-extrabold text-white tracking-tight whitespace-nowrap">
                    Scholarships
                  </p>
                  <p className="text-[8.5px] sm:text-[10.5px] text-neutral-300 font-medium truncate">
                    Grants &amp; aid
                  </p>
                </div>
              </div>

              <span className="shrink-0 inline-flex items-center px-2 sm:px-3.5 py-1 sm:py-1.5 rounded-full bg-[#D5FF38] text-[#080A06] text-[9px] sm:text-[11px] font-black tracking-tight group-hover:bg-white transition-colors">
                View
              </span>
            </Link>
          </motion.div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════
            CENTER SMARTPHONE MOCKUP (Raised Higher Up Toward Navbar + Image 2)
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, y: phoneParallaxY }
          }
          className="relative z-20 w-full -mt-2 sm:-mt-3 lg:-mt-4"
        >
          <motion.div
            data-testid="hero-phone-mockup"
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: 118, scale: 0.96 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0.01 } : ONEFIN_PHONE_SPRING
            }
            style={{ ...GPU_LAYER_STYLE, transformOrigin: "center bottom" }}
            className="scHeroPhoneFrame relative w-full rounded-t-[36px] sm:rounded-t-[44px] lg:rounded-t-[48px] p-[6px] sm:p-[8px] pb-0 overflow-hidden"
          >
            {/* Inner OLED Bezel */}
            <div className="relative w-full h-[clamp(275px,40vh,340px)] sm:h-[clamp(285px,44vh,460px)] rounded-t-[30px] sm:rounded-t-[37px] lg:rounded-t-[40px] bg-[#000000] overflow-hidden">
              {/* Top Dynamic Island Pill */}
              <div className="pointer-events-none absolute top-2.5 sm:top-3 left-1/2 -translate-x-1/2 z-30 flex items-center justify-center px-3.5 sm:px-4 py-1 rounded-full bg-[#090B07] border border-white/15 shadow-[0_6px_18px_rgba(0,0,0,0.85)]">
                <span className="text-[8.5px] sm:text-[9.5px] font-bold tracking-[0.06em] text-white/95 whitespace-nowrap">
                  SkillsCatalyst
                </span>
              </div>

              {/* Ambient Top Screen Highlight */}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 top-0 h-14 bg-gradient-to-b from-[#D5FF38]/[0.11] via-[#D5FF38]/[0.03] to-transparent z-20"
              />

              {/* Mobile Dashboard Screenshot (Image 2) */}
              <div className="relative w-full h-full pt-6 sm:pt-7 bg-[#000000]">
                <Image
                  src="/images/landing/mobile-dashboard-hero.jpg"
                  alt="SkillsCatalyst mobile dashboard displaying hackathons banner, tech stories, roadmaps, scholarships, competitions, DSA sheets, and aptitude modules"
                  width={485}
                  height={916}
                  priority
                  draggable={false}
                  className="w-full h-auto block select-none object-cover object-top"
                />
              </div>
            </div>
          </motion.div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════
            RIGHT BEHIND CHIP (Clear Above Interview Prep): ROADMAPS
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, x: rightCardsScrollX, y: cardsScrollY }
          }
          className="hidden sm:block absolute top-[2%] md:top-[2%] -right-[136px] md:-right-[168px] lg:-right-[190px] z-10 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: 185, y: -115, rotate: -17, scale: 0.92 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: -11.5, scale: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0.01 } : ONEFIN_BEHIND_SPRING
            }
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -5, rotate: -8, scale: 1.04, transition: HOVER_TRANSITION }
            }
            style={GPU_CARD_STYLE}
          >
            <Link
              href="/career-path"
              data-testid="hero-card-roadmaps-chip"
              className="scHeroFloatingStrip inline-flex items-center gap-2 px-3 py-2 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <div className="relative w-6 h-6 rounded-lg bg-[#1A1C19] border border-white/15 flex items-center justify-center overflow-hidden">
                <Image
                  src="/images/hub/practice_checklist.png"
                  alt="Practice roadmaps badge"
                  width={20}
                  height={20}
                  className="object-contain"
                />
              </div>
              <div className="text-left">
                <p className="text-[10.5px] font-bold text-white leading-tight">
                  Roadmaps
                </p>
                <p className="text-[9.5px] font-semibold text-[#D5FF38] leading-tight">
                  DSA · Aptitude
                </p>
              </div>
            </Link>
          </motion.div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════
            RIGHT FRONT CARD (Onefin "Total expense $6,850" Motion): INTERVIEW PREP
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { ...GPU_LAYER_STYLE, z: 0, x: rightCardsScrollX, y: cardsScrollY }
          }
          className="absolute top-[26%] sm:top-[20%] md:top-[21%] -right-[60px] sm:-right-[164px] md:-right-[194px] lg:-right-[218px] z-30 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: 205, y: -250, rotate: 24, scale: 0.92 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: 17, scale: 1 }}
            transition={
              shouldReduceMotion ? { duration: 0.01 } : ONEFIN_CARD_SPRING
            }
            whileHover={
              shouldReduceMotion
                ? undefined
                : { y: -5, rotate: 14, scale: 1.03, transition: HOVER_TRANSITION }
            }
            style={GPU_CARD_STYLE}
          >
            <Link
              href="/career/aptitude"
              data-testid="hero-card-interview-prep"
              className="scHeroFloatingCard block w-[166px] sm:w-[238px] lg:w-[268px] rounded-[18px] sm:rounded-[24px] p-2.5 sm:p-4 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            >
              <div className="flex items-start justify-between gap-2 mb-2.5">
                <div className="min-w-0">
                  <p className="text-[9.5px] sm:text-[10.5px] font-semibold text-[#D5FF38] leading-tight">
                    Placement Hub
                  </p>
                  <p className="text-[12px] sm:text-[15px] font-black text-white tracking-tight leading-snug mt-0.5">
                    Interview Preparation
                  </p>
                </div>
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-[#1A1C19] border border-white/15 flex items-center justify-center shrink-0 overflow-hidden">
                  <Image
                    src="/images/hub/interview.png"
                    alt="Interview preparation 3D icon"
                    width={28}
                    height={28}
                    priority
                    className="object-contain group-hover:scale-110 transition-transform duration-300"
                  />
                </div>
              </div>

              {/* Mini Track Columns (Tall Ascending Chart Bars) */}
              <div className="flex items-end justify-between gap-1.5 sm:gap-2 h-[48px] sm:h-[66px] px-1.5 pt-1.5 rounded-xl bg-black/50 border border-white/[0.08]">
                {[
                  { label: "DSA", h: "h-[54%]", active: false },
                  { label: "Apt", h: "h-[82%]", active: true },
                  { label: "Log", h: "h-[68%]", active: false },
                  { label: "Vrb", h: "h-[92%]", active: true },
                  { label: "ATS", h: "h-[76%]", active: false },
                  { label: "AI", h: "h-[100%]", active: true },
                ].map((bar) => (
                  <div
                    key={bar.label}
                    className="flex-1 h-full flex flex-col justify-end items-center gap-1 pb-1"
                  >
                    <div
                      className={`w-full rounded-t-md transition-transform duration-300 group-hover:scale-y-105 origin-bottom ${bar.h} ${
                        bar.active
                          ? "bg-gradient-to-t from-[#9FD808] to-[#D5FF38]"
                          : "bg-white/20"
                      }`}
                    />
                  </div>
                ))}
              </div>

              <div className="mt-2 flex items-center justify-between text-[9px] sm:text-[10.5px] text-neutral-300 font-medium">
                <span className="truncate">Aptitude · Reasoning · Verbal</span>
                <ArrowUpRight
                  className="w-3.5 h-3.5 text-[#D5FF38] shrink-0"
                  aria-hidden="true"
                />
              </div>
            </Link>
          </motion.div>
        </motion.div>
      </div>
    </div>
  );
}
