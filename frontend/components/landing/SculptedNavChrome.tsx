"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowUpRight, ChevronDown, Menu, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import {
  LANDING_NAV_ITEMS,
  type LandingNavItem,
} from "./landingNavData";

interface SharedNavContentProps {
  variant: "notch" | "scrolled";
  flatCharcoal?: boolean;
  primaryIds?: boolean;
  activeDropdown: string | null;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
  onOpenDropdown: (id: string) => void;
  onScheduleClose: () => void;
  onNavPillClick: (item: LandingNavItem) => void;
  onDropdownItemClick: (itemId: string, subItemTitle: string) => void;
  onNavigateToLogin: () => void;
  megaMenuSlot?: React.ReactNode;
}

const LEFT_NAV_IDS = new Set(["features", "explore", "career-path"]);
const RIGHT_NAV_IDS = new Set(["resources", "pricing"]);

/**
 * Shared 3-zone desktop pill chips, center brand cradle spacer, auth control,
 * and mobile menu trigger matching the SNISTXTRM NotchNavbar & ScrolledNavbar.
 */
function SculptedBarRow({
  variant,
  flatCharcoal = false,
  primaryIds = true,
  activeDropdown,
  mobileMenuOpen,
  onToggleMobileMenu,
  onOpenDropdown,
  onScheduleClose,
  onNavPillClick,
  onDropdownItemClick,
  onNavigateToLogin,
}: Omit<SharedNavContentProps, "megaMenuSlot">) {
  const isNotch = variant === "notch";
  const isFlatDark = flatCharcoal && !isNotch;
  const loginId = primaryIds ? "desktop-nav-login" : "scrolled-nav-login";
  const hamburgerId = primaryIds ? "mobile-nav-hamburger" : "scrolled-mobile-nav-hamburger";

  const leftItems = LANDING_NAV_ITEMS.filter((item) => LEFT_NAV_IDS.has(item.id));
  const rightItems = LANDING_NAV_ITEMS.filter((item) => RIGHT_NAV_IDS.has(item.id));

  const renderNavLink = (item: LandingNavItem) => {
    const isOpen = activeDropdown === item.id;

    return (
      <div
        key={item.id}
        className="relative flex items-center"
        onMouseEnter={() => onOpenDropdown(item.id)}
        onMouseLeave={onScheduleClose}
      >
        <button
          type="button"
          onClick={() => onNavPillClick(item)}
          aria-expanded={isOpen}
          className={
            isFlatDark
              ? `inline-flex shrink-0 items-center gap-1 rounded-full border px-3 py-1.5 text-[12.5px] font-medium whitespace-nowrap shadow-none transition-colors duration-150 cursor-pointer xl:px-3.5 xl:text-[13.5px] ${
                  isOpen
                    ? "bg-[#D4FF3F] border-[#D4FF3F] text-[#0A0A0A] font-semibold"
                    : "bg-[#1A1D24] border-[#2A2F3A] text-zinc-200 hover:text-white hover:border-zinc-500"
                }`
              : `inline-flex shrink-0 items-center gap-1.5 rounded-full bg-white px-3.5 text-[13.5px] font-medium whitespace-nowrap text-[#0A0A0A] ring-1 ring-black/[0.06] transition-[transform,box-shadow] duration-200 cursor-pointer xl:text-[14px] ${
                  isNotch ? "py-2 xl:px-4.5" : "py-1.5 xl:px-4"
                } ${
                  isOpen
                    ? "-translate-y-0.5 shadow-[0_10px_24px_rgba(15,8,26,0.17),0_2px_6px_rgba(15,8,26,0.09)] font-semibold"
                    : "shadow-[0_6px_18px_rgba(15,8,26,0.11),0_1px_4px_rgba(15,8,26,0.07)] hover:-translate-y-0.5 hover:shadow-[0_10px_24px_rgba(15,8,26,0.17),0_2px_6px_rgba(15,8,26,0.09)]"
                }`
          }
        >
          <span>{item.label}</span>
          <ChevronDown
            className={`size-3.5 transition-transform duration-200 ${
              isFlatDark
                ? isOpen
                  ? "text-[#0A0A0A] rotate-180"
                  : "text-zinc-400"
                : isOpen
                ? "text-[#0A0A0A] rotate-180"
                : "text-[#0A0A0A]"
            }`}
            aria-hidden="true"
          />
        </button>

        {item.id !== "features" && (
          <AnimatePresence>
            {isOpen && (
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
                    onClick={() => onDropdownItemClick(item.id, subItem.title)}
                    className="scDropdownItem cursor-pointer"
                  >
                    <span className="scDropdownItemTitle">{subItem.title}</span>
                    <span className="scDropdownItemDesc">{subItem.description}</span>
                  </button>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </div>
    );
  };

  return (
    <>
      {/* Desktop 3-Zone Bar: Left Pill Chips | Center Brand Cradle | Right Pill Chips + Auth */}
      <nav
        aria-label={isNotch ? "Primary navigation" : "Scrolled navigation"}
        className="hidden w-full grid-cols-[1fr_auto_1fr] items-center gap-2 lg:grid xl:gap-4"
      >
        <div className="flex items-center justify-start gap-2 xl:gap-3.5">
          {leftItems.map(renderNavLink)}
        </div>

        {/* Center Spacer Matching the Stacked Dipped Cradle Width */}
        <div
          className={
            isNotch
              ? "w-[184px] shrink-0 xl:w-[216px]"
              : "w-[176px] shrink-0 xl:w-[208px]"
          }
          aria-hidden="true"
        />

        <div className="flex items-center justify-end gap-2.5 xl:gap-4">
          {rightItems.map(renderNavLink)}

          <div data-testid="header-cta-right" className="ml-1">
            <button
              id={loginId}
              type="button"
              onClick={onNavigateToLogin}
              className="group relative inline-flex items-center gap-2 overflow-hidden rounded-full bg-[#0A0A0A] ring-1 ring-[#0A0A0A] py-1.5 pr-1.5 pl-4 text-[13.5px] font-semibold text-white shadow-none transition-colors duration-300 hover:text-[#0A0A0A] focus-visible:outline-2 focus-visible:outline-[#0A0A0A] cursor-pointer whitespace-nowrap xl:gap-2.5 xl:pl-4.5 xl:text-[14px]"
            >
              <span
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 right-1.5 size-7 -translate-y-1/2 rounded-full bg-[#D4FF3F] transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[13]"
              />
              <span className="relative z-10 whitespace-nowrap transition-colors duration-300">
                Log In
              </span>
              <span
                aria-hidden="true"
                className="relative z-10 flex size-7 items-center justify-center rounded-full text-[#0A0A0A] transition-colors duration-300"
              >
                <ArrowUpRight className="size-4 transition-transform duration-300 group-hover:translate-x-0.5 group-hover:rotate-45" />
              </span>
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile & Tablet Row (Menu trigger left, keeping centered logo cradle clean on narrow viewports) */}
      <div className="flex w-full items-center justify-start lg:hidden">
        <button
          id={hamburgerId}
          type="button"
          className={
            isFlatDark
              ? "inline-flex size-9 items-center justify-center rounded-full bg-[#1A1D24] text-white hover:bg-[#242832] cursor-pointer"
              : "inline-flex size-9 items-center justify-center rounded-full bg-[#0A0A0A]/[0.08] text-[#0A0A0A] hover:bg-[#0A0A0A]/[0.14] cursor-pointer"
          }
          onClick={onToggleMobileMenu}
          aria-expanded={mobileMenuOpen}
          aria-label={mobileMenuOpen ? "Close navigation menu" : "Open navigation menu"}
        >
          {mobileMenuOpen ? <X className="size-5" /> : <Menu className="size-5" />}
        </button>
      </div>
    </>
  );
}

/**
 * Top Notch Navbar flush-welded into the viewport's white outer top frame
 * via left & right 24x28 concave SVG shoulder fillets and a downward 316x24 dip.
 */
export function SnistNotchNavbar({
  isScrolled,
  activeDropdown,
  mobileMenuOpen,
  onToggleMobileMenu,
  onOpenDropdown,
  onScheduleClose,
  onNavPillClick,
  onDropdownItemClick,
  onNavigateToLogin,
  megaMenuSlot,
}: Omit<SharedNavContentProps, "variant" | "flatCharcoal"> & {
  isScrolled: boolean;
}) {
  return (
    <div
      aria-hidden={isScrolled}
      className={`fixed top-0 right-0 left-0 z-40 flex flex-col items-center transition-[transform,opacity,visibility] duration-650 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isScrolled
          ? "pointer-events-none invisible -translate-y-6 opacity-0"
          : "pointer-events-auto visible translate-y-0 opacity-100"
      }`}
    >
      {/* Top Warm Alabaster Bezel Seamlessly Connecting Viewport Top Frame With Navbar (Zero Glow) */}
      <div className="relative z-20 h-[10px] w-full bg-[#F5F5EB] sm:h-[12px]" aria-hidden="true" />

      <div className="w-[min(1180px,calc(100vw-3rem))]">
        {/* Unified Sculpted #F5F5EB Navbar Connected Directly to Top Frame (Zero Glow) */}
        <div className="relative -mt-px shadow-none">
          {/* Left Concave Top Shoulder Fillet */}
          <svg
            width="24"
            height="28"
            viewBox="0 0 24 28"
            aria-hidden="true"
            style={{ right: "calc(100% - 2px)" }}
            className="pointer-events-none absolute top-0 block"
          >
            <path d="M 0,0 L 24,0 L 24,28 L 22,28 C 22,12 13,0 0,0 Z" fill="#F5F5EB" />
          </svg>

          {/* Right Concave Top Shoulder Fillet */}
          <svg
            width="24"
            height="28"
            viewBox="0 0 24 28"
            aria-hidden="true"
            style={{ left: "calc(100% - 2px)" }}
            className="pointer-events-none absolute top-0 block"
          >
            <path d="M 0,0 L 24,0 C 11,0 2,12 2,28 L 0,28 Z" fill="#F5F5EB" />
          </svg>

          {/* Main Horizontal #F5F5EB Bar Flush With Top Frame */}
          <div className="relative flex h-[68px] items-center rounded-b-[22px] bg-[#F5F5EB] px-4 text-[#0A0A0A] sm:px-7">
            <SculptedBarRow
              variant="notch"
              activeDropdown={activeDropdown}
              mobileMenuOpen={mobileMenuOpen}
              onToggleMobileMenu={onToggleMobileMenu}
              onOpenDropdown={onOpenDropdown}
              onScheduleClose={onScheduleClose}
              onNavPillClick={onNavPillClick}
              onDropdownItemClick={onDropdownItemClick}
              onNavigateToLogin={onNavigateToLogin}
            />
          </div>

          {/* Sculpted Downward Center Dip SVG Curve */}
          <svg
            width="316"
            height="24"
            viewBox="0 0 316 24"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute top-[67px] left-1/2 block h-[18px] w-[206px] -translate-x-1/2 sm:h-[20px] sm:w-[258px] lg:h-[24px] lg:w-[316px]"
          >
            <path
              d="M 0,0 L 316,0 C 296,0 291,24 268,24 L 48,24 C 25,24 20,0 0,0 Z"
              fill="#F5F5EB"
            />
          </svg>

          {/* Centered Stacked Brand Lockup: #0A0A0A Logo Above + SkillsCatalyst Downside Inside Dip */}
          <Link
            href="/"
            data-testid="brand-logo-left"
            className="group absolute top-[12px] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center justify-center rounded-xl px-2 py-0.5 text-[#0A0A0A] transition-transform duration-200 hover:scale-[1.03] focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
          >
            <Image
              src="/logo_black_v2.png"
              alt="SkillsCatalyst Logo"
              width={44}
              height={44}
              priority
              className="size-8 object-contain sm:size-9 lg:size-[42px]"
            />
            <span className="mt-[3px] text-[12.5px] leading-none font-extrabold tracking-tight whitespace-nowrap text-[#0A0A0A] sm:text-[14px] lg:text-[16px]">
              SkillsCatalyst
            </span>
          </Link>

          {megaMenuSlot}
        </div>
      </div>
    </div>
  );
}

/**
 * Floating Detached Sculpted Bar + Center Dipped Logo Cradle
 * (Used on scroll within hero, and as the persistent header on subpages).
 */
export function SnistScrolledNavbar({
  isScrolled,
  flatCharcoal = false,
  primaryIds = true,
  activeDropdown,
  mobileMenuOpen,
  onToggleMobileMenu,
  onOpenDropdown,
  onScheduleClose,
  onNavPillClick,
  onDropdownItemClick,
  onNavigateToLogin,
  megaMenuSlot,
}: Omit<SharedNavContentProps, "variant"> & {
  isScrolled: boolean;
}) {
  const fillColor = flatCharcoal ? "#121418" : "#F5F5EB";

  return (
    <div
      data-testid="scrolled-navbar"
      aria-hidden={!isScrolled}
      className={`fixed top-4 left-1/2 z-40 w-[min(1120px,calc(100vw-2.5rem))] -translate-x-1/2 transition-[transform,opacity,visibility] duration-650 ease-[cubic-bezier(0.16,1,0.3,1)] sm:top-5 ${
        isScrolled
          ? "pointer-events-auto visible translate-y-0 opacity-100"
          : "pointer-events-none invisible -translate-y-6 opacity-0"
      }`}
    >
      {/* Floating Detached Sculpted Bar + Center Dipped Logo Cradle (Zero Glow) */}
      <div
        className={`relative shadow-none transition-transform duration-700 ease-[cubic-bezier(0.16,1,0.3,1)] ${
          isScrolled ? "scale-100" : "scale-95"
        }`}
      >
        {/* Main Floating Capsule Bar */}
        <div
          className={`relative flex h-[62px] items-center rounded-[20px] px-4 sm:px-7 ${
            flatCharcoal
              ? "bg-[#121418] text-white border border-[#262A33]"
              : "bg-[#F5F5EB] text-[#0A0A0A]"
          }`}
        >
          <SculptedBarRow
            variant="scrolled"
            flatCharcoal={flatCharcoal}
            primaryIds={primaryIds}
            activeDropdown={activeDropdown}
            mobileMenuOpen={mobileMenuOpen}
            onToggleMobileMenu={onToggleMobileMenu}
            onOpenDropdown={onOpenDropdown}
            onScheduleClose={onScheduleClose}
            onNavPillClick={onNavPillClick}
            onDropdownItemClick={onDropdownItemClick}
            onNavigateToLogin={onNavigateToLogin}
          />
        </div>

        {/* Sculpted Downward Center Dip SVG Curve */}
        <svg
          width="304"
          height="22"
          viewBox="0 0 304 22"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute top-[61px] left-1/2 block h-[18px] w-[204px] -translate-x-1/2 sm:h-[20px] sm:w-[252px] lg:h-[22px] lg:w-[304px]"
        >
          <path d="M 0,0 L 304,0 C 284,0 280,22 258,22 L 46,22 C 24,22 20,0 0,0 Z" fill={fillColor} />
        </svg>

        {/* Centered Stacked Brand Lockup: Logo Above + SkillsCatalyst Downside Inside Dip */}
        <Link
          href="/"
          aria-label="SkillsCatalyst home"
          className={`group absolute top-[10px] left-1/2 z-20 flex -translate-x-1/2 flex-col items-center justify-center rounded-xl px-2 py-0.5 transition-transform duration-200 hover:scale-[1.03] ${
            flatCharcoal
              ? "text-white focus-visible:outline-2 focus-visible:outline-[#D4FF3F]"
              : "text-[#0A0A0A] focus-visible:outline-2 focus-visible:outline-[#0A0A0A]"
          }`}
        >
          <Image
            src={flatCharcoal ? "/logo_white_v2.png" : "/logo_black_v2.png"}
            alt="SkillsCatalyst Logo"
            width={40}
            height={40}
            priority
            className="size-7 object-contain sm:size-8 lg:size-[38px]"
          />
          <span className="mt-[2.5px] text-[12px] leading-none font-extrabold tracking-tight whitespace-nowrap sm:text-[13.5px] lg:text-[15px]">
            SkillsCatalyst
          </span>
        </Link>

        {megaMenuSlot}
      </div>
    </div>
  );
}
