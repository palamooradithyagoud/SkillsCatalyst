"use client";

import React from "react";
import SkillsCatalystDesktopHero from "./SkillsCatalystDesktopHero";
import DesktopInertialScroll from "./DesktopInertialScroll";
import "@/app/skills-landing.css";

export default function SkillsCatalystLanding() {
  return (
    <main className="scLandingRoot">
      {/* Desktop-only damped inertial wheel scroll controller */}
      <DesktopInertialScroll />
      {/* Unified responsive landing presentation (Single DOM tree & single H1) */}
      <SkillsCatalystDesktopHero />
    </main>
  );
}
