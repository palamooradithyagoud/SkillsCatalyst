"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Plus,
  Clock,
  X,
} from "lucide-react";
import Home3DIcon from "@/components/icons/Home3DIcon";
import CatalogIcon from "@/components/icons/CatalogIcon";
import SkillBitsIcon from "@/components/icons/SkillBitsIcon";
import ExploreIcon from "@/components/icons/ExploreIcon";
import {
  DOWNBAR_NAV_CLASS,
  DOWNBAR_CIRCLE_SIZE_CLASS,
  DOWNBAR_PILL_BASE_CLASS,
  DOWNBAR_TAB_CLASS,
  DOWNBAR_ICON_SIZE_CLASS,
  DOWNBAR_LABEL_CLASS,
} from "@/components/mobile/downbarStyles";

interface DockItem {
  id: string;
  name: string;
  url: string;
  icon: React.ElementType;
}

const DOCK_ITEMS: DockItem[] = [
  { id: "home", name: "Home", url: "/dashboard", icon: Home3DIcon },
  { id: "skillbits", name: "SkillBits", url: "/skillbits", icon: SkillBitsIcon },
  { id: "catalog", name: "Catalog", url: "/roadmaps", icon: CatalogIcon },
  { id: "explore", name: "Explore", url: "/explore", icon: ExploreIcon },
];

function AiMentorCardArt() {
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 min-[390px]:w-12 min-[390px]:h-12 shrink-0" fill="none" aria-hidden="true">
      <line x1="24" y1="7" x2="24" y2="14" stroke="#D5FF38" strokeWidth="2.4" strokeLinecap="round" />
      <circle cx="24" cy="6" r="3" fill="#D5FF38" />
      <path d="M35 8L36.2 10.6L38.8 11.8L36.2 13L35 15.6L33.8 13L31.2 11.8L33.8 10.6Z" fill="#D5FF38" />
      <rect x="6" y="23" width="4" height="8" rx="2" fill="#D5FF38" />
      <rect x="38" y="23" width="4" height="8" rx="2" fill="#D5FF38" />
      <rect x="9" y="14" width="30" height="24" rx="11" fill="#F8FAFC" stroke="#D5FF38" strokeWidth="2" />
      <rect x="13" y="19" width="22" height="14" rx="7" fill="#181C24" />
      <circle cx="19" cy="24.5" r="1.8" fill="#FFFFFF" />
      <circle cx="29" cy="24.5" r="1.8" fill="#FFFFFF" />
      <path d="M21 28.5C22.2 30 25.8 30 27 28.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
      <rect x="17" y="39" width="14" height="3.5" rx="1.75" fill="#D5FF38" />
    </svg>
  );
}

function TodoListCardArt() {
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 min-[390px]:w-12 min-[390px]:h-12 shrink-0" fill="none" aria-hidden="true">
      <g transform="rotate(-7 24 24)">
        <rect x="12" y="10" width="25" height="31" rx="4.5" fill="#0F172A" fillOpacity="0.45" transform="translate(2 2)" />
        <rect x="11" y="9" width="25" height="31" rx="4.5" fill="#F8FAFC" />
        <rect x="18" y="6" width="11" height="5.5" rx="2.5" fill="#D5FF38" />
        <circle cx="23.5" cy="7.5" r="1.1" fill="#111827" />
        <rect x="15" y="16" width="6" height="6" rx="1.5" fill="#D5FF38" stroke="#181C24" strokeWidth="1.3" />
        <path d="M16.5 19L17.8 20.3L20 17.7" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="24" y1="18" x2="32" y2="18" stroke="#1E293B" strokeWidth="2.1" strokeLinecap="round" />
        <line x1="24" y1="21" x2="29" y2="21" stroke="#64748B" strokeWidth="1.7" strokeLinecap="round" />
        <rect x="15" y="26" width="6" height="6" rx="1.5" fill="#D5FF38" stroke="#181C24" strokeWidth="1.3" />
        <path d="M16.5 29L17.8 30.3L20 27.7" stroke="#111827" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="24" y1="28" x2="32" y2="28" stroke="#1E293B" strokeWidth="2.1" strokeLinecap="round" />
        <line x1="24" y1="31" x2="30" y2="31" stroke="#64748B" strokeWidth="1.7" strokeLinecap="round" />
      </g>
    </svg>
  );
}

