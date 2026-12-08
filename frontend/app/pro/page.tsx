"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Code2,
  Crown,
  GitBranch,
  Loader2,
  Lock,
  LogIn,
  Play,
  ShieldCheck,
  Sparkles,
  Tag,
  Video,
  X,
} from "lucide-react";
import { PRICING_PLANS_CONFIG } from "@/components/pricing/SkillsCatalystPricingSection";
import { useAuth } from "@/lib/auth";
import { useSubscription } from "@/hooks/useSubscription";
import {
  createPaymentOrder,
  validateCoupon,
  type CouponValidationResponse,
} from "@/lib/api/payment";
import {
  fetchSubscriptionPlans,
  type SubscriptionPlanDTO,
} from "@/lib/api/subscription";

const PRO_BENEFITS = [
  {
    id: "skillbits",
    title: "SkillBits",
    subtitle: "Short, high-quality skill videos & bites",
    icon: Play,
  },
  {
    id: "placement",
    title: "Complete Placement Prep",
    subtitle: "Aptitude, reasoning, verbal & 660+ company sets",
    icon: Code2,
  },
  {
    id: "roadmaps",
    title: "All Roadmaps",
    subtitle: "Structured role paths with projects & milestones",
    icon: GitBranch,
  },
  {
    id: "videos",
    title: "Unlimited Learning Videos",
    subtitle: "Unrestricted access to tracks, courses & playlists",
    icon: Video,
  },
  {
    id: "mentor",
    title: "AI Mentor Pro",
    subtitle: "Unlimited AI coaching, ATS reviews & smart prep",
    icon: Sparkles,
  },
] as const;

