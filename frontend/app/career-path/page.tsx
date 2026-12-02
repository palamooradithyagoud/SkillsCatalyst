import React from "react";
import type { Metadata } from "next";
import LandingNavbar from "@/components/landing/LandingNavbar";
import CareerPathPageView from "@/components/career-path/CareerPathPageView";
import SkillsCatalystFooterSection from "@/components/landing/SkillsCatalystFooterSection";
import "@/app/skills-landing.css";

export const metadata: Metadata = {
  title: "Career Tracks & Role Roadmaps | SkillsCatalyst",
  description:
    "Build real engineering readiness in sequence across Full Stack, UI/UX Design, AI & ML, Backend Systems, Cloud & DevOps, and Data Engineering on SkillsCatalyst.",
};

export default function CareerPathPage() {
  return (
    <div className="min-h-screen bg-[#121418] text-white flex flex-col justify-between selection:bg-[#D5FF38] selection:text-[#121418]">
      <LandingNavbar flatCharcoal={true} />

      <main className="w-full flex-1">
        <CareerPathPageView />
      </main>

      <SkillsCatalystFooterSection />
    </div>
  );
}