function JobsCardArt() {
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 min-[390px]:w-12 min-[390px]:h-12 shrink-0" fill="none" aria-hidden="true">
      <path d="M18 14V11.5C18 10.1 19.1 9 20.5 9H27.5C28.9 9 30 10.1 30 11.5V14" stroke="#E2E8F0" strokeWidth="2.8" strokeLinecap="round" />
      <rect x="8" y="14" width="32" height="24" rx="5.5" fill="#E2E8F0" stroke="#1E1B4B" strokeWidth="1.6" />
      <path d="M8 21.5C14 24.5 34 24.5 40 21.5" stroke="#94A3B8" strokeWidth="1.5" />
      <rect x="8" y="14" width="32" height="9" rx="4.5" fill="#F8FAFC" />
      <rect x="20.5" y="20" width="7" height="5.5" rx="1.8" fill="#D5FF38" stroke="#1E1B4B" strokeWidth="1.4" />
    </svg>
  );
}

function InternshipsCardArt() {
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11 min-[390px]:w-12 min-[390px]:h-12 shrink-0" fill="none" aria-hidden="true">
      <path d="M14 23V31C14 33.8 18.5 36 24 36C29.5 36 34 33.8 34 31V23" fill="#2A2F3D" stroke="#0F172A" strokeWidth="1.5" />
      <path d="M6 20L24 12L42 20L24 28L6 20Z" fill="#3B4254" stroke="#0F172A" strokeWidth="1.6" strokeLinejoin="round" />
      <circle cx="24" cy="19.5" r="2" fill="#D5FF38" />
      <path d="M24 19.5L36 24V33" stroke="#D5FF38" strokeWidth="2.2" strokeLinecap="round" />
      <rect x="33.8" y="32" width="4.4" height="6.5" rx="2.2" fill="#D5FF38" />
    </svg>
  );
}

interface QuickActionCard {
  title: string;
  url?: string;
  comingSoon?: boolean;
  Art: () => React.ReactNode;
  cardClass: string;
}

const QUICK_ACTIONS: QuickActionCard[] = [
  {
    title: "AI Mentor",
    url: "/ai-mentor",
    Art: AiMentorCardArt,
    cardClass:
      "bg-[linear-gradient(135deg,#24482B_0%,#15231A_55%,#12171A_100%)] border-[#4ADE80]/25",
  },
  {
    title: "To-Do List",
    url: "/tasks",
    Art: TodoListCardArt,
    cardClass:
      "bg-[linear-gradient(135deg,#173C54_0%,#152538_55%,#121724_100%)] border-[#38BDF8]/25",
  },
  {
    title: "Jobs",
    comingSoon: true,
    Art: JobsCardArt,
    cardClass:
      "bg-[linear-gradient(135deg,#332C5C_0%,#1E1C35_55%,#141522_100%)] border-[#818CF8]/30",
  },
  {
    title: "Internships",
    comingSoon: true,
    Art: InternshipsCardArt,
    cardClass:
      "bg-[linear-gradient(135deg,#473E1B_0%,#252315_55%,#171713_100%)] border-[#FACC15]/25",
  },
];

