"use client";

import React, { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";
import LandingKineticMobileNav from "./LandingKineticMobileNav";
import FeaturesMegaMenu from "./FeaturesMegaMenu";
import {
  type LandingNavItem,
  resolveLandingDropdownHref,
} from "./landingNavData";
import { SnistScrolledNavbar } from "./SculptedNavChrome";

export interface LandingNavbarProps {
  solid?: boolean;
  flatCharcoal?: boolean;
}

export default function LandingNavbar({
  flatCharcoal = false,
}: LandingNavbarProps) {
  const router = useRouter();
  const hoverCloseTimerRef = useRef<number | null>(null);

  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsMobileMenuOpen(false);
        setActiveDropdown(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      if (hoverCloseTimerRef.current !== null) {
        window.clearTimeout(hoverCloseTimerRef.current);
      }
    };
  }, []);

  const openDropdownImmediately = (id: string) => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
      hoverCloseTimerRef.current = null;
    }
    setActiveDropdown(id);
  };

  const scheduleDropdownClose = () => {
    if (hoverCloseTimerRef.current !== null) {
      window.clearTimeout(hoverCloseTimerRef.current);
    }
    hoverCloseTimerRef.current = window.setTimeout(() => {
      setActiveDropdown(null);
      hoverCloseTimerRef.current = null;
    }, 130);
  };

  const handleNavigateToLogin = () => {
    router.push("/login");
  };

  const handleNavigateToSignUp = () => {
    router.push("/login?mode=signup");
  };

  const handleNavPillClick = (item: LandingNavItem) => {
    if (item.id === "features") {
      setActiveDropdown((prev) => (prev === "features" ? null : "features"));
    } else if (item.id === "career-path") {
      router.push("/career-path");
      setActiveDropdown(null);
    } else if (item.id === "pricing") {
      router.push("/pricing");
      setActiveDropdown(null);
    } else {
      setActiveDropdown((prev) => (prev === item.id ? null : item.id));
    }
  };

  const handleDropdownItemClick = (itemId: string, subItemTitle: string) => {
    const href = resolveLandingDropdownHref(itemId, subItemTitle);
    if (href) {
      router.push(href);
      setActiveDropdown(null);
    } else {
      handleNavigateToLogin();
    }
  };

  const megaMenuNode = (
    <AnimatePresence>
      {activeDropdown === "features" && (
        <motion.div
          className="scFeaturesMegaAnchor"
          initial={{ opacity: 0, y: 8, scale: 0.985 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.985 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          onMouseEnter={() => openDropdownImmediately("features")}
          onMouseLeave={scheduleDropdownClose}
        >
          <FeaturesMegaMenu onItemClick={() => setActiveDropdown(null)} />
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <>
      <header className="scNavFixedHeader">
        <SnistScrolledNavbar
          isScrolled={true}
          flatCharcoal={flatCharcoal}
          activeDropdown={activeDropdown}
          mobileMenuOpen={isMobileMenuOpen}
          onToggleMobileMenu={() => setIsMobileMenuOpen((prev) => !prev)}
          onOpenDropdown={openDropdownImmediately}
          onScheduleClose={scheduleDropdownClose}
          onNavPillClick={handleNavPillClick}
          onDropdownItemClick={handleDropdownItemClick}
          onNavigateToLogin={handleNavigateToLogin}
          megaMenuSlot={megaMenuNode}
        />
      </header>

      <LandingKineticMobileNav
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onNavigateToLogin={handleNavigateToLogin}
        onNavigateToSignUp={handleNavigateToSignUp}
        onNavigateToPricing={() => router.push("/pricing")}
      />
    </>
  );
}
