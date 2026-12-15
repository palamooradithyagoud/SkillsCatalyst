"use client";

import React, { useRef } from "react";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import DreamcoreButterfly from "./DreamcoreButterfly";
import { PRICING_PLANS_CONFIG } from "@/components/pricing/SkillsCatalystPricingSection";

/**
 * Tall horizontal SkillsCatalyst Pro discount card below Featured Courses with a
 * smooth matte dark charcoal to Acid Lime horizontal gradient, the animated
 * Dreamcore butterfly on the dark side (cursor-reactive strictly inside the card),
 * and the 70% OFF offer on the right.
 */
export default function AiCatalystBanner() {
  const { price, originalPrice, discountLabel } = PRICING_PLANS_CONFIG.monthly;
  const cardRef = useRef<HTMLAnchorElement>(null);

  return (
    <section className="w-full pt-1" aria-label="SkillsCatalyst Pro Discount">
      <Link
        ref={cardRef}
        href="/pro"
        aria-label={`SkillsCatalyst Pro ${discountLabel} — ₹${price} per month`}
        className="group relative flex h-[180px] sm:h-[220px] lg:h-[240px] w-full items-center justify-between gap-4 sm:gap-8 overflow-hidden rounded-[20px] sm:rounded-[24px] px-5 sm:px-9 md:px-12 lg:px-14 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#D5FF38] select-none"
        style={{
          background:
            "linear-gradient(90deg, #1B1C20 0%, #202226 30%, #2C3124 54%, #475623 76%, #6B8426 92%, #7D9B29 100%)",
        }}
      >
        {/* Dreamcore butterfly anchored on the dark charcoal left side */}
        <div className="relative z-10 flex items-center pl-2 sm:pl-4 md:pl-6 lg:pl-8 shrink-0 pointer-events-none">
          <DreamcoreButterfly containerRef={cardRef} />
        </div>

        {/* 70% OFF Offer Block aligned cleanly on the right */}
        <div className="relative z-20 flex flex-col items-end text-right min-w-0 pr-0 sm:pr-1 pointer-events-none">
          <span className="text-[11px] sm:text-sm md:text-base lg:text-[17px] font-semibold tracking-wide text-white/85">
            SkillsCatalyst Pro
          </span>

          <h3 className="mt-1.5 sm:mt-2 lg:mt-2.5 text-[32px] sm:text-[50px] md:text-[62px] lg:text-[74px] font-black tracking-tight text-white leading-[0.94] tabular-nums">
            {discountLabel}
          </h3>

          <div className="mt-2 sm:mt-3.5 lg:mt-4 flex flex-wrap items-center justify-end gap-x-2.5 sm:gap-x-3.5 gap-y-1 text-[12px] sm:text-[15px] md:text-[17px] lg:text-[19px] text-white/90">
            <span className="font-bold text-white tabular-nums">
              ₹{price}/mo
            </span>
            <span className="text-white/55 line-through tabular-nums">
              ₹{originalPrice}
            </span>
            <span className="inline-flex items-center gap-1.5 font-bold text-[#D5FF38] sm:ml-1.5">
              <span>Upgrade</span>
              <ArrowRight
                className="w-3.5 h-3.5 sm:w-4 sm:h-4 lg:w-5 lg:h-5 transition-transform duration-200 group-hover:translate-x-1"
                aria-hidden="true"
              />
            </span>
          </div>
        </div>
      </Link>
    </section>
  );
}
