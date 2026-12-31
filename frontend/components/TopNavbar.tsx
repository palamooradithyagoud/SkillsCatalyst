"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Settings,
  LogOut,
  User,
  ShieldAlert,
  GraduationCap,
  Bell,
  X,
} from "lucide-react";
import { useAuth } from "@/lib/auth";
import ThemeSwitch from "@/components/ThemeSwitch";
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

interface TopNavbarProps {
  onOpenSearch?: () => void;
}

export default function TopNavbar({ onOpenSearch }: TopNavbarProps) {
  const router = useRouter();
  const pathname = usePathname();
  const { session, isLoading, logout, isOwner, isAdmin, appMode, setAppMode } = useAuth();
  const { unreadCount } = useNotifications();
  const isNotificationsPage = pathname === "/notifications";

  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);
  const [isNotificationOpen, setIsNotificationOpen] = useState(false);
  const [streakDays, setStreakDays] = useState<number>(0);
  const [streakSnapshot, setStreakSnapshot] = useState<StreakSnapshot>({
    streakDays: 0,
    totalXp: null,
    diamonds: 0,
    streakFreezes: 0,
    streakFreezeUsed: false,
    activeDates: [],
    lastLoginDate: null,
  });
  const [isStreakModalOpen, setIsStreakModalOpen] = useState(false);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    if (!session?.user_id) {
      setStreakDays(0);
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
    const readStoredStreak = () => {
      const snap = getCachedStreakSnapshot(uid);
      setStreakSnapshot(snap);
      setStreakDays(snap.streakDays > 0 ? snap.streakDays : 0);
    };

    readStoredStreak();

    syncDailyLoginStreakDetailed(uid)
      .then((res) => {
        if (res.streak_days >= 0) {
          setStreakDays(res.streak_days);
        }
        readStoredStreak();
      })
      .catch(() => {});

    const handleStorageChange = () => readStoredStreak();
    const handleStreakEvent = (e: Event) => {
      const detail = (e as CustomEvent).detail;
      if (!detail?.userId || detail.userId === uid) {
        readStoredStreak();
      }
    };
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener(STREAK_UPDATED_EVENT, handleStreakEvent);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener(STREAK_UPDATED_EVENT, handleStreakEvent);
    };
  }, [session?.user_id]);

  const userDisplayName = session?.name || session?.email?.split("@")[0] || (isLoading ? "Loading account..." : "Guest User");

  const userInitials = React.useMemo(() => {
    if (!session?.name && !session?.email) {
      return isLoading ? ".." : "GU";
    }
    const parts = (session?.name || session?.email?.split("@")[0] || "").trim().split(/\s+/).filter(Boolean);
    if (parts.length >= 2) {
      return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
    }
    return (parts[0]?.slice(0, 2) || "GU").toUpperCase();
  }, [session, isLoading]);

  const handleSearchClick = () => {
    if (onOpenSearch) {
      onOpenSearch();
    } else {
      // Trigger Command+K event
      window.dispatchEvent(
        new KeyboardEvent("keydown", {
          key: "k",
          metaKey: true,
          bubbles: true,
        })
      );
    }
  };

  return (
    <header className="hidden md:flex w-full h-14 bg-white dark:bg-black border-b border-slate-200 dark:border-neutral-800 sticky top-0 z-40 px-3 sm:px-5 items-center justify-between select-none">
      {/* ── Left: Official SkillsCatalyst Brand Link ── */}
      <div className="flex items-center gap-2">
        <Link
          href="/dashboard"
          className="flex items-center gap-2.5 px-1.5 py-1 rounded-lg hover:bg-slate-100 dark:hover:bg-neutral-900 transition-colors group"
        >
          {/* Official SkillsCatalyst Logo */}
          <div className="w-8 h-8 rounded-lg bg-slate-100 dark:bg-neutral-900 border border-slate-200/80 dark:border-neutral-800 flex items-center justify-center p-1 shadow-xs shrink-0 overflow-hidden group-hover:scale-105 transition-transform">
            <Image
              src="/logo_black_v2.png"
              alt="SkillsCatalyst"
              width={28}
              height={28}
              className="w-full h-full object-contain dark:hidden"
              priority
            />
            <Image
              src="/logo_white_v2.png"
              alt="SkillsCatalyst"
              width={28}
              height={28}
              className="w-full h-full object-contain hidden dark:block"
              priority
            />
          </div>

          {/* Official Brand Title */}
          <span className="font-extrabold text-[15px] text-slate-900 dark:text-white tracking-tight transition-colors">
            SkillsCatalyst
          </span>
        </Link>
      </div>

      {/* ── Right Section: Icons, Badges & Profile ── */}
      <div className="flex items-center gap-2 sm:gap-3">
        {/* Privileged Mode Switcher (Visible to authenticated Platform Owner and Admin) */}
        {(isOwner || isAdmin) && (
          <button
            onClick={() => setAppMode(appMode === "admin" ? "student" : "admin")}
            title={appMode === "admin" ? "Switch to Student Mode" : "Switch to Admin Mode"}
            className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-slate-700 dark:text-neutral-200 border border-slate-200/80 dark:border-neutral-800 hover:border-slate-300 dark:hover:border-neutral-700 transition-colors cursor-pointer shrink-0 active:scale-[0.98]"
          >
            {appMode === "admin" ? (
              <>
                <ShieldAlert className="w-3.5 h-3.5 text-purple-600 dark:text-purple-400" />
                <span>Admin CMS</span>
              </>
            ) : (
              <>
                <GraduationCap className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400" />
                <span>Student Mode</span>
              </>
            )}
          </button>
        )}

        {/* ── Streak Mascot Button (Desktop Top Nav) ── */}
        <button
          onClick={() => setIsStreakModalOpen(true)}
          title={`${streakDays} Day Streak — Click to celebrate!`}
          aria-label={`${streakDays} Day Streak`}
          className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-lg text-xs font-semibold bg-slate-100 hover:bg-slate-200/80 dark:bg-neutral-900 dark:hover:bg-neutral-800 text-slate-800 dark:text-neutral-200 border border-slate-200/80 dark:border-neutral-800 hover:border-slate-300 dark:hover:border-neutral-700 transition-colors cursor-pointer group shrink-0 active:scale-[0.98]"
        >
          <MiniFlameMascot size={16} />
          <span className="font-extrabold text-xs tracking-tight text-slate-900 dark:text-white">
            {streakDays}
          </span>
        </button>

        {/* 1. Search Icon */}
        <button
          onClick={handleSearchClick}
          title="Search (⌘K)"
          aria-label="Search platform (⌘K)"
          className="p-1.5 text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-[#D5FF38] hover:bg-slate-100 dark:hover:bg-neutral-900 rounded-lg transition-colors cursor-pointer"
        >
          <Search className="w-[18px] h-[18px]" strokeWidth={2} />
        </button>

        {/* 2. Notification Button (Navigates cleanly to full Notifications page / closes when active) */}
        <div className="relative">
          <button
            id="desktop-notifications-button"
            onClick={() => {
              setIsUserMenuOpen(false);
              setIsNotificationOpen(false);
              if (isNotificationsPage) {
                if (typeof window !== "undefined" && window.history.length > 1) {
                  router.back();
                } else {
                  router.push("/dashboard");
                }
              } else {
                router.push("/notifications");
              }
            }}
            title={isNotificationsPage ? "Close notifications" : "Notifications"}
            aria-label="Open notifications"
            aria-expanded={isNotificationOpen}
            className={`relative p-1.5 rounded-lg transition-colors cursor-pointer group ${
              isNotificationsPage
                ? "text-white bg-[#18191E]"
                : "text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-neutral-900"
            }`}
          >
            {isNotificationsPage ? (
              <X className="w-[18px] h-[18px]" strokeWidth={2} />
            ) : (
              <Bell
                className="w-[18px] h-[18px] transition-transform duration-200 group-hover:rotate-12"
                strokeWidth={2}
              />
            )}
            {!isNotificationsPage && unreadCount > 0 && (
              <span className="absolute top-1 right-1 inline-flex rounded-full h-2 w-2 bg-[#D5FF38] ring-1.5 ring-white dark:ring-black" />
            )}
          </button>

          <NotificationPanel
            isOpen={isNotificationOpen}
            onClose={() => setIsNotificationOpen(false)}
            align="right"
          />
        </div>

        {/* 3. User Initials Avatar */}
        <div className="relative">
          <button
            onClick={() => {
              setIsUserMenuOpen(!isUserMenuOpen);
              setIsNotificationOpen(false);
            }}
            title={`Account (${userDisplayName})`}
            aria-label={`Account (${userDisplayName})`}
            aria-expanded={isUserMenuOpen}
            className="w-8 h-8 rounded-full bg-[#FEF9C3] text-[#713F12] border border-[#FDE047]/60 flex items-center justify-center font-bold text-xs shadow-2xs hover:ring-2 hover:ring-[#D5FF38]/50 transition-all cursor-pointer"
          >
            {userInitials}
          </button>

          {/* User Profile Dropdown */}
          {isUserMenuOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setIsUserMenuOpen(false)} />
              <div className="absolute right-0 top-[46px] w-60 bg-white dark:bg-black border border-slate-200/90 dark:border-neutral-800 rounded-2xl shadow-xl shadow-slate-900/10 z-50 py-1.5 flex flex-col animate-in fade-in zoom-in-95 duration-100">
                <div className="px-3 py-2 border-b border-slate-100 dark:border-neutral-800 text-left">
                  <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{userDisplayName}</p>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                    {session?.email || (isLoading ? "Verifying session..." : "Guest session")}
                  </p>
                </div>

                {/* Workspace Mode Switcher Segment (Strictly for Owner and Admin) */}
                {(isOwner || isAdmin) && (
                  <div className="px-3 py-2.5 border-b border-slate-100 dark:border-neutral-800 bg-slate-50/70 dark:bg-neutral-950">
                    <div className="flex items-center justify-between mb-1.5">
                      <span className="text-[10px] font-bold text-slate-400 dark:text-neutral-500 uppercase tracking-wider">
                        Workspace Mode
                      </span>
                      <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded-full bg-purple-100 dark:bg-purple-950/60 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {isOwner ? "Owner" : "Admin"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-1 p-0.5 bg-slate-200/80 dark:bg-neutral-900 rounded-lg">
                      <button
                        onClick={() => {
                          setAppMode("student");
                          setIsUserMenuOpen(false);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                          appMode === "student"
                            ? "bg-white dark:bg-black text-slate-900 dark:text-white shadow-2xs font-bold"
                            : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <GraduationCap className="w-3.5 h-3.5 text-slate-700 dark:text-[#D5FF38]" />
                        <span>Student</span>
                      </button>
                      <button
                        onClick={() => {
                          setAppMode("admin");
                          setIsUserMenuOpen(false);
                        }}
                        className={`flex items-center justify-center gap-1.5 py-1.5 px-2 rounded-md text-[11px] font-semibold transition-all cursor-pointer ${
                          appMode === "admin"
                            ? "bg-purple-600 text-white shadow-2xs font-bold"
                            : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        <ShieldAlert className="w-3.5 h-3.5 text-white" />
                        <span>Admin</span>
                      </button>
                    </div>
                  </div>
                )}

                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    router.push("/profile");
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  <User className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400" /> My Profile
                </button>
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    router.push("/settings/edit");
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-medium text-slate-700 dark:text-neutral-300 hover:bg-slate-100 dark:hover:bg-neutral-900 hover:text-slate-900 dark:hover:text-white transition-colors cursor-pointer text-left"
                >
                  <Settings className="w-3.5 h-3.5 text-slate-500 dark:text-neutral-400" /> Account Settings
                </button>
                <div className="h-px bg-slate-100 dark:bg-neutral-800 my-1" />
                <button
                  onClick={() => {
                    setIsUserMenuOpen(false);
                    void logout();
                  }}
                  className="flex items-center gap-2 px-3 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/30 transition-colors cursor-pointer text-left"
                >
                  <LogOut className="w-3.5 h-3.5 text-rose-500" /> Log out
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* ── Streak Celebration Modal ── */}
      <StreakCelebrationModal
        isOpen={isStreakModalOpen}
        streakDays={streakDays}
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
    </header>
  );
}
