"use client";

import React, { useState } from "react";
import QuickHubNav from "@/components/QuickHubNav";
import EventHeroCard from "@/components/EventHeroCard";
import { TechNewsStories } from "@/components/tech-news/TechNewsStories";
import RecommendedFriendsStrip from "@/components/social/RecommendedFriendsStrip";
import StreakCoinsXpStrip from "@/components/dashboard/StreakCoinsXpStrip";
import FeaturedCoursesStrip from "@/components/dashboard/FeaturedCoursesStrip";
import AiCatalystBanner from "@/components/dashboard/AiCatalystBanner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchDashboardData, getCachedDailyTotalXp, getLocalCalendarDateStr, syncDailyLoginStreak } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import { usePricingModal } from "@/contexts/PricingModalContext";
import { motion } from "framer-motion";
import { CheckCircle2, X, Loader2, Clock, AlertCircle } from "lucide-react";
import { fetchPaymentStatus } from "@/lib/api/payment";
import StreakCelebrationModal from "@/components/auth/StreakCelebrationModal";

interface PaymentBannerState {
  type: "verifying" | "success" | "pending" | "failed" | "error";
  message: string;
}

export default function DashboardPage() {
  const { session } = useAuth();
  const userId = session?.user_id;
  const { openPricingModal } = usePricingModal();
  const [paymentBanner, setPaymentBanner] = useState<PaymentBannerState | null>(null);
  const { refetch: refetchSubscription } = useSubscription();

  const queryClient = useQueryClient();
  const { data } = useQuery({
    queryKey: ["dashboard", userId],
    queryFn: () => fetchDashboardData(),
    enabled: !!session?.user_id,
  });

  // ── Streak Celebration & Daily XP State ──
  const [showStreakModal, setShowStreakModal] = useState(false);
  const [celebrationStreakDays, setCelebrationStreakDays] = useState(1);
  const [syncedTotalXp, setSyncedTotalXp] = useState<number | null>(null);

  const handleCloseStreakModal = React.useCallback(() => {
    setShowStreakModal(false);
  }, []);

  React.useEffect(() => {
    if (typeof window === "undefined" || !userId) return;

    const cachedXp = getCachedDailyTotalXp(userId);
    if (cachedXp !== null) {
      setSyncedTotalXp(cachedXp);
    }

    const todayStr = getLocalCalendarDateStr(new Date());
    const celebratedKey = `sc_streak_celebrated_${userId}_${todayStr}`;
    const wasCelebratedToday = localStorage.getItem(celebratedKey) === "true";
    const dailyXpSynced = localStorage.getItem(`sc_daily_xp_date_v2_${userId}`) === todayStr;
    const explicitFlag = sessionStorage.getItem("sc_show_streak_celebration") === "true";
    const storedStreak = sessionStorage.getItem("sc_celebration_streak");
    const shouldShowModal = explicitFlag || !wasCelebratedToday;

    if (shouldShowModal) {
      sessionStorage.removeItem("sc_show_streak_celebration");
      localStorage.setItem(celebratedKey, "true");

      const currentStreak = data?.user?.streakDays ?? data?.metrics?.streakDays ?? 1;
      const initialStreak = storedStreak ? parseInt(storedStreak, 10) : currentStreak;
      setCelebrationStreakDays(initialStreak > 0 ? initialStreak : 1);
      setShowStreakModal(true);
    }

    if (shouldShowModal || !dailyXpSynced) {
      syncDailyLoginStreak(userId)
        .then((realStreak) => {
          if (realStreak && realStreak > 0) {
            setCelebrationStreakDays(realStreak);
          }
          const latestXp = getCachedDailyTotalXp(userId);
          if (latestXp !== null) {
            setSyncedTotalXp(latestXp);
            queryClient.setQueryData<Record<string, unknown>>(
              ["dashboard", userId],
              (prev) => {
                if (!prev || typeof prev !== "object") return prev;
                const prevUser =
                  prev.user && typeof prev.user === "object"
                    ? (prev.user as Record<string, unknown>)
                    : {};
                return {
                  ...prev,
                  user: {
                    ...prevUser,
                    streakDays: realStreak > 0 ? realStreak : prevUser.streakDays,
                    totalXp: latestXp,
                  },
                };
              }
            );
          }
          queryClient.invalidateQueries({ queryKey: ["dashboard", userId] });
        })
        .catch(() => {});
    }
  }, [userId, data?.user?.streakDays, data?.metrics?.streakDays, queryClient]);

  React.useEffect(() => {
    if (typeof window === "undefined") return;

    const params = new URLSearchParams(window.location.search);
    const hasPaymentParam = params.has("payment");
    const orderId = params.get("order_id") || params.get("merchant_order_id");

    if (!hasPaymentParam && !orderId) return;

    let isMounted = true;

    if (orderId) {
      setPaymentBanner({
        type: "verifying",
        message: "Verifying your transaction with PhonePe...",
      });

      fetchPaymentStatus(orderId)
        .then(async (res) => {
          if (!isMounted) return;

          // Strictly require BOTH status === "success" AND is_completed === true
          if (res?.status === "success" && res?.is_completed) {
            setPaymentBanner({
              type: "success",
              message: "Payment Confirmed: Your Premium access is active across all questions, prep, and roadmaps.",
            });
            try {
              if (typeof window !== "undefined") {
                window.dispatchEvent(new CustomEvent("subscription-updated"));
              }
              await Promise.resolve(refetchSubscription());
            } catch (subErr) {
              console.error("[Dashboard] Subscription refetch failed after verified payment:", subErr);
            }
          } else if ((res?.status === "pending" || res?.status === "created") && !res?.is_completed) {
            setPaymentBanner({
              type: "pending",
              message: "Payment Processing: PhonePe is confirming your payment. Your access will activate shortly.",
            });
            try {
              await Promise.resolve(refetchSubscription());
            } catch {
              // Ignore
            }
          } else if (res?.status === "failed" || res?.status === "cancelled") {
            setPaymentBanner({
              type: "failed",
              message: "Payment Not Completed: The transaction was cancelled or failed. You have not been charged.",
            });
          } else {
            // Contradictory, missing, or unknown status values (e.g. status=pending with is_completed=true)
            setPaymentBanner({
              type: "error",
              message: "Transaction Status Unverified: Please check your payment history or contact support.",
            });
          }
        })
        .catch(() => {
          if (!isMounted) return;
          setPaymentBanner({
            type: "error",
            message: "Verification Unavailable: Could not verify payment transaction. Please check your payment history or contact support.",
          });
        })
        .finally(() => {
          try {
            const cleanUrl = window.location.pathname;
            window.history.replaceState({}, document.title, cleanUrl);
          } catch {
            // Ignore in unsupported environments
          }
        });
    } else if (hasPaymentParam) {
      // Unverified query parameter without order_id: do NOT show false success banner
      try {
        const cleanUrl = window.location.pathname;
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {
        // Ignore
      }
    }

    return () => {
      isMounted = false;
    };
  }, [refetchSubscription]);

  // Framer Motion Animation Variants for smooth entrance
  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.05,
      },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 22, scale: 0.98 },
    visible: {
      opacity: 1,
      y: 0,
      scale: 1,
      transition: {
        type: "spring" as const,
        stiffness: 320,
        damping: 25,
      },
    },
  };

  const rightPanelVariants = {
    hidden: { opacity: 0, x: 28 },
    visible: {
      opacity: 1,
      x: 0,
      transition: {
        type: "spring" as const,
        stiffness: 300,
        damping: 26,
        delay: 0.25,
      },
    },
  };

  return (
    <>
      {/* ── Streak Celebration Modal (Img 1 -> Img 3) ── */}
      <StreakCelebrationModal
        streakDays={celebrationStreakDays}
        isOpen={showStreakModal}
        onContinue={handleCloseStreakModal}
      />

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="max-w-[1060px] xl:max-w-[1100px] mx-auto space-y-4 sm:space-y-5 pb-16 sm:pb-24"
      >
      {/* ── Authoritative Payment Confirmation Banner ── */}
      {paymentBanner && (
        <motion.div
          initial={{ opacity: 0, y: -10, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          className={`mt-[62px] md:mt-0 p-3.5 sm:p-4 rounded-2xl border text-xs sm:text-sm font-medium flex items-center justify-between gap-3 shadow-sm transition-colors ${
            paymentBanner.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-950 dark:bg-emerald-950/40 dark:border-emerald-500/40 dark:text-emerald-100 dark:shadow-emerald-950/30"
              : paymentBanner.type === "pending" || paymentBanner.type === "verifying"
              ? "bg-amber-50 border-amber-300 text-amber-950 dark:bg-amber-950/40 dark:border-amber-500/40 dark:text-amber-100 dark:shadow-amber-950/30"
              : "bg-red-50 border-red-300 text-red-950 dark:bg-rose-950/40 dark:border-rose-500/40 dark:text-rose-100 dark:shadow-rose-950/30"
          }`}
        >
          <div className="flex items-center gap-2.5">
            {paymentBanner.type === "verifying" && (
              <Loader2 className="w-5 h-5 text-amber-600 dark:text-amber-400 animate-spin shrink-0" />
            )}
            {paymentBanner.type === "success" && (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            )}
            {paymentBanner.type === "pending" && (
              <Clock className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0" />
            )}
            {(paymentBanner.type === "failed" || paymentBanner.type === "error") && (
              <AlertCircle className="w-5 h-5 text-red-600 dark:text-rose-400 shrink-0" />
            )}
            <span className="font-semibold text-inherit">{paymentBanner.message}</span>
          </div>
          <button
            onClick={() => setPaymentBanner(null)}
            className={`p-1.5 rounded-lg transition-colors cursor-pointer shrink-0 ${
              paymentBanner.type === "success"
                ? "text-emerald-700 hover:text-emerald-950 hover:bg-emerald-100 dark:text-emerald-300 dark:hover:text-white dark:hover:bg-white/10"
                : paymentBanner.type === "pending" || paymentBanner.type === "verifying"
                ? "text-amber-700 hover:text-amber-950 hover:bg-amber-100 dark:text-amber-300 dark:hover:text-white dark:hover:bg-white/10"
                : "text-red-700 hover:text-red-950 hover:bg-red-100 dark:text-rose-300 dark:hover:text-white dark:hover:bg-white/10"
            }`}
            aria-label="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </motion.div>
      )}

      {/* ── Main Content Grid: Balanced Side-by-Side Dashboard ── */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6 items-start lg:items-stretch">
        {/* Left Main Area: Event Hero Banner + Mobile Curved Sheet (Quick Hub) */}
        <motion.div
          variants={itemVariants}
          className="w-full min-w-0 md:space-y-4"
        >
          <EventHeroCard onOpenPricing={openPricingModal} />
          <div className="relative z-10 -mt-6 md:mt-0 -mx-3.5 sm:-mx-6 md:mx-0 px-3.5 sm:px-6 md:px-0 pt-4 md:pt-0 rounded-t-[24px] md:rounded-none bg-white dark:bg-black md:bg-transparent space-y-3.5 sm:space-y-4">
            {/* Quick Hub Navigation with Auto-Swiping Learning Path Deck */}
            <QuickHubNav />
          </div>
        </motion.div>

        {/* Right / Secondary Area: TechNews, Recommended Friends, and Streak/Diamonds/XP strip */}
        <motion.div
          variants={itemVariants}
          className="w-full min-w-0 flex flex-col gap-3.5 sm:gap-5 lg:gap-5 lg:pt-4"
        >
          {/* TechNews Strip (Directly on canvas, at start of right column on desktop) */}
          <TechNewsStories />
          {/* Skill-Matched Friend Recommendations */}
          <RecommendedFriendsStrip />
          {/* Streak Mascot, Diamonds & XP Strip */}
          <div className="w-full lg:mt-5">
            <StreakCoinsXpStrip
              streakDays={data?.user?.streakDays ?? data?.metrics?.streakDays ?? celebrationStreakDays}
              xp={data?.user?.totalXp ?? syncedTotalXp ?? 0}
              onStreakClick={() => {
                setCelebrationStreakDays(
                  Math.max(1, data?.user?.streakDays ?? data?.metrics?.streakDays ?? celebrationStreakDays)
                );
                setShowStreakModal(true);
              }}
            />
          </div>
        </motion.div>
      </div>

      {/* ── Gradient-Banner Courses Strip Below Main Grid ── */}
      <motion.div variants={itemVariants} className="w-full pt-1">
        <FeaturedCoursesStrip />
      </motion.div>

      {/* ── Horizontal Acid Lime Spotlight Card Below Courses ── */}
      <motion.div variants={itemVariants} className="w-full">
        <AiCatalystBanner />
      </motion.div>

      {/* ── Downside Brand Signature (Techsnap-Style Mobile Footer) ── */}
      <motion.div
        variants={itemVariants}
        className="pt-10 sm:pt-14 pb-8 sm:pb-12 select-none"
      >
        <div className="flex flex-col items-start text-left">
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#3A3C46] dark:text-[#4A4D58] leading-[1.2]">
            Built for students.
          </h2>
          <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-[#3A3C46] dark:text-[#4A4D58] leading-[1.2] mt-0.5">
            Made for their dreams
          </h2>
        </div>

        <div className="w-full h-px bg-slate-200 dark:bg-[#1E2028] my-4" />

        <p className="text-xs sm:text-sm font-medium text-neutral-400 dark:text-[#525562] tracking-wide">
          skillscatalyst
        </p>
      </motion.div>
    </motion.div>
    </>
  );
}
