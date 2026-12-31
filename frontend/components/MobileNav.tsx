"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Home,
  Clapperboard,
  LayoutGrid,
  Sparkles,
  Code2,
  Flame,
  Zap,
  ChevronRight,
  ArrowLeft,
  User,
  Search,
  Bell,
  X,
  LifeBuoy,
  GraduationCap,
  Newspaper,
  Calendar,
  BookOpen,
  Bot,
  ListTodo,
  Trophy,
  Users,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

import { useAuth } from "@/lib/auth";
import { useStudentEvents } from "@/hooks/useStudentEvents";
import BookIcon from "@/components/icons/BookIcon";
import LearnIcon from "@/components/icons/LearnIcon";
import SkillBitsIcon from "@/components/icons/SkillBitsIcon";
import RoadmapsIcon from "@/components/icons/RoadmapsIcon";
import PracticeIcon from "@/components/icons/PracticeIcon";
import CareerIcon from "@/components/icons/CareerIcon";
import UserIcon from "@/components/icons/UserIcon";
import ExploreIcon from "@/components/icons/ExploreIcon";
import Home3DIcon from "@/components/icons/Home3DIcon";
import AnalyticsIcon from "@/components/icons/AnalyticsIcon";
import ThreeDSquircleTile from "@/components/ThreeDSquircleTile";
import CareerDownbar from "@/components/career/CareerDownbar";
import ProfileDownbar from "@/components/profile/ProfileDownbar";
import DashboardMobileDock from "@/components/dashboard/DashboardMobileDock";
import ArchedCloseIcon from "@/components/icons/ArchedCloseIcon";
import { useNotifications } from "@/contexts/NotificationContext";
import NotificationPanel from "@/components/notifications/NotificationPanel";
import { MiniFlameMascot } from "@/components/auth/AnimatedFlameMascot";
import StreakCelebrationModal from "@/components/auth/StreakCelebrationModal";
import {
  STREAK_UPDATED_EVENT,
  getCachedStreakSnapshot,
  purchaseStreakFreeze,
  syncDailyLoginStreakDetailed,
  type StreakSnapshot,
} from "@/lib/api";

const navItems = [
  { name: "Dashboard", href: "/dashboard", icon: LayoutGrid, desc: "Overview & metrics" },
  { name: "To-Do List", href: "/tasks", icon: ListTodo, desc: "Personal study & task checklist" },
  { name: "SkillBits", href: "/skillbits", icon: SkillBitsIcon, desc: "Bite-sized video reels" },
  { name: "Learning", href: "/learning", icon: LearnIcon, desc: "Playlists & learning tracks" },
  { name: "Roadmaps", href: "/roadmaps", icon: RoadmapsIcon, desc: "Interactive career tracks" },
  { name: "Practice", href: "/practice", icon: PracticeIcon, desc: "Aptitude & company questions" },
  { name: "Career", href: "/career", icon: CareerIcon, desc: "AI resume analysis" },
  { name: "Explore", href: "/explore", icon: ExploreIcon, desc: "Trending skills & tools" },
  { name: "Analytics", href: "/analytics", icon: AnalyticsIcon, desc: "Detailed performance" },
  { name: "Friends", href: "/friends", icon: Users, desc: "Study peers & streaks" },
  { name: "Support & Help", href: "/support", icon: LifeBuoy, desc: "Customer desk & policies" },
  { name: "Profile", href: "/profile", icon: UserIcon, desc: "Account & settings" },
];

const bottomBarItems = [
  { name: "Home", href: "/dashboard", icon: LayoutGrid },
  { name: "SkillBits", href: "/skillbits", icon: SkillBitsIcon },
  { name: "Learn", href: "/learning", icon: LearnIcon },
  { name: "AI Mentor", href: "/ai-mentor", icon: Bot },
  { name: "Practice", href: "/practice", icon: PracticeIcon },
  { name: "Explore", href: "/explore", icon: ExploreIcon },
];

const exploreBottomBarItems = [
  { id: "events", name: "Events", icon: Calendar },
  { id: "scholarships", name: "Scholarships", icon: GraduationCap },
  { id: "news", name: "News", icon: Newspaper },
  { id: "trending", name: "Trending", icon: Flame },
];

