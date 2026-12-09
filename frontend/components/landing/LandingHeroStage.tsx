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

const SPRING_SIDE_POP = {
  type: "spring" as const,
  stiffness: 152,
  damping: 19,
  mass: 0.88,
};

const PHONE_RISE_EASE: [number, number, number, number] = [0.16, 1, 0.3, 1];

export default function LandingHeroStage({
  shouldReduceMotion,
  heroScrollProgress,
}: LandingHeroStageProps) {
  // Subtle scroll-linked parallax on wrapper layers (kept separate from entrance transform)
  const phoneParallaxY = useTransform(heroScrollProgress, [0, 1], [0, 48]);
  const glassAuraScale = useTransform(heroScrollProgress, [0, 1], [1, 0.94]);
  const leftCardsScrollX = useTransform(heroScrollProgress, [0, 1], [0, -56]);
  const rightCardsScrollX = useTransform(heroScrollProgress, [0, 1], [0, 56]);
  const cardsScrollY = useTransform(heroScrollProgress, [0, 1], [0, -28]);

  return (
    <div
      data-testid="landing-hero-ShowcaseStage"
      className="scHeroPhoneStage relative w-full max-w-[1040px] mx-auto flex items-end justify-center pt-2 sm:pt-4 pb-6 sm:pb-8 select-none"
    >
      {/* ── Frosted Acid-Lime & Black Aura Containment Frame Behind Phone ── */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-[20%] bottom-[12%] flex justify-center z-0"
      >
        <motion.div
          initial={shouldReduceMotion ? false : { opacity: 0, y: 54, scale: 0.94 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={
            shouldReduceMotion
              ? { duration: 0.01 }
              : { duration: 0.85, ease: PHONE_RISE_EASE, delay: 0.1 }
          }
          style={shouldReduceMotion ? undefined : { scale: glassAuraScale }}
          className="scHeroGlassAura"
        />
      </div>

      {/* ── Phone & Tightly Anchored Left/Right Feature Cards Cluster ── */}
      <div className="relative z-10 w-[216px] sm:w-[266px] md:w-[296px] lg:w-[322px] mx-auto flex justify-center">
        {/* ════════════════════════════════════════════════════════════════
            LEFT CARD 1 (Upper-Left): HACKATHONS
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { x: leftCardsScrollX, y: cardsScrollY }
          }
          className="absolute -top-[10%] sm:-top-[2%] -left-[78px] sm:-left-[162px] md:-left-[214px] lg:-left-[244px] z-30 sm:z-10 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: -165, y: 18, rotate: -15, scale: 0.9 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: -6.5, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { ...SPRING_SIDE_POP, delay: 0.22 }
            }
            whileHover={
              shouldReduceMotion ? undefined : { y: -5, rotate: -4.5, scale: 1.03 }
            }
            style={{ transformOrigin: "center center" }}
          >
            <Link
              href="/explore?tab=events"
              data-testid="hero-card-hackathons"
              className="scHeroFloatingCard block w-[158px] sm:w-[216px] lg:w-[244px] rounded-[16px] sm:rounded-[22px] p-2.5 sm:p-3 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
            >
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <span className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-bold tracking-tight text-white">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF38] shrink-0" />
                  Hackathons
                </span>
                <span className="px-1.5 sm:px-2 py-0.5 rounded-full bg-[#D5FF38] text-[#080A06] text-[9px] sm:text-[10px] font-extrabold leading-none">
                  Live
                </span>
              </div>

              {/* Image-2 Hackathon Banner Thumbnail */}
              <div className="relative w-full h-[46px] sm:h-[60px] rounded-xl overflow-hidden border border-white/10 bg-[#0B0D09] mb-1.5 sm:mb-2">
                <Image
                  src="/images/events-showcase/ai-hackathon-banner.jpg"
                  alt="India's voice-first hackathon card"
                  fill
                  sizes="244px"
                  priority
                  className="object-cover object-center group-hover:scale-105 transition-transform duration-300"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-transparent" />
                <div className="absolute bottom-1 sm:bottom-1.5 left-1.5 sm:left-2 right-1.5 sm:right-2 flex items-center justify-between gap-1">
                  <span className="text-[8.5px] sm:text-[10px] font-bold text-white whitespace-nowrap">
                    ₹30L* Pool
                  </span>
                  <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#D5FF38] text-black text-[8px] sm:text-[8.5px] font-extrabold shrink-0">
                    Register
                    <ArrowUpRight className="w-2.5 h-2.5" aria-hidden="true" />
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="relative w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-[#1B1F16] border border-[#D5FF38]/25 flex items-center justify-center shrink-0 overflow-hidden">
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
            LEFT CARD 2 (Mid-Left Foreground Strip): SCHOLARSHIPS
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { x: leftCardsScrollX, y: cardsScrollY }
          }
          className="absolute bottom-[38%] sm:bottom-[34%] -left-[78px] sm:-left-[144px] md:-left-[192px] lg:-left-[220px] z-30 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: -155, y: 14, rotate: 12, scale: 0.9 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: 3.5, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { ...SPRING_SIDE_POP, delay: 0.34 }
            }
            whileHover={
              shouldReduceMotion ? undefined : { y: -4, rotate: 1.5, scale: 1.035 }
            }
            style={{ transformOrigin: "center center" }}
          >
            <Link
              href="/explore?tab=scholarships"
              data-testid="hero-card-scholarships"
              className="scHeroFloatingStrip flex items-center justify-between gap-1.5 sm:gap-3 w-[178px] sm:w-[232px] lg:w-[258px] rounded-[15px] sm:rounded-[20px] px-2 sm:px-3.5 py-2 sm:py-2.5 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
            >
              <div className="flex items-center gap-1.5 sm:gap-2.5 min-w-0">
                <div className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-[#1A1E15] border border-[#D5FF38]/30 flex items-center justify-center shrink-0 overflow-hidden">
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
                  <p className="text-[11px] sm:text-[13.5px] font-extrabold text-white tracking-tight whitespace-nowrap">
                    Scholarships
                  </p>
                  <p className="text-[8.5px] sm:text-[10.5px] text-[#D5FF38]/90 font-medium truncate">
                    Grants &amp; aid
                  </p>
                </div>
              </div>

              <span className="shrink-0 inline-flex items-center px-2 sm:px-3 py-1 sm:py-1.5 rounded-full bg-[#D5FF38] text-[#080A06] text-[9px] sm:text-[11px] font-black tracking-tight group-hover:bg-white transition-colors">
                View
              </span>
            </Link>
          </motion.div>
        </motion.div>

        {/* ════════════════════════════════════════════════════════════════
            CENTER SMARTPHONE MOCKUP (Pops Up From Bottom + Image 2 Inside)
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={shouldReduceMotion ? undefined : { y: phoneParallaxY }}
          className="relative z-20 w-full"
        >
          <motion.div
            data-testid="hero-phone-mockup"
            initial={
              shouldReduceMotion ? false : { opacity: 0, y: 165, scale: 0.93 }
            }
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { duration: 0.88, ease: PHONE_RISE_EASE, delay: 0.05 }
            }
            className="scHeroPhoneFrame relative w-full rounded-t-[36px] sm:rounded-t-[44px] lg:rounded-t-[48px] p-[6px] sm:p-[8px] pb-0 overflow-hidden"
          >
            {/* Inner OLED Bezel */}
            <div className="relative w-full h-[clamp(305px,44vh,350px)] sm:h-[clamp(345px,52vh,490px)] rounded-t-[30px] sm:rounded-t-[37px] lg:rounded-t-[40px] bg-[#000000] overflow-hidden">
              {/* Top Dynamic Island Pill */}
              <div className="pointer-events-none absolute top-2.5 sm:top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-1.5 px-3 sm:px-3.5 py-1 rounded-full bg-[#090B07] border border-[#D5FF38]/30 shadow-[0_6px_18px_rgba(0,0,0,0.85)]">
                <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF38]" />
                <span className="text-[8.5px] sm:text-[9.5px] font-bold tracking-[0.06em] text-white/95 whitespace-nowrap">
                  SkillsCatalyst
                </span>
              </div>

              {/* Ambient Top Screen Acid-Lime Highlight */}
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
            RIGHT UPPER COMPANION CHIP (Behind Right Phone Edge)
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { x: rightCardsScrollX, y: cardsScrollY }
          }
          className="hidden sm:block absolute top-[13%] -right-[132px] md:-right-[168px] lg:-right-[194px] z-10 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: 135, y: 12, rotate: 14, scale: 0.9 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: 6.5, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { ...SPRING_SIDE_POP, delay: 0.28 }
            }
            whileHover={
              shouldReduceMotion ? undefined : { y: -4, rotate: 4, scale: 1.04 }
            }
          >
            <Link
              href="/career-path"
              data-testid="hero-card-roadmaps-chip"
              className="scHeroFloatingStrip inline-flex items-center gap-2 px-3 py-2 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
            >
              <div className="relative w-6 h-6 rounded-lg bg-[#1A1E15] border border-[#D5FF38]/25 flex items-center justify-center overflow-hidden">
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
            RIGHT CARD (Lower-Right Foreground): INTERVIEW PREPARATION
           ════════════════════════════════════════════════════════════════ */}
        <motion.div
          style={
            shouldReduceMotion
              ? undefined
              : { x: rightCardsScrollX, y: cardsScrollY }
          }
          className="absolute bottom-[28%] sm:bottom-[31%] -right-[74px] sm:-right-[160px] md:-right-[212px] lg:-right-[244px] z-30 pointer-events-auto"
        >
          <motion.div
            initial={
              shouldReduceMotion
                ? false
                : { opacity: 0, x: 165, y: 22, rotate: -14, scale: 0.9 }
            }
            animate={{ opacity: 1, x: 0, y: 0, rotate: -6, scale: 1 }}
            transition={
              shouldReduceMotion
                ? { duration: 0.01 }
                : { ...SPRING_SIDE_POP, delay: 0.4 }
            }
            whileHover={
              shouldReduceMotion ? undefined : { y: -5, rotate: -3.5, scale: 1.03 }
            }
            style={{ transformOrigin: "center center" }}
          >
            <Link
              href="/career/aptitude"
              data-testid="hero-card-interview-prep"
              className="scHeroFloatingCard block w-[162px] sm:w-[224px] lg:w-[254px] rounded-[18px] sm:rounded-[22px] p-2.5 sm:p-4 text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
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
                <div className="w-7 h-7 sm:w-9 sm:h-9 rounded-xl bg-[#1A1E15] border border-[#D5FF38]/25 flex items-center justify-center shrink-0 overflow-hidden">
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

              {/* Mini Track Columns (Matching Reference Card Chart Rhythm in Acid Lime & Black) */}
              <div className="flex items-end justify-between gap-1.5 sm:gap-2 h-[42px] sm:h-[56px] px-1 pt-1 rounded-xl bg-black/45 border border-white/[0.06]">
                {[
                  { label: "DSA", h: "h-[54%]", active: false },
                  { label: "Apt", h: "h-[82%]", active: true },
                  { label: "Log", h: "h-[66%]", active: false },
                  { label: "Vrb", h: "h-[92%]", active: true },
                  { label: "ATS", h: "h-[74%]", active: false },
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

              <div className="mt-2 flex items-center justify-between text-[9px] sm:text-[10px] text-neutral-300 font-medium">
                <span className="truncate">Aptitude · Reasoning · Verbal</span>
                <ArrowUpRight
                  className="w-3 h-3 text-[#D5FF38] shrink-0"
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
