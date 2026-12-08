"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  motion,
  useReducedMotion,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import NumberFlow from "@number-flow/react";
import { CheckCheck } from "lucide-react";
import SmoothReveal from "@/components/landing/SmoothReveal";
import { cn } from "@/lib/utils";

const PricingSwitch = ({
  button1,
  button2,
  onSwitch,
  className,
  layoutId,
}: {
  button1: string;
  button2: string;
  onSwitch: (value: string) => void;
  className?: string;
  layoutId?: string;
}) => {
  const [selected, setSelected] = useState("0");
  const uniqueId = useId();
  const switchLayoutId = layoutId || `switch-${uniqueId}`;

  const handleSwitch = (value: string) => {
    setSelected(value);
    onSwitch(value);
  };

  return (
    <div
      className={cn(
        "relative z-10 w-full flex rounded-full bg-neutral-100 border border-slate-200 p-1",
        className
      )}
    >
      <button
        type="button"
        onClick={() => handleSwitch("0")}
        className={cn(
          "relative z-10 w-full sm:h-14 h-10 rounded-full sm:px-6 px-3 sm:py-2 py-1 font-semibold transition-colors cursor-pointer text-xs sm:text-base whitespace-nowrap",
          selected === "0"
            ? "text-white"
            : "text-slate-600 hover:text-slate-950"
        )}
      >
        {selected === "0" && (
          <motion.span
            layoutId={switchLayoutId}
            className="absolute inset-0 rounded-full bg-[#121418]"
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
          />
        )}
        <span className="relative">{button1}</span>
      </button>

      <button
        type="button"
        onClick={() => handleSwitch("1")}
        className={cn(
          "relative z-10 w-full sm:h-14 h-10 flex-shrink-0 rounded-full sm:px-6 px-3 sm:py-2 py-1 font-semibold transition-colors cursor-pointer text-xs sm:text-base whitespace-nowrap",
          selected === "1"
            ? "text-white"
            : "text-slate-600 hover:text-slate-950"
        )}
      >
        {selected === "1" && (
          <motion.span
            layoutId={switchLayoutId}
            className="absolute inset-0 rounded-full bg-[#121418]"
            transition={{ type: "spring", stiffness: 500, damping: 32 }}
          />
        )}
        <span className="relative flex justify-center items-center gap-1 sm:gap-2">
          {button2}
        </span>
      </button>
    </div>
  );
};

export const PRICING_PLANS_CONFIG = {
  monthly: {
    price: 149,
    originalPrice: 499,
    discountPercent: 70,
    discountLabel: "70% OFF",
  },
  threeMonths: {
    price: 400,
    originalPrice: 1497,
    discountPercent: 73,
    discountLabel: "73% OFF",
  },
} as const;