// Pale light pastel palette (Blue, Yellow, Pink) — zero glass, zero purple
function getPaleAvatarTheme(initial: string) {
  const code = (initial || "U").split("").reduce((acc, char) => acc + char.charCodeAt(0), 0);
  const palettes = [
    {
      bg: "bg-[#FEF9C3] hover:bg-[#FEF08A]",
      text: "text-[#854D0E]",
      border: "border-[#FDE047]/80",
    }, // Pale Yellow
    {
      bg: "bg-[#E0F2FE] hover:bg-[#BAE6FD]",
      text: "text-[#0369A1]",
      border: "border-[#BAE6FD]",
    }, // Pale Blue
    {
      bg: "bg-[#FCE7F3] hover:bg-[#FBCFE8]",
      text: "text-[#9D174D]",
      border: "border-[#FBCFE8]",
    }, // Pale Pink
  ];
  return palettes[code % palettes.length];
}

function MobileNavContent() {
  const pathname = usePathname();
  const router = useRouter();
  const { session, isLoading } = useAuth();
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const { unreadCount } = useNotifications();
  const [isStreakModalOpen, setIsStreakModalOpen] = useState(false);
  const [streakSnapshot, setStreakSnapshot] = useState<StreakSnapshot>({
    streakDays: 0,
    totalXp: null,
    diamonds: 0,
    streakFreezes: 0,
    streakFreezeUsed: false,
    activeDates: [],
    lastLoginDate: null,
  });

  useEffect(() => {
    if (typeof window === "undefined") return;
    if (!session?.user_id) {
      setStreakSnapshot({
        streakDays: 0,
        totalXp: null,
        diamonds: 0,
        streakFreezes: 0,
        streakFreezeUsed: false,
        activeDates: [],
        lastLoginDate: null,
      });
      return;
    }

    const uid = session.user_id;
    const readSnapshot = () => {
      setStreakSnapshot(getCachedStreakSnapshot(uid));
    };

    readSnapshot();
    syncDailyLoginStreakDetailed(uid)
      .then(() => readSnapshot())
      .catch(() => {});

    const handleStreakEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.userId || detail.userId === uid) {
        readSnapshot();
      }
    };
    window.addEventListener("storage", readSnapshot);
    window.addEventListener(STREAK_UPDATED_EVENT, handleStreakEvent);
    return () => {
      window.removeEventListener("storage", readSnapshot);
      window.removeEventListener(STREAK_UPDATED_EVENT, handleStreakEvent);
    };
  }, [session?.user_id]);
  const [isPracticeSubView, setIsPracticeSubView] = useState(false);
  const [isLearningPlayer, setIsLearningPlayer] = useState(false);
  const [isRoadmapDetail, setIsRoadmapDetail] = useState(false);
  const [isResumeActive, setIsResumeActive] = useState(false);
  const [exploreTab, setExploreTab] = useState<string>("trending");
  const [isExplicitlyHidden, setIsExplicitlyHidden] = useState(false);
  const [isHideAppBars, setIsHideAppBars] = useState(false);
  const [heroScrollY, setHeroScrollY] = useState(0);
  const { data: studentEventsData } = useStudentEvents();
  const [syncedHeroEvent, setSyncedHeroEvent] = useState<{
    title: string;
    subtitle: string;
    href: string;
    external: boolean;
  } | null>(null);

  useEffect(() => {
    setIsNotificationOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const handleScroll = () => {
      const mainScroll = document.querySelector("main")?.scrollTop || 0;
      setHeroScrollY(Math.max(window.scrollY, mainScroll));
    };
    const handleHeroEventChange = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (detail && typeof detail.title === "string") {
        setSyncedHeroEvent(detail);
      }
    };
    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    document.addEventListener("scroll", handleScroll, { capture: true, passive: true });
    window.addEventListener("dashboard-active-event-change", handleHeroEventChange);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      document.removeEventListener("scroll", handleScroll, { capture: true });
      window.removeEventListener("dashboard-active-event-change", handleHeroEventChange);
    };
  }, [pathname]);

  useEffect(() => {
    if (typeof window !== "undefined" && window.location.pathname === "/explore") {
      const params = new URLSearchParams(window.location.search);
      const tab = params.get("tab");
      if (tab && ["events", "scholarships", "news", "trending"].includes(tab)) {
        setExploreTab(tab);
      }
    }
  }, [pathname]);

  useEffect(() => {
    const checkAttributes = () => {
      if (typeof document !== "undefined") {
        setIsPracticeSubView(document.body.hasAttribute("data-practice-subview"));
        setIsLearningPlayer(document.body.hasAttribute("data-learning-player"));
        setIsRoadmapDetail(
          document.body.hasAttribute("data-roadmap-detail") ||
          document.body.hasAttribute("data-roadmap-active")
        );
        setIsResumeActive(
          document.body.hasAttribute("data-resume-active") ||
          document.body.hasAttribute("data-resume-workspace")
        );
        setIsExplicitlyHidden(document.body.hasAttribute("data-hide-bottombar"));
        setIsHideAppBars(document.body.hasAttribute("data-hide-appbars"));
        const tabAttr = document.body.getAttribute("data-explore-tab");
        if (tabAttr && tabAttr !== exploreTab) {
          setExploreTab(tabAttr);
        }
      }
    };
    checkAttributes();

    // Use zero-polling MutationObserver instead of a continuous 150ms setInterval
    let observer: MutationObserver | null = null;
    if (typeof MutationObserver !== "undefined" && typeof document !== "undefined") {
      observer = new MutationObserver(checkAttributes);
      observer.observe(document.body, {
        attributes: true,
        attributeFilter: [
          "data-practice-subview",
          "data-learning-player",
          "data-roadmap-detail",
          "data-roadmap-active",
          "data-resume-active",
          "data-resume-workspace",
          "data-hide-bottombar",
          "data-hide-appbars",
          "data-explore-tab",
        ],
      });
    }

    const handleExploreTabChange = (e: any) => {
      if (e.detail && typeof e.detail === "string") {
        setExploreTab(e.detail);
      }
    };
    window.addEventListener("explore-tab-change", handleExploreTabChange);

    return () => {
      if (observer) observer.disconnect();
      window.removeEventListener("explore-tab-change", handleExploreTabChange);
    };
  }, [pathname, exploreTab]);

  if (pathname === "/login" || isLoading) {
    return null;
  }

  const userEmail = session?.email || "Guest User";
  const userInitial = session?.name
    ? session.name.split(" ").map((n: string) => n[0]).join("").slice(0, 2).toUpperCase()
    : userEmail.split("@")[0].substring(0, 2).toUpperCase() || "GU";
  const avatarTheme = getPaleAvatarTheme(userInitial);

  const isDashboard = pathname === "/dashboard" || pathname === "/";

  const isProfile = pathname === "/profile";
  const isNotifications = pathname === "/notifications";
  const isHeroHeader = isDashboard && !isNotifications;
  const isDockedHeroHeader = isHeroHeader && heroScrollY >= 244;
  const isOverlayHeader = isHeroHeader && !isDockedHeroHeader;

  const fallbackEvent = studentEventsData?.events?.[0];
  const dockedEvent = syncedHeroEvent || (fallbackEvent
    ? {
        title: fallbackEvent.event_name,
        subtitle: fallbackEvent.conducted_by_college || fallbackEvent.prize_pool || "Register now",
        href: fallbackEvent.event_link || "/explore?tab=events",
        external: Boolean(fallbackEvent.event_link),
      }
    : {
        title: "Campus Hackathons",
        subtitle: "Explore live events",
        href: "/explore?tab=events",
        external: false,
      });
  const isRoadmapSubpage =
    pathname.startsWith("/roadmaps/") && pathname !== "/roadmaps";
  const isActiveRoadmapView = isRoadmapDetail || isRoadmapSubpage;

  const isCareerGroup =
    pathname.startsWith("/career") ||
    pathname.startsWith("/roadmaps") ||
    pathname.startsWith("/learning") ||
    pathname.startsWith("/practice") ||
    pathname.startsWith("/analytics");

  const isProfileGroup =
    pathname.startsWith("/profile") ||
    pathname.startsWith("/settings");

  const isTasksRoute = pathname.startsWith("/tasks");

  // Hide standard bottom navigation bar inside explore (which has dedicated explore dock),
  // career group (which has dedicated CareerDownbar dock), profile suite (which has dedicated ProfileDownbar),
  // active video player, practice subviews, roadmap detail view, resume active scan/workspace, SkillBits reels, and tasks to-do view
  const isHideBottomBar =
    isExplicitlyHidden ||
    isActiveRoadmapView ||
    isResumeActive ||
    isTasksRoute ||
    pathname.startsWith("/explore") ||
    isCareerGroup ||
    isProfileGroup ||
    pathname.startsWith("/skillbits") ||
    (pathname === "/learning" && isLearningPlayer) ||
    (pathname === "/practice" && isPracticeSubView) ||
    pathname.startsWith("/settings/edit") ||
    pathname.startsWith("/profile/edit");

  const dockedPillClass =
    "inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/14 hover:bg-white/20 border border-white/25 shadow-xs max-w-[216px] min-w-0 transition-colors cursor-pointer";

  const dockedPillInner = (
    <>
      <span className="w-6 h-6 rounded-full bg-[#D5FF38] text-black flex items-center justify-center shrink-0">
        <Trophy className="w-3.5 h-3.5 stroke-[2.2]" />
      </span>
      <span className="min-w-0 flex-1 text-left">
        <span className="block text-[10.5px] font-bold text-white leading-tight truncate">
          {dockedEvent.title}
        </span>
        <span className="block text-[9px] font-medium text-white/80 leading-tight truncate">
          {dockedEvent.subtitle}
        </span>
      </span>
      <ChevronRight className="w-3.5 h-3.5 text-white/85 shrink-0" />
    </>
  );

  return (
    <>
      {/* ── Mobile Native Top App Bar (Hidden on full-screen SkillBits reels or when explicitly hidden) ── */}
      {!pathname.startsWith("/skillbits") && !isHideAppBars && (
        <header
          style={
            isDockedHeroHeader
              ? {
                  background: "linear-gradient(180deg, #052225 0%, #083337 100%)",
                }
              : undefined
          }
          className={`md:hidden fixed top-0 inset-x-0 z-30 flex flex-col transition-colors duration-150 ${
            isNotifications
              ? "bg-black border-b border-white/10 text-white"
              : isDockedHeroHeader
              ? "text-white"
              : isOverlayHeader
              ? "bg-transparent border-b border-transparent text-white"
              : "text-slate-900 dark:text-white bg-white dark:bg-black border-b border-slate-200/80 dark:border-white/10"
          }`}
        >
          <div className={`w-full ${isHeroHeader ? "h-[60px]" : "h-14"} flex items-center justify-between gap-2 px-4`}>
            <div className="flex items-center gap-2 shrink-0">
              {isActiveRoadmapView ? (
                <button
                  type="button"
                  onClick={() => router.push("/roadmaps")}
                  aria-label="Back to Roadmaps"
                  className="inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-[10px] bg-slate-100/80 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.12] text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-white/[0.14] text-xs font-bold shadow-xs transition-all active:scale-95 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
                  <span>Back</span>
                </button>
              ) : isTasksRoute ? (
                <button
                  type="button"
                  onClick={() => {
                    if (typeof window !== "undefined" && window.history.length > 1) {
                      router.back();
                    } else {
                      router.push("/dashboard");
                    }
                  }}
                  aria-label="Go back"
                  data-testid="tasks-mobile-back-btn"
                  className="inline-flex items-center justify-center gap-1.5 px-3 h-9 rounded-full bg-slate-100/90 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/[0.14] text-slate-800 dark:text-white hover:bg-slate-200/80 dark:hover:bg-white/[0.14] text-xs font-bold transition-all active:scale-95 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4 stroke-[2.2]" />
                  <span>Back</span>
                </button>
              ) : (
            <button
              type="button"
              onClick={() => router.push("/profile")}
              aria-label="User Profile"
              className={`w-9 h-9 sm:w-10 sm:h-10 self-center rounded-[10px] ${avatarTheme.bg} ${avatarTheme.text} border ${avatarTheme.border} flex items-center justify-center font-black text-xs sm:text-sm shadow-xs transition-all active:scale-95 cursor-pointer`}
            >
              <span>{userInitial}</span>
            </button>
              )}
            </div>

            {/* Center Collapsed Event Hero Pill (Shown when scrolled down on /dashboard) */}
            <div className="flex-1 flex items-center justify-center min-w-0 px-0.5">
              <AnimatePresence>
                {isDockedHeroHeader && (
                  <motion.div
                    key={dockedEvent.external ? "docked-event-pill" : "docked-event-pill-link"}
                    initial={{ opacity: 0, y: 12, scale: 0.92 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 8, scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 380, damping: 28 }}
                    className="max-w-[216px] min-w-0"
                  >
                    {dockedEvent.external ? (
                      <a
                        href={dockedEvent.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Register for ${dockedEvent.title}`}
                        className={dockedPillClass}
                      >
                        {dockedPillInner}
                      </a>
                    ) : (
                      <Link
                        href={dockedEvent.href}
                        aria-label={dockedEvent.title}
                        className={dockedPillClass}
                      >
                        {dockedPillInner}
                      </Link>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

          <div className="flex items-center justify-end h-full shrink-0 gap-1.5">
            {session?.user_id && !isNotifications && (
              <button
                type="button"
                id="mobile-streak-button"
                onClick={() => setIsStreakModalOpen(true)}
                aria-label={`${streakSnapshot.streakDays} Day Streak`}
                className="inline-flex items-center gap-1 h-8 px-2 rounded-[10px] bg-slate-100 dark:bg-neutral-900 border border-slate-200/80 dark:border-neutral-800 text-slate-900 dark:text-white text-xs font-extrabold tracking-tight transition-transform active:scale-95 cursor-pointer shrink-0"
              >
                <MiniFlameMascot size={14} />
                <span>{streakSnapshot.streakDays}</span>
              </button>
            )}
            {/* Notification Bell / Close Button & Dropdown */}
            <div className={`relative ${isNotifications ? "self-end -mb-[1px]" : ""}`}>
              <button
                type="button"
                id="mobile-notifications-button"
                onClick={() => {
                  if (isNotifications) {
                    if (window.history.length > 1) {
                      router.back();
                    } else {
                      router.push("/dashboard");
                    }
                  } else {
                    router.push("/notifications");
                  }
                }}
                aria-label={isNotifications ? "Close notifications" : "Open notifications"}
                className={`relative flex items-center justify-center transition-all active:scale-95 cursor-pointer ${
                  isNotifications
                    ? "self-end"
                    : isOverlayHeader || isDockedHeroHeader
                    ? "w-9 h-9 sm:w-10 sm:h-10 text-white/90 hover:text-white"
                    : "w-9 h-9 sm:w-10 sm:h-10 text-slate-400 hover:text-white"
                }`}
              >
                {isNotifications ? (
                  <ArchedCloseIcon size={44} borderColor="#3A3D46" fillColor="#20222A" xColor="#D5FF38" className="transition-transform active:scale-95" />
                ) : (
                  <Bell size={21} strokeWidth={2} className="transition-transform active:rotate-12" />
                )}
                {!isNotifications && unreadCount > 0 && (
                  <span className="absolute top-0.5 right-0.5 flex items-center justify-center min-w-[16px] h-[16px] px-1 text-[9px] font-bold text-white bg-rose-500 rounded-full ring-1.5 ring-white dark:ring-black shadow-xs">
                    {unreadCount > 99 ? "99+" : unreadCount}
                  </span>
                )}
              </button>

              <NotificationPanel
                isOpen={false}
                onClose={() => {}}
                align="mobile"
              />
            </div>
          </div>
        </div>

          {isDockedHeroHeader && (
            <>
              {/* Concave 24px corner spandrels so scrolled content clips directly into the rounded sheet arch */}
              <div
                aria-hidden="true"
                data-testid="docked-header-corner-left"
                style={{
                  background:
                    "radial-gradient(circle at 24px 25px, transparent 24px, #083337 24.5px)",
                }}
                className="pointer-events-none absolute top-full left-0 -mt-[1px] w-6 h-[25px]"
              />
              <div
                aria-hidden="true"
                data-testid="docked-header-corner-right"
                style={{
                  background:
                    "radial-gradient(circle at 0px 25px, transparent 24px, #083337 24.5px)",
                }}
                className="pointer-events-none absolute top-full right-0 -mt-[1px] w-6 h-[25px]"
              />
            </>
          )}
        </header>
      )}

      {/* ── Career & Placement Suite Downbar Dock (Roadmaps, Learn, Practice, Resume Prep, Interview) ── */}
      {isCareerGroup &&
        !isLearningPlayer &&
        !isPracticeSubView &&
        !isActiveRoadmapView &&
        !isResumeActive &&
        !isExplicitlyHidden && (
          <CareerDownbar className="md:hidden" />
        )}

      {/* ── Profile Suite Downbar Dock (Matches Image 2: Back, My Profile, Edit Profile, Settings) ── */}
      {isProfileGroup && !isResumeActive && !isExplicitlyHidden && (
        <ProfileDownbar className="md:hidden" />
      )}

      {/* ── Mobile Floating Pill Dock (Universal Modern Dock: Replaces old navbar completely) ── */}
      {!isHideBottomBar && !isCareerGroup && !isProfileGroup && (
        <DashboardMobileDock className="md:hidden" />
      )}

      {/* ── Mobile Streak Celebration & Freeze Modal ── */}
      <StreakCelebrationModal
        isOpen={isStreakModalOpen}
        streakDays={streakSnapshot.streakDays}
        onContinue={() => setIsStreakModalOpen(false)}
        diamonds={streakSnapshot.diamonds}
        streakFreezes={streakSnapshot.streakFreezes}
        streakFreezeUsed={streakSnapshot.streakFreezeUsed}
        activeDates={streakSnapshot.activeDates}
        onPurchaseFreeze={
          session?.user_id
            ? async () => purchaseStreakFreeze(session.user_id)
            : undefined
        }
      />
    </>
  );
}

export default function MobileNav() {
  return (
    <Suspense fallback={null}>
      <MobileNavContent />
    </Suspense>
  );
}
