"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  motion,
  AnimatePresence,
  useScroll,
  useTransform,
  useSpring,
  useReducedMotion,
} from "framer-motion";
import LandingPricingModal, { LandingPricingTier } from "./LandingPricingModal";
import LandingHeroStage from "./LandingHeroStage";
import VerticalArcFlowSection from "./VerticalArcFlowSection";
import LiveEventsShowcaseSection from "./LiveEventsShowcaseSection";
import TechStoriesShowcaseSection from "./TechStoriesShowcaseSection";
import MobileLandingOnboarding from "./MobileLandingOnboarding";
import FeaturesMegaMenu from "./FeaturesMegaMenu";
import {
  LANDING_NAV_ITEMS,
  type LandingNavItem,
  resolveLandingDropdownHref,
} from "./landingNavData";
import { SnistNotchNavbar, SnistScrolledNavbar } from "./SculptedNavChrome";

import SkillsCatalystFooterSection from "./SkillsCatalystFooterSection";
import LandingKineticMobileNav from "./LandingKineticMobileNav";

export default function SkillsCatalystDesktopHero() {
  const router = useRouter();
  const heroRef = useRef<HTMLElement>(null);
  const hoverCloseTimerRef = useRef<number | null>(null);
  const shouldReduceMotion = useReducedMotion();
  const [activeDropdown, setActiveDropdown] = useState<string | null>(null);
  const [isScrolled, setIsScrolled] = useState(false);
  const [isPastHero, setIsPastHero] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const { scrollYProgress: heroScrollProgress } = useScroll({
    target: heroRef,
    offset: ["start start", "end start"],
  });
  const smoothHeroProgress = useSpring(heroScrollProgress, {
    stiffness: 165,
    damping: 28,
    mass: 0.45,
    restDelta: 0.0005,
  });
  const heroAuraScale = useTransform(smoothHeroProgress, [0, 1], [1, 1.1]);
  const heroAuraOpacity = useTransform(smoothHeroProgress, [0, 0.92], [1, 0.28]);
  const heroContentY = useTransform(smoothHeroProgress, [0, 1], [0, -34]);
  const heroContentScale = useTransform(smoothHeroProgress, [0, 0.95], [1, 0.97]);
  const heroContentOpacity = useTransform(smoothHeroProgress, [0, 0.78], [1, 0.16]);

  useEffect(() => {
    let rafPending = false;
    const handleScroll = () => {
      if (rafPending) return;
      rafPending = true;
      window.requestAnimationFrame(() => {
        rafPending = false;
        const y = window.scrollY;
        if (y > 48) {
          setIsScrolled((prev) => {
            if (!prev) {
              setActiveDropdown(null);
              setIsMobileMenuOpen(false);
            }
            return prev ? prev : true;
          });
        } else if (y < 20) {
          setIsScrolled((prev) => {
            if (prev) {
              setActiveDropdown(null);
              setIsMobileMenuOpen(false);
            }
            return prev ? false : prev;
          });
        }

        const heroEl = heroRef.current;
        if (heroEl) {
          const pastHero = heroEl.getBoundingClientRect().bottom <= 100;
          setIsPastHero((prev) => {
            if (prev !== pastHero && pastHero) {
              setActiveDropdown(null);
            }
            return prev === pastHero ? prev : pastHero;
          });
        }
      });
    };

    handleScroll();
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleScroll);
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

  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [pricingInitialTier, setPricingInitialTier] = useState<LandingPricingTier>("all");
  const [isMobileOnboardingOpen, setIsMobileOnboardingOpen] = useState(false);
  const [onboardingTarget, setOnboardingTarget] = useState("/login");

  const handleNavigateToLogin = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 860) {
      setOnboardingTarget("/login");
      setIsMobileOnboardingOpen(true);
    } else {
      router.push("/login");
    }
  };

  const handleNavigateToSignUp = () => {
    if (typeof window !== "undefined" && window.innerWidth <= 860) {
      setOnboardingTarget("/login?mode=signup");
      setIsMobileOnboardingOpen(true);
    } else {
      router.push("/login?mode=signup");
    }
  };

  // Prefetch destinations after hero entrance completes so transitions remain snappy without stuttering initial frames
  useEffect(() => {
    const timer = window.setTimeout(() => {
      router.prefetch("/login");
      router.prefetch("/login?mode=signup");
      router.prefetch("/career-path");
      router.prefetch("/pricing");
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [router]);

  // Ensure onboarding overlay is reset if user returns via browser back-forward cache (bfcache)
  useEffect(() => {
    const handlePageShow = (e: PageTransitionEvent) => {
      if (e.persisted) {
        setIsMobileOnboardingOpen(false);
      }
    };
    window.addEventListener("pageshow", handlePageShow);
    return () => window.removeEventListener("pageshow", handlePageShow);
  }, []);

  const handleOnboardingComplete = () => {
    // DO NOT set isMobileOnboardingOpen(false) here!
    // Keeping the full-screen onboarding overlay active prevents the underlying landing
    // page from momentarily flashing while Next.js is transitioning to /login.
    router.push(onboardingTarget);
  };

  const handleOnboardingSkip = () => {
    // Keep overlay active during navigation transition to prevent landing page flash
    router.push(onboardingTarget);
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

  // Reference LANDING_NAV_ITEMS explicitly so shared menu config stays bound
  void LANDING_NAV_ITEMS;

  return (
    <div className="scDesktopView">
      {/* ── Dual-State SNISTXTRM Sculpted Header (Connected Notch Top + Scrolled Floating Bar; hides past Hero) ── */}
      <header
        aria-hidden={isPastHero}
        className={`scNavFixedHeader ${isPastHero ? "scNavFixedHeaderHidden" : ""}`}
      >
        <SnistNotchNavbar
          isScrolled={isScrolled || isPastHero}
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

        <SnistScrolledNavbar
          isScrolled={isScrolled && !isPastHero}
          primaryIds={false}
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

      {/* Mobile Top-to-Down Kinetic Navigation (GSAP Staggered Layer Cascade) */}
      <LandingKineticMobileNav
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onNavigateToLogin={handleNavigateToLogin}
        onNavigateToSignUp={handleNavigateToSignUp}
        onNavigateToPricing={() => router.push("/pricing")}
      />

      {/* ── Grand Acid-Lime & Black Framed Hero Section Connected to Top White Notch Navbar ── */}
      <div id="top" className="scHeroOuterFrame">
        <section ref={heroRef} className="scDesktopHeroCard">
          {/* Atmospheric Acid Lime Radial Aurora & Obsidian Black Backdrop */}
          <motion.div
            aria-hidden="true"
            className="scHeroAcidLimeAtmosphere pointer-events-none will-change-transform"
            style={
              shouldReduceMotion
                ? undefined
                : {
                    scale: heroAuraScale,
                    opacity: heroAuraOpacity,
                    z: 0,
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                  }
            }
          />

          {/* Interactive Phone Rise + Left/Right Floating Feature Cards */}
          <LandingHeroStage
            shouldReduceMotion={Boolean(shouldReduceMotion)}
            heroScrollProgress={smoothHeroProgress}
          />

          {/* Smooth Gradient Mist Overlapping Bottom Edge of Phone */}
          <div aria-hidden="true" className="scHeroBottomWash" />

          {/* Hero Bottom Foreground Typography & Actions */}
          <motion.div
            className="scDesktopHeroContent scHeroBottomLockup will-change-transform"
            style={
              shouldReduceMotion
                ? undefined
                : {
                    y: heroContentY,
                    scale: heroContentScale,
                    opacity: heroContentOpacity,
                    z: 0,
                    backfaceVisibility: "hidden",
                    WebkitBackfaceVisibility: "hidden",
                  }
            }
          >
            {/* Giant Bold Editorial Poster Headline */}
            <h1 className="scHeadline scHeroStageHeadline animate-fade-rise">
              <span className="block text-white sm:whitespace-nowrap">
                YOUR AMBITION.
              </span>
              <span className="block bg-gradient-to-r from-[#ebff7a] via-[#d5ff38] to-[#b5f214] bg-clip-text text-transparent sm:whitespace-nowrap">
                OUR CATALYST.
              </span>
            </h1>

            {/* Concise Hero Subtitle */}
            <p className="scHeroSubtitle animate-fade-rise-delay text-xs sm:text-base md:text-[17px] max-w-xl mx-auto font-normal leading-relaxed mb-3 sm:mb-5 px-4 text-[#C6D0BE]">
              Build skills. Seize opportunities. Shape your career.
            </p>

            {/* Primary & Secondary Action Pills */}
            <div className="scCTARow animate-fade-rise-delay-2 flex flex-wrap items-center justify-center gap-3 sm:gap-4">
              <button
                id="desktop-hero-start-learning"
                type="button"
                onClick={handleNavigateToSignUp}
                className="scPrimaryCTA cursor-pointer hover:scale-[1.03] transition-transform"
              >
                <span>Start learning for free</span>
              </button>
              <Link
                id="desktop-hero-explore-pro"
                href="/pricing"
                className="scSecondaryCTA cursor-pointer hover:scale-[1.03] transition-transform"
              >
                <span>Explore pro benefits</span>
              </Link>
            </div>
          </motion.div>
        </section>
      </div>

      {/* ── Rotated 90° Anticlockwise Vertical Arc Flow Carousel (Below Hero) ── */}
      <VerticalArcFlowSection />

      {/* ── Scroll-Choreographed Event Showcase (Framed Dark Charcoal -> Fullscreen Acid Lime -> Left-to-Right Event Row -> Close) ── */}
      <LiveEventsShowcaseSection />

      {/* ── Company Tech News FramerStory Strip & Interactive Reader ── */}
      <TechStoriesShowcaseSection />

      {/* ── Community CTA & Multi-Column Directory ── */}
      <SkillsCatalystFooterSection />

      {/* ── SkillsCatalyst Landing Pricing Modal ── */}
      <LandingPricingModal
        isOpen={isPricingModalOpen}
        onClose={() => setIsPricingModalOpen(false)}
        initialTier={pricingInitialTier}
      />

      {/* ── Mobile Landing Onboarding Flow (Product Features Carousel) ── */}
      <MobileLandingOnboarding
        isOpen={isMobileOnboardingOpen}
        onClose={() => setIsMobileOnboardingOpen(false)}
        onComplete={handleOnboardingComplete}
        onSkip={handleOnboardingSkip}
      />
    </div>
  );
}