export default function SkillsCatalystPricingSection() {
  const router = useRouter();
  const shouldReduceMotion = useReducedMotion() ?? false;
  const [isThreeMonths, setIsThreeMonths] = useState(false);
  const [planPrices, setPlanPrices] = useState<{ monthly: number; threeMonths: number }>({
    monthly: PRICING_PLANS_CONFIG.monthly.price,
    threeMonths: PRICING_PLANS_CONFIG.threeMonths.price,
  });
  const pricingRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    import("@/lib/api/subscription")
      .then(({ fetchSubscriptionPlans }) => fetchSubscriptionPlans())
      .then((plans) => {
        if (!active || !Array.isArray(plans)) return;
        const m = plans.find((p) => p.code === "premium_monthly" && p.is_active);
        const q = plans.find((p) => p.code === "premium_3_month" && p.is_active);
        setPlanPrices({
          monthly: m ? Math.round(m.price_in_paise / 100) : PRICING_PLANS_CONFIG.monthly.price,
          threeMonths: q ? Math.round(q.price_in_paise / 100) : PRICING_PLANS_CONFIG.threeMonths.price,
        });
      })
      .catch(() => {
        // Keep canonical offline fallback prices
      });
    return () => {
      active = false;
    };
  }, []);

  // Enable smooth scroll behavior cleanly on the pricing route while honoring reduced motion
  useEffect(() => {
    if (shouldReduceMotion || typeof document === "undefined") return;
    const html = document.documentElement;
    const prevBehavior = html.style.scrollBehavior;
    html.style.scrollBehavior = "smooth";
    return () => {
      html.style.scrollBehavior = prevBehavior;
    };
  }, [shouldReduceMotion]);

  const { scrollYProgress } = useScroll({
    target: pricingRef,
    offset: ["start end", "end start"],
  });
  const smoothScroll = useSpring(scrollYProgress, {
    stiffness: 110,
    damping: 26,
    mass: 0.25,
  });
  const panelDriftY = useTransform(smoothScroll, [0, 1], [10, -10]);

  const toggleDuration = (value: string) =>
    setIsThreeMonths(Number.parseInt(value, 10) === 1);

  const currentPrice = isThreeMonths ? planPrices.threeMonths : planPrices.monthly;
  const currentConfig = isThreeMonths
    ? PRICING_PLANS_CONFIG.threeMonths
    : PRICING_PLANS_CONFIG.monthly;
  const currentOriginalPrice = currentConfig.originalPrice;
  const currentDiscountPercent =
    currentPrice < currentOriginalPrice
      ? Math.floor(((currentOriginalPrice - currentPrice) / currentOriginalPrice) * 100)
      : 0;
  const currentDiscountLabel =
    currentPrice === currentConfig.price
      ? currentConfig.discountLabel
      : currentDiscountPercent > 0
      ? `${currentDiscountPercent}% OFF`
      : null;

  // SkillsCatalyst Placement Prep Features (Exact 9 Context Items)
  const features = [
    "660+ Company-Specific Technical Rounds & Questions",
    "Structured Career Tracks (Full Stack, AI/ML, Cloud & DevOps)",
    "DSA Sheets",
    "Aptitude, Reasoning and Verbal Ability",
    "AI Career Mentor with Personalized Coaching",
    "ATS Resume Reviewer & Keyword Optimization",
    "Skill Bits: 30 Seconds Reels",
    "Daily Tech Hackathon & Off-Campus Hiring Alerts",
    "Scholarship Alerts",
  ];

  const handlePurchase = () => {
    router.push("/login");
  };

  return (
    <section
      data-testid="pricing-section"
      className="px-4 pt-6 sm:pt-10 pb-24 w-full mx-auto relative bg-transparent"
      ref={pricingRef}
    >
      {/* Product Features & Pricing Switcher Grid */}
      <div className="px-2 sm:px-4 relative z-10">
        <div className="max-w-6xl mx-auto">
          <div className="grid sm:grid-cols-2 lg:gap-16 md:gap-12 gap-10 items-start sm:items-center">
            {/* Left: What's inside */}
            <div className="order-2 sm:order-1">
              <SmoothReveal y={20} duration={0.6}>
                <h3 className="text-3xl sm:text-4xl font-bold tracking-tight text-slate-900 mb-7">
                  What&apos;s inside
                </h3>
              </SmoothReveal>

              <div className="space-y-4">
                {features.map((feature, index) => (
                  <SmoothReveal
                    key={feature}
                    delay={0.04 * index}
                    y={16}
                    duration={0.55}
                    className="flex items-center"
                  >
                    <div className="w-6 h-6 bg-[#D5FF38] border border-[#121418]/15 rounded-full flex items-center justify-center mr-3.5 shrink-0">
                      <CheckCheck className="h-3.5 w-3.5 text-[#121418] stroke-[2.5]" />
                    </div>
                    <span className="text-slate-700 font-medium text-sm sm:text-base leading-snug">
                      {feature}
                    </span>
                  </SmoothReveal>
                ))}
              </div>
            </div>

            {/* Right: Switcher & Pricing Purchase */}
            <motion.div
              style={{ y: shouldReduceMotion ? 0 : panelDriftY }}
              className="space-y-8 order-1 sm:order-2 will-change-transform"
            >
              <SmoothReveal delay={0.06} y={20} duration={0.6}>
                <h4 className="font-bold text-slate-900 mb-3 text-sm sm:text-base tracking-tight">
                  Plan Duration
                </h4>
                <PricingSwitch
                  button1="1 Month"
                  button2="3 Months (Best Value)"
                  onSwitch={toggleDuration}
                  className="grid grid-cols-2 w-full"
                />
              </SmoothReveal>

              <SmoothReveal
                delay={0.14}
                y={20}
                duration={0.6}
                className="flex flex-col xs:flex-row sm:grid sm:grid-cols-2 items-start sm:items-center gap-5 sm:gap-4 px-1"
              >
                <div className="flex flex-col">
                  {currentDiscountLabel && (
                    <div className="mb-1.5">
                      <span className="inline-block px-3.5 py-1 rounded-full bg-[#D5FF38] border-2 border-[#121418] text-[#121418] text-xs sm:text-sm font-black uppercase tracking-wide shadow-xs">
                        {currentDiscountLabel}
                      </span>
                    </div>
                  )}
                  <div className="flex items-baseline gap-2.5 flex-wrap">
                    <span className="text-2xl sm:text-3xl font-black text-rose-600 line-through decoration-rose-600 decoration-[3px] tabular-nums">
                      ₹{currentOriginalPrice.toLocaleString("en-IN")}
                    </span>
                    <span
                      data-testid="pricing-current-price"
                      className="text-4xl sm:text-5xl font-black tracking-tight text-slate-900 flex items-baseline"
                    >
                      <span>₹</span>
                      <NumberFlow
                        value={currentPrice}
                        className="text-4xl sm:text-5xl font-black tabular-nums"
                      />
                    </span>
                    <span className="text-sm font-semibold text-slate-600">
                      {isThreeMonths ? "/ 3 months" : "/ month"}
                    </span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={handlePurchase}
                  data-testid="pricing-purchase-btn"
                  className="bg-[#D5FF38] hover:bg-[#c5f026] text-[#121418] text-lg sm:text-xl font-extrabold h-13 sm:h-16 w-full rounded-full border-2 border-[#121418] cursor-pointer flex items-center justify-center transition-colors active:scale-95"
                >
                  Purchase
                </button>
              </SmoothReveal>

              <p className="text-xs font-medium text-slate-500 px-1">
                All purchases are final — no refund after buying. Instant PRO activation upon payment.
              </p>
            </motion.div>
          </div>
        </div>
      </div>
    </section>
  );
}