export default function DashboardMobileDock({ className = "" }: { className?: string }) {
  const pathname = usePathname();
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion();
  const [isActionsOpen, setIsActionsOpen] = useState(false);
  const [comingSoonFeature, setComingSoonFeature] = useState<string | null>(null);

  useEffect(() => {
    if (!isActionsOpen) {
      setComingSoonFeature(null);
      return;
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsActionsOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isActionsOpen]);

  useEffect(() => {
    if (!comingSoonFeature) return;
    const timer = window.setTimeout(() => setComingSoonFeature(null), 2600);
    return () => window.clearTimeout(timer);
  }, [comingSoonFeature]);

  const isCurrentActive = (item: DockItem) => {
    if (item.url === "/dashboard") {
      return pathname === "/dashboard" || pathname === "/";
    }
    if (item.id === "catalog" || item.id === "career") {
      return pathname.startsWith("/career") || pathname.startsWith("/roadmaps");
    }
    return pathname.startsWith(item.url);
  };

  return (
    <>
      {/* ── Career Companion Bottom Sheet ── */}
      <AnimatePresence>
        {isActionsOpen && (
          <>
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsActionsOpen(false)}
              className="md:hidden fixed inset-0 z-50 bg-black/70 backdrop-blur-xs"
            />

            <motion.div
              initial={{ opacity: 0, y: 48 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 48 }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              role="dialog"
              aria-modal="true"
              aria-label="Career Companion Quick Actions"
              className="md:hidden fixed inset-x-0 bottom-0 z-50 mx-auto max-w-[440px] min-h-[60dvh] flex flex-col justify-between rounded-t-[32px] bg-[#0D1017] border-t border-x border-white/12 px-4 pt-3.5 pb-[max(2rem,env(safe-area-inset-bottom))] shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
            >
              <div>
                {/* Top Drag Handle */}
                <div className="w-12 h-1 rounded-full bg-white/30 mx-auto mb-3.5" />

                {/* Top Header Row: Subtle line spanning left edge up to the X close button */}
                <div className="flex items-center gap-3 mb-7">
                  <div className="h-px flex-1 bg-gradient-to-r from-white/10 via-white/25 to-white/30" />
                  <button
                    type="button"
                    onClick={() => setIsActionsOpen(false)}
                    aria-label="Close Quick Actions"
                    className="w-9 h-9 rounded-full border border-white/15 bg-white/[0.04] flex items-center justify-center text-white hover:bg-white/10 active:scale-95 transition-all shrink-0 cursor-pointer"
                  >
                    <X size={20} strokeWidth={2.2} />
                  </button>
                </div>

                {/* Hero Banner Card: Dark Charcoal + Left Lilac Gradient with overhanging girl illustration */}
                <div className="relative mt-5 mb-5">
                  {/* Clipped Dark Charcoal Card + Left Lilac Gradient */}
                  <div className="absolute inset-0 rounded-[26px] overflow-hidden bg-[#161822] border border-white/10 shadow-[0_12px_32px_rgba(0,0,0,0.45)]">
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 bg-[radial-gradient(ellipse_at_0%_50%,rgba(196,181,253,0.34)_0%,rgba(167,139,250,0.16)_42%,transparent_72%)]"
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -right-7 -bottom-6 w-[165px] min-[390px]:w-[178px] h-[126px] rounded-tl-[96px] bg-[#C4B5FD]/14"
                    />
                  </div>

                  {/* Left Hero Copy */}
                  <div className="relative z-10 py-6 pl-4 min-[390px]:pl-5 pr-[146px] min-[390px]:pr-[164px] min-h-[158px] flex flex-col justify-center">
                    <h3 className="text-[22px] min-[390px]:text-[24px] sm:text-[26px] font-black tracking-[-0.02em] leading-[1.12] text-white">
                      Your Career
                    </h3>

                    <div className="relative inline-flex items-center mt-1 w-fit">
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 180 42"
                        preserveAspectRatio="none"
                        className="absolute -inset-x-2 -inset-y-1 w-[calc(100%+16px)] h-[calc(100%+8px)] pointer-events-none"
                      >
                        <defs>
                          <linearGradient id="companionLilacBrush" x1="0%" y1="0%" x2="100%" y2="0%">
                            <stop offset="0%" stopColor="#A78BFA" />
                            <stop offset="100%" stopColor="#DDD6FE" />
                          </linearGradient>
                        </defs>
                        <path
                          d="M8,10 Q90,2 172,8 C176,12 175,30 169,34 Q90,40 7,33 C2,28 3,14 8,10 Z"
                          fill="url(#companionLilacBrush)"
                        />
                      </svg>
                      <span className="relative z-10 text-[22px] min-[390px]:text-[24px] sm:text-[26px] font-black tracking-[-0.02em] leading-[1.12] text-[#0D1017]">
                        Companion
                      </span>
                      <svg
                        aria-hidden="true"
                        viewBox="0 0 22 22"
                        className="relative z-10 w-3.5 h-3.5 -mt-5 ml-1.5 text-[#C4B5FD] shrink-0"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                      >
                        <line x1="3" y1="8" x2="7" y2="2" />
                        <line x1="6" y1="12" x2="14" y2="9" />
                        <line x1="7" y1="17" x2="14" y2="18" />
                      </svg>
                    </div>

                    <p className="mt-3 text-[11px] min-[390px]:text-[12px] font-semibold tracking-tight text-white/75 whitespace-nowrap">
                      Learn • Plan • Apply • Grow
                    </p>
                  </div>

                  {/* Micro Lilac Accent Rays left of character head */}
                  <motion.svg
                    aria-hidden="true"
                    viewBox="0 0 24 24"
                    initial={shouldReduceMotion ? false : { opacity: 0, scale: 0.4, rotate: -14 }}
                    animate={
                      shouldReduceMotion
                        ? { opacity: 1, scale: 1, rotate: 0 }
                        : {
                            opacity: [0, 1, 0.72, 1],
                            scale: [0.4, 1.15, 0.96, 1.12, 0.96],
                            rotate: [-14, 4, -4, 4, -4],
                          }
                    }
                    transition={
                      shouldReduceMotion
                        ? { duration: 0 }
                        : {
                            opacity: { duration: 0.35, delay: 0.24 },
                            scale: { duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.24 },
                            rotate: { duration: 2.6, repeat: Infinity, ease: "easeInOut", delay: 0.24 },
                          }
                    }
                    className="absolute -top-6 right-[128px] min-[390px]:right-[142px] z-20 w-5 h-5 text-[#C4B5FD] pointer-events-none"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  >
                    <line x1="15" y1="4" x2="21" y2="9" />
                    <line x1="6" y1="13" x2="14" y2="14" />
                  </motion.svg>

                  {/* Clipped bottom/sides frame (-top-20 lets head pop cleanly above card edge without bottom gap) */}
                  <div className="pointer-events-none absolute inset-x-0 bottom-0 -top-24 z-20 overflow-hidden rounded-b-[26px]">
                    <motion.div
                      initial={shouldReduceMotion ? false : { opacity: 0, y: 92, scale: 0.84 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={shouldReduceMotion ? undefined : { opacity: 0, y: 64, scale: 0.9 }}
                      transition={
                        shouldReduceMotion
                          ? { duration: 0 }
                          : { type: "spring", stiffness: 360, damping: 18, mass: 0.82, delay: 0.12 }
                      }
                      style={{ transformOrigin: "bottom center" }}
                      className="absolute -bottom-2.5 right-1 w-[148px] min-[390px]:w-[162px] sm:w-[172px]"
                    >
                      <motion.img
                        src="/images/career-companion-girl.png"
                        alt="Student career companion"
                        animate={
                          shouldReduceMotion
                            ? undefined
                            : {
                                y: [0, -6, 0],
                                rotate: [0, -1.5, 1.1, 0],
                                scale: [1, 1.015, 1],
                              }
                        }
                        transition={
                          shouldReduceMotion
                            ? undefined
                            : { duration: 3.2, repeat: Infinity, ease: "easeInOut", delay: 0.45 }
                        }
                        style={{ transformOrigin: "bottom center" }}
                        className="w-full h-auto object-contain select-none drop-shadow-[0_6px_16px_rgba(0,0,0,0.45)]"
                      />
                    </motion.div>
                  </div>
                </div>
              </div>

              <div>
                {/* Compact 2x2 Action Card Grid (Name + Icon + Arrow only) */}
                <div className="grid grid-cols-2 auto-rows-fr gap-3">
                  {QUICK_ACTIONS.map((action) => {
                    const Art = action.Art;
                    const isComingSoonActive = Boolean(action.comingSoon && comingSoonFeature === action.title);
                    return (
                      <button
                        key={action.title}
                        type="button"
                        onClick={() => {
                          if (action.comingSoon) {
                            setComingSoonFeature(action.title);
                            return;
                          }
                          if (action.url) {
                            setIsActionsOpen(false);
                            router.push(action.url);
                          }
                        }}
                        className={`relative h-full flex items-center gap-2 min-[390px]:gap-3 min-h-[88px] rounded-[20px] px-2.5 min-[390px]:px-3.5 py-3 border overflow-hidden text-left active:scale-[0.98] transition-all cursor-pointer ${action.cardClass} ${
                          isComingSoonActive ? "ring-1 ring-[#D5FF38]/70 border-[#D5FF38]/60" : ""
                        }`}
                      >
                        {/* Subtle Organic Wave Accent */}
                        <div
                          aria-hidden="true"
                          className="absolute -right-7 -bottom-9 w-24 h-20 rounded-full bg-white/[0.04] pointer-events-none"
                        />

                        <div className="relative z-10 shrink-0">
                          <Art />
                        </div>

                        <div className="relative z-10 min-w-0 flex-1">
                          <p className="text-[13.5px] min-[390px]:text-[15.5px] font-extrabold leading-tight text-white whitespace-nowrap">
                            {action.title}
                          </p>
                          {isComingSoonActive && (
                            <span className="inline-flex items-center gap-1 mt-1 px-1.5 py-0.5 rounded-full bg-[#D5FF38] text-[#0D1017] text-[10px] font-extrabold leading-none">
                              <Clock size={10} strokeWidth={2.5} />
                              Coming Soon
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Coming Soon Feedback Banner when Jobs or Internships is pressed */}
                <AnimatePresence>
                  {comingSoonFeature && (
                    <motion.div
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 4 }}
                      role="status"
                      aria-live="polite"
                      className="mt-3 flex items-center justify-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#161A24] border border-[#D5FF38]/40 text-xs font-bold text-white"
                    >
                      <Clock size={14} className="text-[#D5FF38] shrink-0" />
                      <span>
                        <span className="text-[#D5FF38]">{comingSoonFeature}</span> is Coming Soon
                      </span>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* ── Floating Capsule Dock & FAB ── */}
      <nav
        aria-label="Dashboard Mobile Navigation"
        data-bottom-nav="true"
        className={`md:hidden ${DOWNBAR_NAV_CLASS} z-40 ${className}`}
      >
        {/* Elongated Capsule Pill with Glassmorphism Transparent Blur */}
        <div
          className={`${DOWNBAR_PILL_BASE_CLASS} bg-black/45 dark:bg-black/55 backdrop-blur-2xl backdrop-saturate-180 border border-white/25 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.25),0_12px_36px_rgba(0,0,0,0.5)] transition-all`}
        >
          {DOCK_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isCurrentActive(item);

            return (
              <Link
                key={item.id}
                href={item.url}
                aria-label={item.name}
                className={`${DOWNBAR_TAB_CLASS} flex-col ${
                  active
                    ? "text-[#D5FF38]"
                    : "text-white/70 hover:text-white dark:text-neutral-300 dark:hover:text-white"
                }`}
              >
                {item.id === "home" ? (
                  <Icon
                    size={17}
                    active={active}
                    className={`${DOWNBAR_ICON_SIZE_CLASS} transition-colors ${
                      active
                        ? "text-[#D5FF38]"
                        : "text-white/75 group-hover:text-white dark:text-neutral-300 dark:group-hover:text-white"
                    }`}
                  />
                ) : item.id === "skillbits" ? (
                  <SkillBitsIcon
                    size={17}
                    active={active}
                    strokeWidth={active ? 2.3 : 2.1}
                    className={`${DOWNBAR_ICON_SIZE_CLASS} transition-colors ${
                      active
                        ? "text-[#D5FF38]"
                        : "text-white/70 group-hover:text-white dark:text-neutral-300 dark:group-hover:text-white"
                    }`}
                  />
                ) : item.id === "catalog" ? (
                  <CatalogIcon
                    size={17}
                    active={active}
                    strokeWidth={active ? 2.1 : 1.85}
                    className={`${DOWNBAR_ICON_SIZE_CLASS} transition-colors ${
                      active
                        ? "text-[#D5FF38]"
                        : "text-white/70 group-hover:text-white dark:text-neutral-300 dark:group-hover:text-white"
                    }`}
                  />
                ) : item.id === "explore" ? (
                  <ExploreIcon
                    size={17}
                    active={active}
                    strokeWidth={active ? 2.3 : 2.1}
                    className={`${DOWNBAR_ICON_SIZE_CLASS} transition-colors ${
                      active
                        ? "text-[#D5FF38]"
                        : "text-white/70 group-hover:text-white dark:text-neutral-300 dark:group-hover:text-white"
                    }`}
                  />
                ) : (
                  <Icon
                    size={17}
                    className={`${DOWNBAR_ICON_SIZE_CLASS} transition-colors ${
                      active
                        ? "stroke-[#D5FF38] stroke-[2.4]"
                        : "stroke-[2.1] stroke-current fill-none"
                    }`}
                  />
                )}
                <span
                  className={`${DOWNBAR_LABEL_CLASS} select-none transition-colors ${
                    active
                      ? "font-extrabold text-[#D5FF38]"
                      : "font-semibold text-white/70 group-hover:text-white dark:text-neutral-300 dark:group-hover:text-white"
                  }`}
                >
                  {item.name}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Acid Lime Action Button '+' without any glow effect */}
        <button
          type="button"
          onClick={() => setIsActionsOpen(!isActionsOpen)}
          aria-label="Quick Actions"
          aria-expanded={isActionsOpen}
          className={`${DOWNBAR_CIRCLE_SIZE_CLASS} bg-[#D5FF38] hover:bg-[#c8f526] text-black flex items-center justify-center shadow-md border border-black/10 dark:border-white/10 active:scale-95 transition-all cursor-pointer`}
        >
          <motion.div
            animate={{ rotate: isActionsOpen ? 45 : 0 }}
            transition={{ type: "spring", damping: 15, stiffness: 250 }}
          >
            <Plus className="w-5 h-5 sm:w-6 sm:h-6" strokeWidth={2.6} />
          </motion.div>
        </button>
      </nav>
    </>
  );
}
