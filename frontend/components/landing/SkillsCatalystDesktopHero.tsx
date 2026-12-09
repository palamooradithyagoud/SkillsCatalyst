"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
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

// Bespoke minimal chevron icon (Zero stock lucide-react dependency)
function NavChevronIcon({ isOpen, className = "" }: { isOpen?: boolean; className?: string }) {
  return (
    <svg
      width="12"
      height="12"
      viewBox="0 0 14 14"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.4"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polyline points="3.5 5 7 8.5 10.5 5" />
    </svg>
  );
}


import SkillsCatalystFooterSection from "./SkillsCatalystFooterSection";
import LandingKineticMobileNav from "./LandingKineticMobileNav";

export default function SkillsCatalystDesktopHero() {
  const router = useRouter();
  const heroRef = React.useRef<HTMLElement>(null);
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
        if (y > 55) {
          setIsScrolled((prev) => (prev ? prev : true));
        } else if (y < 20) {
          setIsScrolled((prev) => (prev ? false : prev));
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
    };
  }, []);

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

  return (
    <div className="scDesktopView">
      {/* ── Precision Top Navigation Bar (Shown within Hero; hides cleanly after leaving Hero) ── */}
      <header
        aria-hidden={isPastHero}
        className={`scNavFixedHeader ${isPastHero ? "scNavFixedHeaderHidden" : ""}`}
      >
        <nav
          className={`scDesktopNav ${isScrolled ? "scDesktopNavScrolled" : ""}`}
          aria-label="Main Website Navigation"
        >
          {/* Left: Brand with official white logo */}
          <div className="flex items-center gap-2.5 shrink-0">
            <Link
              href="/"
              className="flex items-center gap-2.5 text-white hover:opacity-90 transition-opacity cursor-pointer select-none group"
              aria-label="SkillsCatalyst Home"
            >
              <Image
                src="/logo_white_v2.png"
                alt="SkillsCatalyst Logo"
                width={28}
                height={28}
                priority
                className="w-7 h-7 sm:w-8 sm:h-8 object-contain group-hover:scale-105 transition-transform shrink-0"
              />
              <span className={`text-white font-black tracking-[-0.025em] transition-all duration-300 ${isScrolled ? "text-[16.5px] sm:text-[18px]" : "text-[18px] sm:text-[20px]"}`}>
                SkillsCatalyst
              </span>
            </Link>
          </div>

          {/* Center: Clean Text Navigation Links (Matching Image 1) */}
          <div
            className="hidden md:flex items-center gap-6 lg:gap-8 relative"
            aria-label="Main Navigation"
          >
            {LANDING_NAV_ITEMS.map((item) => {
              const isOpen = activeDropdown === item.id;
              return (
                <div
                  key={item.id}
                  className="relative"
                  onMouseEnter={() => setActiveDropdown(item.id)}
                  onMouseLeave={() => setActiveDropdown(null)}
                >
                  <button
                    type="button"
                    onClick={() => handleNavPillClick(item)}
                    className={`text-[14px] font-medium tracking-[-0.01em] transition-colors cursor-pointer py-2 ${
                      isOpen ? "text-white font-semibold" : "text-white/80 hover:text-white"
                    }`}
                    aria-expanded={isOpen}
                  >
                    {item.label}
                  </button>

                  <AnimatePresence>
                    {isOpen && (
                      item.id === "features" ? (
                        <motion.div
                          initial={{ opacity: 0, y: 8, scale: 0.98 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.98 }}
                          transition={{ duration: 0.16, ease: "easeOut" }}
                          className="relative"
                        >
                          <FeaturesMegaMenu onItemClick={() => setActiveDropdown(null)} />
                        </motion.div>
                      ) : (
                        <motion.div
                          className="scNavDropdown"
                          initial={{ opacity: 0, y: 8, scale: 0.96 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: 6, scale: 0.96 }}
                          transition={{ duration: 0.16, ease: "easeOut" }}
                        >
                          {item.items.map((subItem) => (
                            <button
                              key={subItem.title}
                              type="button"
                              onClick={() => handleDropdownItemClick(item.id, subItem.title)}
                              className="scDropdownItem cursor-pointer"
                            >
                              <span className="scDropdownItemTitle">{subItem.title}</span>
                              <span className="scDropdownItemDesc">{subItem.description}</span>
                            </button>
                          ))}
                        </motion.div>
                      )
                    )}
                  </AnimatePresence>
                </div>
              );
            })}
          </div>

          {/* Right: Log In (Dark Charcoal -> Acid Lime) & Sign Up (Acid Lime -> Dark Charcoal) */}
          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            <button
              id="desktop-nav-login"
              type="button"
              onClick={handleNavigateToLogin}
              className="uiverse-kingfress-btn hidden sm:inline-flex items-center justify-center font-bold text-[13.5px] sm:text-[14px] px-4 sm:px-5 py-2.5 rounded-full cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span className="bubble-content">Log In</span>
            </button>

            <button
              id="desktop-nav-signup"
              type="button"
              onClick={handleNavigateToSignUp}
              className="uiverse-kingfress-inverse-btn hidden md:inline-flex items-center justify-center font-bold text-[13.5px] sm:text-[14px] px-4 sm:px-5 py-2.5 rounded-full cursor-pointer transition-all active:scale-[0.98] whitespace-nowrap"
            >
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span aria-hidden="true" className="bubble-span" />
              <span className="bubble-content">
                <span>Sign Up</span>
                <svg
                  width="13"
                  height="13"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="shrink-0 -mr-0.5"
                  aria-hidden="true"
                >
                  <line x1="7" y1="17" x2="17" y2="7" />
                  <polyline points="7 7 17 7 17 17" />
                </svg>
              </span>
            </button>

            {/* Mobile 3-Lines Hamburger Button */}
            <button
              id="mobile-nav-hamburger"
              type="button"
              onClick={() => setIsMobileMenuOpen(true)}
              className="md:hidden p-2 text-white hover:text-white/80 transition-colors cursor-pointer flex items-center justify-center -mr-1"
              aria-label="Open mobile navigation menu"
            >
              <div className="w-5 h-4 flex flex-col justify-between items-end">
                <span className={`h-0.5 bg-white rounded-full transition-all duration-300 ${isMobileMenuOpen ? "w-5 rotate-45 translate-y-1.5" : "w-5"}`} />
                <span className={`h-0.5 bg-white rounded-full transition-all duration-300 ${isMobileMenuOpen ? "opacity-0" : "w-4"}`} />
                <span className={`h-0.5 bg-white rounded-full transition-all duration-300 ${isMobileMenuOpen ? "w-5 -rotate-45 -translate-y-2" : "w-5"}`} />
              </div>
            </button>
          </div>
        </nav>
      </header>

      {/* Mobile Top-to-Down Kinetic Navigation (GSAP Staggered Layer Cascade) */}
      <LandingKineticMobileNav
        isOpen={isMobileMenuOpen}
        onClose={() => setIsMobileMenuOpen(false)}
        onNavigateToLogin={handleNavigateToLogin}
        onNavigateToSignUp={handleNavigateToSignUp}
        onNavigateToPricing={() => router.push("/pricing")}
      />

      {/* ── Grand Acid-Lime & Black Hero Section with Rising Phone & Pop-In Feature Cards ── */}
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
                INDIA&apos;S NEXT-GEN AI
              </span>
              <span className="block bg-gradient-to-r from-[#ebff7a] via-[#d5ff38] to-[#b5f214] bg-clip-text text-transparent sm:whitespace-nowrap">
                CAREER PLATFORM
              </span>
            </h1>

            {/* Concise Hero Subtitle */}
            <p className="scHeroSubtitle animate-fade-rise-delay text-xs sm:text-base md:text-[17px] max-w-xl mx-auto font-normal leading-relaxed mb-3 sm:mb-5 px-4 text-[#C6D0BE]">
              One platform. Every opportunity. Your entire career journey.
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