export default function GoProPage() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const { session, isLoading: authLoading } = useAuth();
  const {
    plan: currentPlan,
    isPremium,
    expiresAt,
    refetch: refetchSubscription,
  } = useSubscription();

  const [selectedBilling, setSelectedBilling] = useState<"1month" | "3months">("1month");
  const [billingDirection, setBillingDirection] = useState<1 | -1>(1);
  const [serverPlans, setServerPlans] = useState<SubscriptionPlanDTO[]>([]);
  const [plansLoading, setPlansLoading] = useState(true);
  const [plansError, setPlansError] = useState<string | null>(null);

  const [showCheckout, setShowCheckout] = useState(false);
  const [couponCodeInput, setCouponCodeInput] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<CouponValidationResponse | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [isInitiatingPayment, setIsInitiatingPayment] = useState(false);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    refetchSubscription();

    fetchSubscriptionPlans()
      .then((data) => {
        if (active) {
          setServerPlans(data);
          setPlansError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setPlansError(err?.message || "Failed to load live pricing plans.");
        }
      })
      .finally(() => {
        if (active) setPlansLoading(false);
      });

    return () => {
      active = false;
    };
  }, [refetchSubscription]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && showCheckout && !isInitiatingPayment) {
        setShowCheckout(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showCheckout, isInitiatingPayment]);

  const monthlyPlan = serverPlans.find((p) => p.code === "premium_monthly");
  const threeMonthsPlan = serverPlans.find((p) => p.code === "premium_3_month");

  const monthlyPrice = monthlyPlan
    ? Math.round(monthlyPlan.price_in_paise / 100)
    : PRICING_PLANS_CONFIG.monthly.price;
  const threeMonthsPrice = threeMonthsPlan
    ? Math.round(threeMonthsPlan.price_in_paise / 100)
    : PRICING_PLANS_CONFIG.threeMonths.price;

  const monthlyOriginalPrice = PRICING_PLANS_CONFIG.monthly.originalPrice;
  const threeMonthsOriginalPrice = PRICING_PLANS_CONFIG.threeMonths.originalPrice;

  const resolveDiscountLabel = (
    price: number,
    originalPrice: number,
    canonicalPrice: number,
    canonicalLabel: string
  ) => {
    if (price === canonicalPrice) return canonicalLabel;
    if (originalPrice > 0 && price < originalPrice) {
      return `${Math.floor(((originalPrice - price) / originalPrice) * 100)}% OFF`;
    }
    return canonicalLabel;
  };

  const monthlyDiscountLabel = resolveDiscountLabel(
    monthlyPrice,
    monthlyOriginalPrice,
    PRICING_PLANS_CONFIG.monthly.price,
    PRICING_PLANS_CONFIG.monthly.discountLabel
  );
  const threeMonthsDiscountLabel = resolveDiscountLabel(
    threeMonthsPrice,
    threeMonthsOriginalPrice,
    PRICING_PLANS_CONFIG.threeMonths.price,
    PRICING_PLANS_CONFIG.threeMonths.discountLabel
  );

  const monthlyAvailable = monthlyPlan ? monthlyPlan.is_active : true;
  const threeMonthsAvailable = threeMonthsPlan ? threeMonthsPlan.is_active : true;

  const activePlanCode =
    selectedBilling === "1month" ? "premium_monthly" : "premium_3_month";
  const activePrice =
    selectedBilling === "1month" ? monthlyPrice : threeMonthsPrice;
  const activeOriginalPrice =
    selectedBilling === "1month" ? monthlyOriginalPrice : threeMonthsOriginalPrice;
  const activeDiscountLabel =
    selectedBilling === "1month" ? monthlyDiscountLabel : threeMonthsDiscountLabel;
  const activePlanName =
    selectedBilling === "1month"
      ? "SkillsCatalyst PRO (1 Month)"
      : "SkillsCatalyst PRO (3 Months)";
  const activePeriodLabel =
    selectedBilling === "1month" ? "/ month" : "/ 3 months";
  const isCurrentSelectedActive = isPremium && currentPlan === activePlanCode;
  const isSelectedAvailable =
    selectedBilling === "1month" ? monthlyAvailable : threeMonthsAvailable;

  const formattedExpiry = expiresAt
    ? new Date(expiresAt).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : null;

  const handleGoBack = () => {
    if (showCheckout && !isInitiatingPayment) {
      setShowCheckout(false);
      setCheckoutError(null);
      return;
    }
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/dashboard");
    }
  };

  const handleApplyCoupon = async () => {
    if (!couponCodeInput.trim()) return;
    setIsValidatingCoupon(true);
    setCouponError(null);
    try {
      const res = await validateCoupon(couponCodeInput.trim(), activePlanCode);
      setAppliedCoupon(res);
      setCouponError(null);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Invalid or ineligible coupon code.";
      setCouponError(msg);
      setAppliedCoupon(null);
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponCodeInput("");
    setCouponError(null);
  };

  const handleSelectBilling = (next: "1month" | "3months") => {
    if (next === selectedBilling) return;
    setBillingDirection(next === "3months" ? 1 : -1);
    setSelectedBilling(next);
    setAppliedCoupon(null);
    setCouponError(null);
  };

  const handleInitiatePhonePePayment = async () => {
    if (isInitiatingPayment) return;

    if (!session) {
      if (typeof window !== "undefined") {
        localStorage.setItem("skillscatalyst_selected_plan", selectedBilling);
      }
      router.push(`/login?plan=${selectedBilling}&next=/pro`);
      return;
    }

    const chosenPlan = serverPlans.find((p) => p.code === activePlanCode);
    if (serverPlans.length > 0 && (!chosenPlan || !chosenPlan.is_active)) {
      setCheckoutError("This plan has been deactivated or is no longer available.");
      return;
    }

    setIsInitiatingPayment(true);
    setCheckoutError(null);

    try {
      const order = await createPaymentOrder(
        activePlanCode,
        appliedCoupon?.coupon_code
      );
      if (order.checkout_url) {
        window.location.href = order.checkout_url;
      } else {
        throw new Error("PhonePe gateway did not return a valid checkout URL.");
      }
    } catch (err: unknown) {
      setIsInitiatingPayment(false);
      const msg =
        err instanceof Error
          ? err.message
          : "Failed to initialize secure PhonePe checkout. Please try again.";
      setCheckoutError(msg);
    }
  };

  const handleUpgradePress = () => {
    if (plansLoading || !isSelectedAvailable) return;
    if (isCurrentSelectedActive) {
      router.push("/dashboard");
      return;
    }
    setCheckoutError(null);
    setShowCheckout(true);
  };

  return (
    <div
      data-testid="go-pro-page"
      className="min-h-[100dvh] w-full bg-[#0D0F13] text-white flex flex-col justify-between relative overflow-x-clip select-none"
      style={{
        backgroundImage:
          "linear-gradient(125deg, #111318 0%, #15181F 45%, #1D212A 45.2%, #14171D 68%, #0E1014 100%)",
      }}
    >
      <div className="w-full max-w-[680px] mx-auto px-4 sm:px-7 pt-4 sm:pt-6 flex-1 flex flex-col justify-between">
        {/* Top Back Button Only (Zero Logo) */}
        <header className="relative z-30 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleGoBack}
            aria-label="Go back"
            className="w-10 h-10 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-white/[0.12] flex items-center justify-center text-white transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38]"
          >
            <ArrowLeft className="w-4 h-4" />
          </button>

          {isPremium && (
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#D5FF38] text-[#111317] text-xs font-black tracking-tight shadow-xs">
              <Crown className="w-3.5 h-3.5 text-[#111317] shrink-0" />
              <span>PRO User</span>
            </span>
          )}
        </header>

        {/* Top Hero Poster Section */}
        <div className="relative mt-1 sm:mt-2">
          {/* Proportional Hero Box Tying PNG Top Artwork (z-20) Flush to Tilted PRO Ticket (z-10) */}
          <div className="relative w-full aspect-[768/206]">
            <div
              aria-hidden="true"
              className="absolute inset-0 overflow-hidden pointer-events-none select-none z-20"
            >
              <Image
                src="/images/pro/go-pro-penguin-scene.png"
                alt=""
                width={768}
                height={1024}
                priority
                className="w-full h-auto block"
              />
            </div>

            {/* Tilted Acid-Lime PRO Ticket Locked Under Penguin's Paws (-7deg) */}
            <motion.div
              initial={
                shouldReduceMotion
                  ? false
                  : { opacity: 0, y: 12, scale: 0.94 }
              }
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 290, damping: 22 }
              }
              className="absolute left-[45%] sm:left-[47%] w-[53%] sm:w-[50%] top-[85%] z-10 origin-top"
            >
              <div className="relative w-full rounded-2xl bg-[#D5FF38] text-[#111317] px-4 py-3 sm:px-6 sm:py-4.5 -rotate-[7deg] shadow-[0_18px_40px_rgba(0,0,0,0.55)] border-b-[5px] sm:border-b-[6px] border-[#96B91D]">
                {/* Semicircular Stub Notches */}
                <span
                  aria-hidden="true"
                  className="absolute -left-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#13151B]"
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-2.5 top-1/2 -translate-y-1/2 w-5 h-5 rounded-full bg-[#13151B]"
                />
                {/* Vertical Dashed Stub Line */}
                <span
                  aria-hidden="true"
                  className="hidden sm:block absolute right-9 inset-y-3 border-r-2 border-dashed border-[#111317]/25"
                />

                <div className="pr-2 sm:pr-7">
                  <p className="text-[11px] sm:text-sm font-extrabold tracking-tight">
                    SkillsCatalyst
                  </p>
                  <div className="text-2xl sm:text-5xl font-black tracking-tighter leading-none">
                    PRO
                  </div>
                  <div className="mt-1 h-1 w-20 sm:w-28 rounded-full bg-[#111317]" />
                </div>
              </div>
            </motion.div>
          </div>

          {/* Go PRO Headline & Tagline Aligned On Left Beside Diagonal Card */}
          <div className="relative z-30 -mt-[14%] sm:-mt-[13%] flex items-start justify-between">
            <motion.div
              initial={shouldReduceMotion ? false : { opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={
                shouldReduceMotion
                  ? { duration: 0 }
                  : { duration: 0.42, ease: [0.22, 1, 0.36, 1] }
              }
              className="w-[44%] min-h-[145px] sm:min-h-[205px] space-y-2.5 sm:space-y-3"
            >
              <div className="leading-none">
                <span className="block text-4xl sm:text-5xl md:text-[52px] font-black italic tracking-tight text-white">
                  Go
                </span>
                <span className="mt-1 inline-block px-4 py-1 sm:px-5 sm:py-1.5 rounded-[16px] sm:rounded-[20px] bg-[#D5FF38] text-[#111317] text-3xl sm:text-5xl font-black tracking-tight -rotate-3">
                  PRO
                </span>
              </div>

              <p className="text-xs sm:text-[15px] font-medium text-neutral-200 leading-snug max-w-[20ch]">
                One plan for your{" "}
                <span className="relative inline-block font-semibold text-white">
                  complete learning journey
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 180 12"
                    fill="none"
                    className="w-full h-2.5 text-[#D5FF38] -mt-0.5"
                    preserveAspectRatio="none"
                  >
                    <path
                      d="M3 8.5C52 3 128 2.5 177 7"
                      stroke="currentColor"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                  </svg>
                </span>
              </p>
            </motion.div>

            {/* Curved Acid-Lime Pointer Arrow Under PRO Ticket */}
            <div
              aria-hidden="true"
              className="hidden sm:flex w-[50%] justify-start pl-8 pt-[152px]"
            >
              <svg
                width="34"
                height="44"
                viewBox="0 0 34 44"
                fill="none"
                className="text-[#D5FF38]"
              >
                <path
                  d="M20 2C12 12 9 24 12 39M12 39L5 31M12 39L21 33"
                  stroke="currentColor"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            </div>
          </div>
        </div>

        {/* Middle Poster Row: PRO Benefits + Plan Switcher Downside Benefits (Left) & Big White Price Card (Right) */}
        <div className="mt-4 sm:mt-5 grid grid-cols-1 sm:grid-cols-12 gap-7 sm:gap-5 items-center">
          {/* Left: PRO Benefits Card + 1 Month / 3 Months Switcher Directly Downside Benefits */}
          <div className="sm:col-span-7 flex flex-col gap-4">
            <div className="relative pt-3">
              <div className="absolute -top-0.5 left-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-[#1C1F26] border border-[#D5FF38]/35 p-1 pr-3 shadow-md">
                <span className="px-2.5 py-0.5 rounded-full bg-[#D5FF38] text-[#111317] text-xs font-black tracking-tight">
                  PRO
                </span>
                <span className="text-xs font-bold text-white">Benefits</span>
              </div>

              <div className="rounded-[22px] border border-[#D5FF38]/25 bg-[#15171C]/95 p-4 pt-6 sm:p-5 sm:pt-7 space-y-3 shadow-[0_20px_50px_rgba(0,0,0,0.45)] -rotate-[0.75deg]">
                {PRO_BENEFITS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <div key={item.id} className="flex items-start gap-3">
                      <div className="w-9 h-9 rounded-xl bg-[#21242D] border border-white/[0.1] flex items-center justify-center shrink-0 text-[#D5FF38]">
                        <Icon className="w-4 h-4 stroke-[2.2]" />
                      </div>
                      <div className="min-w-0">
                        <h2 className="text-[13.5px] sm:text-sm font-bold text-white leading-tight">
                          {item.title}
                        </h2>
                        <p className="text-[11px] sm:text-xs text-neutral-400 mt-0.5 leading-snug">
                          {item.subtitle}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* 1 Month / 3 Months Switcher Directly Downside PRO Benefits With Sliding Spring Pill */}
            <div
              role="tablist"
              aria-label="Choose PRO billing duration"
              className="w-full grid grid-cols-2 p-1 rounded-full bg-[#1B1D24] border border-white/15"
            >
              <button
                type="button"
                role="tab"
                aria-selected={selectedBilling === "1month"}
                onClick={() => handleSelectBilling("1month")}
                className={`relative py-2 px-3 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                  selectedBilling === "1month"
                    ? "text-[#111317]"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                {selectedBilling === "1month" && (
                  <motion.span
                    layoutId="pro-billing-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.01 }
                        : { type: "spring", stiffness: 460, damping: 32 }
                    }
                    className="absolute inset-0 rounded-full bg-[#D5FF38]"
                  />
                )}
                <span className="relative z-10">1 Month · ₹{monthlyPrice}</span>
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={selectedBilling === "3months"}
                onClick={() => handleSelectBilling("3months")}
                className={`relative py-2 px-3 rounded-full text-xs font-extrabold transition-colors cursor-pointer ${
                  selectedBilling === "3months"
                    ? "text-[#111317]"
                    : "text-neutral-300 hover:text-white"
                }`}
              >
                {selectedBilling === "3months" && (
                  <motion.span
                    layoutId="pro-billing-pill"
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.01 }
                        : { type: "spring", stiffness: 460, damping: 32 }
                    }
                    className="absolute inset-0 rounded-full bg-[#D5FF38]"
                  />
                )}
                <span className="relative z-10">3 Months · ₹{threeMonthsPrice}</span>
              </button>
            </div>
          </div>

          {/* Right: Big White Notched Price Card With Tactile Switch Animation & Continue Button */}
          <div className="sm:col-span-5 flex flex-col items-center justify-center pt-4 sm:pt-2">
            {/* Big White Notched Ticket */}
            <motion.div
              initial={{ rotate: -1.5, y: 0 }}
              animate={{
                rotate: shouldReduceMotion
                  ? -1.5
                  : selectedBilling === "1month"
                  ? -1.5
                  : 1.5,
                y: shouldReduceMotion
                  ? 0
                  : selectedBilling === "1month"
                  ? 0
                  : -3,
              }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.01 }
                  : { type: "spring", stiffness: 320, damping: 22 }
              }
              className="relative w-full max-w-[330px] rounded-[24px] bg-[#F4F3EE] text-[#111317] px-6 sm:px-7 pt-8 pb-6 text-center shadow-[0_24px_56px_rgba(0,0,0,0.6)] flex flex-col justify-between"
            >
              <span
                aria-hidden="true"
                className="absolute -left-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#14171D]"
              />
              <span
                aria-hidden="true"
                className="absolute -right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-[#14171D]"
              />

              {/* Highlighted Big Offer Pill (Spring Stamp Switch, Zero Glow) */}
              <AnimatePresence mode="wait" initial={false}>
                <motion.span
                  key={selectedBilling}
                  data-testid="pro-ticket-discount-badge"
                  initial={
                    shouldReduceMotion
                      ? false
                      : { scale: 0.72, rotate: 16, opacity: 0 }
                  }
                  animate={{ scale: 1, rotate: 6, opacity: 1 }}
                  exit={
                    shouldReduceMotion
                      ? { opacity: 0 }
                      : { scale: 0.75, rotate: -6, opacity: 0 }
                  }
                  transition={
                    shouldReduceMotion
                      ? { duration: 0.01 }
                      : { type: "spring", stiffness: 520, damping: 22 }
                  }
                  className="absolute -top-5 -right-3 px-4 py-1.5 sm:px-5 sm:py-2 rounded-full bg-[#D5FF38] border-[3px] border-[#111317] text-[#111317] text-sm sm:text-base font-black tracking-tight uppercase"
                >
                  {activeDiscountLabel}
                </motion.span>
              </AnimatePresence>

              <div className="overflow-hidden">
                <AnimatePresence mode="wait" initial={false} custom={billingDirection}>
                  <motion.div
                    key={selectedBilling}
                    custom={billingDirection}
                    initial={
                      shouldReduceMotion
                        ? false
                        : {
                            x: billingDirection * 28,
                            opacity: 0,
                            scale: 0.95,
                          }
                    }
                    animate={{ x: 0, opacity: 1, scale: 1 }}
                    exit={
                      shouldReduceMotion
                        ? { opacity: 0 }
                        : {
                            x: billingDirection * -28,
                            opacity: 0,
                            scale: 0.95,
                          }
                    }
                    transition={
                      shouldReduceMotion
                        ? { duration: 0.01 }
                        : { type: "spring", stiffness: 380, damping: 28 }
                    }
                  >
                    <p className="text-[11px] font-extrabold uppercase tracking-[0.12em] text-[#555964]">
                      {selectedBilling === "1month" ? "1 Month Pass" : "3 Months Pass"}
                    </p>

                    {/* Price Shock Comparison: Big Crossed-Out MRP Left, Highlighted Price Right */}
                    <div className="flex items-baseline justify-center gap-3.5 my-3">
                      <span
                        data-testid="pro-ticket-original-price"
                        className="text-[28px] sm:text-[34px] font-black text-[#DC2626] line-through decoration-[#DC2626] decoration-[3.5px] tracking-tight tabular-nums leading-none shrink-0"
                      >
                        ₹{activeOriginalPrice.toLocaleString("en-IN")}
                      </span>

                      <div className="relative inline-block shrink-0">
                        <motion.span
                          aria-hidden="true"
                          initial={shouldReduceMotion ? false : { scaleX: 0 }}
                          animate={{ scaleX: 1 }}
                          transition={
                            shouldReduceMotion
                              ? { duration: 0.01 }
                              : { duration: 0.28, delay: 0.06, ease: [0.22, 1, 0.36, 1] }
                          }
                          className="origin-left absolute inset-x-0 bottom-1 h-4.5 sm:h-5.5 rounded-md bg-[#D5FF38] -rotate-1"
                        />
                        <span
                          data-testid="pro-ticket-selling-price"
                          className="relative text-[44px] sm:text-[52px] font-black tracking-tight text-[#111317] leading-none tabular-nums"
                        >
                          {plansLoading ? "..." : `₹${activePrice}`}
                        </span>
                      </div>
                    </div>

                    <div>
                      <span className="inline-block px-4 py-1 rounded-full bg-[#E3E2DC] text-xs font-bold text-[#2A2D34]">
                        {activePeriodLabel}
                      </span>
                    </div>

                    {plansError && (
                      <p className="mt-2 text-[10px] text-neutral-500">
                        Standard pricing shown
                      </p>
                    )}
                  </motion.div>
                </AnimatePresence>
              </div>

              {/* Ticket Tear Line & Embedded Continue Action */}
              <div className="mt-5 pt-4 border-t-2 border-dashed border-[#111317]/15">
                {isCurrentSelectedActive ? (
                  <div className="space-y-1.5 text-center">
                    <div className="w-full py-3.5 px-5 rounded-full bg-[#D5FF38] border-2 border-[#111317] text-[#111317] font-black text-sm flex items-center justify-center gap-2 shadow-[0_8px_20px_rgba(17,19,23,0.14)]">
                      <Crown className="w-4 h-4 shrink-0" />
                      <span>PRO User Active</span>
                    </div>
                    <p className="text-[11px] font-semibold text-neutral-600">
                      {formattedExpiry
                        ? `Valid till ${formattedExpiry}`
                        : "Full PRO access unlocked"}
                    </p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleUpgradePress}
                    disabled={plansLoading || !isSelectedAvailable}
                    className="w-full py-3.5 px-5 rounded-full bg-[#D5FF38] hover:bg-[#c7f432] disabled:opacity-60 border-2 border-[#111317] text-[#111317] font-black text-base shadow-[0_8px_20px_rgba(17,19,23,0.16)] transition-all active:scale-98 flex items-center justify-center gap-2 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#111317] focus-visible:ring-offset-2 focus-visible:ring-offset-[#F4F3EE]"
                  >
                    <span>
                      {!isSelectedAvailable && serverPlans.length > 0
                        ? "Currently Unavailable"
                        : "Continue"}
                    </span>
                    <ArrowRight className="w-4 h-4 stroke-[2.75]" />
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        </div>

        {/* Bottom Wooden Desk Penguin Scene Anchored Cleanly */}
        <div
          aria-hidden="true"
          className="relative w-full mt-5 sm:mt-7 aspect-[768/297] overflow-hidden flex items-end pointer-events-none select-none"
        >
          <Image
            src="/images/pro/go-pro-penguin-scene.png"
            alt=""
            width={768}
            height={1024}
            className="w-full h-auto block shrink-0"
          />
        </div>
      </div>

      {/* Bottom Half-Page Buying Sheet (Covers Strictly Bottom ~Half of Page When Upgrade Clicked) */}
      <AnimatePresence>
        {showCheckout && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Complete PRO purchase"
            data-testid="pro-checkout-sheet"
            className="fixed inset-0 z-50 flex flex-col justify-end"
          >
            {/* Upper Scrim Leaving Poster Visible Above */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={shouldReduceMotion ? { duration: 0.01 } : undefined}
              onClick={() => {
                if (!isInitiatingPayment) setShowCheckout(false);
              }}
              className="fixed inset-0 bg-black/60"
            />

            {/* Bottom Half-Page Drawer (~50% Height) */}
            <motion.div
              initial={shouldReduceMotion ? false : { y: "100%" }}
              animate={{ y: 0 }}
              exit={shouldReduceMotion ? { opacity: 0 } : { y: "100%" }}
              transition={
                shouldReduceMotion
                  ? { duration: 0.01 }
                  : { type: "spring", stiffness: 360, damping: 34 }
              }
              className="relative z-10 w-full max-w-[680px] mx-auto max-h-[54dvh] overflow-y-auto rounded-t-[28px] border-t border-x border-white/15 bg-[#161820] px-5 sm:px-7 pt-3 pb-6 shadow-[0_-20px_60px_rgba(0,0,0,0.85)]"
            >
              {/* Drag Indicator Pill */}
              <div
                aria-hidden="true"
                className="w-11 h-1 rounded-full bg-white/20 mx-auto mb-3.5"
              />

              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-[11px] font-semibold text-[#D5FF38] flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" />
                      <span>PhonePe Checkout</span>
                    </p>
                    <h2 className="text-base sm:text-lg font-extrabold text-white mt-0.5">
                      {activePlanName}
                    </h2>
                  </div>

                  <div className="flex items-center gap-3">
                    <div className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-[#D5FF38] text-[#111317] text-[11px] font-black tracking-tight uppercase">
                          {activeDiscountLabel}
                        </span>
                      </div>
                      {appliedCoupon ? (
                        <div className="flex items-baseline justify-end gap-2 mt-1">
                          <span className="text-sm sm:text-base font-black text-rose-400 line-through decoration-2 tabular-nums">
                            ₹{activeOriginalPrice.toLocaleString("en-IN")}
                          </span>
                          <span className="text-xs text-neutral-400 line-through tabular-nums">
                            ₹{activePrice}
                          </span>
                          <span className="text-xl font-black text-[#D5FF38] tabular-nums">
                            ₹
                            {(appliedCoupon.final_amount_in_paise / 100)
                              .toFixed(2)
                              .replace(/\.00$/, "")}
                          </span>
                        </div>
                      ) : (
                        <div className="flex items-baseline justify-end gap-2 mt-1">
                          <span className="text-base sm:text-lg font-black text-rose-400 line-through decoration-2 tabular-nums">
                            ₹{activeOriginalPrice.toLocaleString("en-IN")}
                          </span>
                          <span className="text-xl sm:text-2xl font-black text-white tabular-nums">
                            ₹{activePrice}
                          </span>
                        </div>
                      )}
                    </div>
                    <button
                      type="button"
                      aria-label="Close checkout"
                      disabled={isInitiatingPayment}
                      onClick={() => setShowCheckout(false)}
                      className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.15] flex items-center justify-center text-neutral-300 hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Plan Picker Inside Bottom Buying Drawer (MRP Crossed Left, Offer Right, Big Discount Badge) */}
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    disabled={isInitiatingPayment}
                    onClick={() => handleSelectBilling("1month")}
                    className={`rounded-2xl border px-3 py-2 text-left transition-all cursor-pointer ${
                      selectedBilling === "1month"
                        ? "bg-[#D5FF38]/10 border-[#D5FF38]"
                        : "bg-black/30 border-white/10 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-white">
                        1 Month
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#D5FF38] text-[#111317] text-[10px] font-black uppercase shadow-xs">
                        {monthlyDiscountLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                      <span className="text-base sm:text-lg font-black text-rose-400 line-through decoration-2 tabular-nums">
                        ₹{monthlyOriginalPrice.toLocaleString("en-IN")}
                      </span>
                      <span className="text-lg sm:text-xl font-black text-white tabular-nums">
                        ₹{monthlyPrice}
                      </span>
                      <span className="text-[10px] text-neutral-400">/mo</span>
                    </div>
                  </button>

                  <button
                    type="button"
                    disabled={isInitiatingPayment}
                    onClick={() => handleSelectBilling("3months")}
                    className={`rounded-2xl border px-3 py-2 text-left transition-all cursor-pointer ${
                      selectedBilling === "3months"
                        ? "bg-[#D5FF38]/10 border-[#D5FF38]"
                        : "bg-black/30 border-white/10 hover:border-white/25"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="text-[11px] font-bold text-white">
                        3 Months
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-[#D5FF38] text-[#111317] text-[10px] font-black uppercase shadow-xs">
                        {threeMonthsDiscountLabel}
                      </span>
                    </div>
                    <div className="mt-1 flex items-baseline gap-2 flex-wrap">
                      <span className="text-base sm:text-lg font-black text-rose-400 line-through decoration-2 tabular-nums">
                        ₹{threeMonthsOriginalPrice.toLocaleString("en-IN")}
                      </span>
                      <span className="text-lg sm:text-xl font-black text-white tabular-nums">
                        ₹{threeMonthsPrice}
                      </span>
                      <span className="text-[10px] text-neutral-400">/3mo</span>
                    </div>
                  </button>
                </div>

                {/* Coupon Input */}
                <div className="rounded-2xl bg-black/35 border border-white/10 p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label
                      htmlFor="pro-coupon-input"
                      className="text-xs font-semibold text-neutral-300 flex items-center gap-1.5"
                    >
                      <Tag className="w-3.5 h-3.5 text-[#D5FF38]" />
                      <span>Promotional Coupon</span>
                    </label>
                    {appliedCoupon && (
                      <button
                        type="button"
                        onClick={handleRemoveCoupon}
                        className="text-[11px] text-rose-400 hover:text-rose-300 font-semibold cursor-pointer"
                      >
                        Remove
                      </button>
                    )}
                  </div>

                  {!appliedCoupon ? (
                    <div className="flex gap-2">
                      <input
                        id="pro-coupon-input"
                        type="text"
                        value={couponCodeInput}
                        onChange={(e) => {
                          setCouponCodeInput(e.target.value.toUpperCase());
                          setCouponError(null);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") {
                            e.preventDefault();
                            handleApplyCoupon();
                          }
                        }}
                        placeholder="Enter coupon code"
                        disabled={isValidatingCoupon || !session}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#111317] border border-white/15 focus:border-[#D5FF38] focus:outline-none text-white text-xs placeholder:text-neutral-500 uppercase tracking-wider"
                      />
                      <button
                        type="button"
                        onClick={handleApplyCoupon}
                        disabled={
                          isValidatingCoupon || !couponCodeInput.trim() || !session
                        }
                        className="px-4 py-2 rounded-xl bg-[#D5FF38] hover:bg-[#c8f432] disabled:opacity-50 text-[#111317] font-bold text-xs transition-colors cursor-pointer shrink-0 flex items-center gap-1.5"
                      >
                        {isValidatingCoupon ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <span>Apply</span>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="p-2 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>
                        <strong>{appliedCoupon.coupon_code}</strong> applied (
                        {appliedCoupon.message})
                      </span>
                    </div>
                  )}

                  {couponError && (
                    <p className="text-[11px] text-rose-400 flex items-center gap-1">
                      <AlertCircle className="w-3 h-3 shrink-0" />
                      <span>{couponError}</span>
                    </p>
                  )}
                </div>

                {!session && !authLoading && (
                  <div className="p-2.5 rounded-xl bg-amber-500/15 border border-amber-400/30 text-amber-200 text-xs flex items-center justify-center gap-1.5">
                    <LogIn className="w-3.5 h-3.5" />
                    <span>Sign in required to link PRO subscription</span>
                  </div>
                )}

                {checkoutError && (
                  <div className="p-2.5 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-300 text-xs flex items-start gap-2">
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                    <span>{checkoutError}</span>
                  </div>
                )}

                {!session && !authLoading ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (typeof window !== "undefined") {
                        localStorage.setItem(
                          "skillscatalyst_selected_plan",
                          selectedBilling
                        );
                      }
                      router.push(`/login?plan=${selectedBilling}&next=/pro`);
                    }}
                    className="w-full py-3.5 px-6 rounded-full bg-[#D5FF38] hover:bg-[#c8f432] text-[#111317] font-black text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>Sign In to Pay ₹{activePrice}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleInitiatePhonePePayment}
                    disabled={isInitiatingPayment}
                    className="w-full py-3.5 px-6 rounded-full bg-[#D5FF38] hover:bg-[#c8f432] disabled:opacity-60 text-[#111317] font-black text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
                  >
                    {isInitiatingPayment ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Connecting to PhonePe...</span>
                      </>
                    ) : (
                      <>
                        <Lock className="w-4 h-4" />
                        <span>
                          {appliedCoupon &&
                          appliedCoupon.final_amount_in_paise === 0
                            ? "Claim Free Access with Coupon"
                            : `Pay ₹${
                                appliedCoupon
                                  ? (
                                      appliedCoupon.final_amount_in_paise / 100
                                    )
                                      .toFixed(2)
                                      .replace(/\.00$/, "")
                                  : activePrice
                              } via PhonePe`}
                        </span>
                        <ArrowRight className="w-4 h-4" />
                      </>
                    )}
                  </button>
                )}

                <p className="text-center text-[11px] text-neutral-400 flex items-center justify-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>UPI, Cards &amp; NetBanking • 7-day refund guarantee</span>
                </p>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
