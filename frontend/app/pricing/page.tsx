import React from "react";
import type { Metadata } from "next";
import LandingNavbar from "@/components/landing/LandingNavbar";
import SkillsCatalystPricingSection from "@/components/pricing/SkillsCatalystPricingSection";
import SkillsCatalystFooterSection from "@/components/landing/SkillsCatalystFooterSection";
import "@/app/skills-landing.css";

export const metadata: Metadata = {
  title: "Pricing & Plans — Transparent Student Pricing | SkillsCatalyst",
  description:
    "Explore SkillsCatalyst passes starting at ₹149/month. 660+ company interview sets, AI career mentor coaching, and ATS resume reviews with instant activation and final no-refund billing.",
  openGraph: {
    title: "SkillsCatalyst Pricing — Start Free or Upgrade from ₹149",
    description:
      "All-in-one placement preparation platform. Curated roadmaps, company interview questions, and AI mentor with transparent one-time pricing and no refund after buying.",
  },
};

export default function PricingPage() {
  return (
    <div className="min-h-screen scroll-smooth relative overflow-x-clip bg-white text-slate-900 selection:bg-[#D5FF38] selection:text-[#121418] flex flex-col justify-between">
      {/* ── Exact Landing Page Navbar (Solid White floating bar right from the top) ── */}
      <LandingNavbar solid={true} />

      {/* ── Main Pro Benefits & Interactive Pricing Section (Generous top offset below floating navbar) ── */}
      <main className="w-full pt-36 sm:pt-44 lg:pt-48 pb-16 flex-1 relative z-10">
        <SkillsCatalystPricingSection />
      </main>

      {/* ── Exact Landing Page Footer ── */}
      <SkillsCatalystFooterSection />
    </div>
  );
}
