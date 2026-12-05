"use client";

import React, { useState, useEffect, useCallback } from "react";
import Image from "next/image";
import { motion, AnimatePresence } from "framer-motion";
import {
  GraduationCap,
  Calendar,
  ArrowRight,
  Search,
  AlertCircle,
  RefreshCw,
  Share2,
  Check,
  X,
} from "lucide-react";
import { useQuery, keepPreviousData } from "@tanstack/react-query";
import { fetchStudentScholarships } from "@/lib/api/scholarships";
import type { ScholarshipItem } from "@/types/scholarships";
import { useSubscription } from "@/hooks/useSubscription";
import { UsageLimitIndicator } from "@/components/premium";
import ScholarshipDetailView from "@/components/explore/ScholarshipDetailView";

function formatDateShort(dateStr: string): string {
  try {
    const d = new Date(dateStr);
    if (isNaN(d.getTime())) return dateStr;
    return d.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return dateStr;
  }
}

export default function ScholarshipsWidget() {
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedScholarship, setSelectedScholarship] = useState<ScholarshipItem | null>(null);
  const [copied, setCopied] = useState(false);

  const { isPremium, getLimit } = useSubscription();
  const scholarshipLimit = isPremium ? null : getLimit("scholarships");

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ["student-scholarships", searchQuery],
    queryFn: () => fetchStudentScholarships({ search: searchQuery.trim() || undefined }),
    staleTime: 60 * 1000,
    refetchOnWindowFocus: false,
    placeholderData: keepPreviousData,
  });

  const scholarships: ScholarshipItem[] = data?.scholarships || [];
  const totalCount: number = typeof data?.total === "number" ? data.total : scholarships.length;

  const handleShareList = async () => {
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: "Verified Scholarships & Grants | SkillsCatalyst",
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled share
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && shareUrl) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleKeyDown = useCallback((e: KeyboardEvent) => {
    if (e.key === "Escape") {
      setSelectedScholarship(null);
    }
  }, []);

  useEffect(() => {
    if (selectedScholarship) {
      document.body.style.overflow = "hidden";
      document.body.setAttribute("data-hide-bottombar", "true");
      document.body.setAttribute("data-hide-appbars", "true");
      window.addEventListener("keydown", handleKeyDown);
    } else {
      document.body.style.overflow = "";
      document.body.removeAttribute("data-hide-bottombar");
      document.body.removeAttribute("data-hide-appbars");
    }
    return () => {
      document.body.style.overflow = "";
      document.body.removeAttribute("data-hide-bottombar");
      document.body.removeAttribute("data-hide-appbars");
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedScholarship, handleKeyDown]);

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* ── Top Hero (Mobile View Only: Dark Charcoal Surface matching Events) ── */}
      <div
        suppressHydrationWarning
        className="md:hidden relative overflow-hidden rounded-[24px] sm:rounded-[36px] p-4.5 sm:p-8 border border-white/[0.08] shadow-[0_14px_38px_rgba(0,0,0,0.45)] space-y-3.5 sm:space-y-4"
        style={{
          backgroundColor: "#14171D",
          backgroundImage: `
            radial-gradient(ellipse 75% 65% at 95% 5%, rgba(213, 255, 56, 0.11) 0%, transparent 62%),
            radial-gradient(ellipse 65% 65% at 12% 95%, rgba(148, 163, 184, 0.09) 0%, transparent 60%),
            linear-gradient(145deg, #1B1F27 0%, #14171D 52%, #0F1217 100%)
          `,
        }}
      >
        <div className="flex items-center justify-between relative z-10">
          <div className="flex items-center gap-1.5 sm:gap-2">
            <GraduationCap className="w-4 h-4 sm:w-5 sm:h-5 text-[#D5FF38] shrink-0" />
            <span className="text-xs sm:text-base font-bold text-neutral-300 tracking-tight">
              Funding opportunities
            </span>
          </div>

          <button
            type="button"
            onClick={handleShareList}
            aria-label="Share scholarships"
            suppressHydrationWarning
            className="w-9 h-9 sm:w-11 sm:h-11 rounded-full bg-[#1E222B] hover:bg-[#272C37] border border-white/[0.1] shadow-xs flex items-center justify-center text-neutral-200 transition-all active:scale-95 cursor-pointer relative"
          >
            {copied ? (
              <Check className="w-4 h-4 text-[#D5FF38]" />
            ) : (
              <Share2 className="w-4 h-4 sm:w-4.5 sm:h-4.5 text-neutral-200" />
            )}
            {copied && (
              <span className="absolute -bottom-6 text-[10px] font-bold text-[#D5FF38] whitespace-nowrap">
                Link copied!
              </span>
            )}
          </button>
        </div>

        <div className="relative z-10 pt-0.5 sm:pt-1">
          <h1 className="text-2xl sm:text-4xl lg:text-5xl font-black text-white tracking-tight leading-tight">
            Discover scholarships
          </h1>
        </div>

        {/* Mobile Pill Search Bar */}
        <div className="relative z-10 pt-0.5 sm:pt-1">
          <div className="flex items-center w-full min-w-0 bg-[#0B0D11] rounded-full border border-white/[0.1] shadow-[inset_0_1px_2px_rgba(0,0,0,0.45)] p-1.5 pl-3.5 sm:p-2 sm:pl-5 gap-2 sm:gap-3 transition-all focus-within:border-[#D5FF38]/55 focus-within:ring-1 focus-within:ring-[#D5FF38]/20">
            <Search className="w-4 h-4 sm:w-5 sm:h-5 text-neutral-400 shrink-0" />
            <input
              id="scholarships-mobile-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Explore scholarships"
              aria-label="Search scholarships by name, provider, or qualification"
              suppressHydrationWarning
              className="min-w-0 flex-1 bg-transparent text-xs sm:text-sm font-semibold text-white placeholder:text-neutral-500 outline-none"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                suppressHydrationWarning
                aria-label="Clear search"
                className="text-neutral-400 hover:text-white p-1 shrink-0 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* ── Desktop Search Bar matching EventsWidget ── */}
      <div className="hidden md:block">
        <div className="relative flex-1">
          <Search className="w-4 h-4 sm:w-5 sm:h-5 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 dark:text-neutral-500" />
          <input
            id="scholarships-search-input"
            type="text"
            placeholder="Search by scholarship name, provider, or qualification..."
            aria-label="Search scholarships by name, provider, or qualification"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            suppressHydrationWarning
            className="w-full pl-11 pr-10 py-2.5 sm:py-3 rounded-xl bg-white dark:bg-[#121318] border border-slate-200 dark:border-neutral-800 text-sm font-medium text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 outline-none focus:border-slate-400 dark:focus:border-[#D5FF38]/55 transition-colors shadow-2xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              suppressHydrationWarning
              aria-label="Clear search"
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* ── Quota / Plan Status Indicator ── */}
      {scholarshipLimit !== null && (
        <UsageLimitIndicator
          used={scholarships.length}
          limit={scholarshipLimit}
          unitName="Scholarships"
          isPremium={isPremium}
          compact
        />
      )}

      {/* ── Section Header & Results Count ── */}
      {!isLoading && !isError && (
        <div className="flex items-center justify-between px-1 pt-1">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-500/10 dark:bg-[#181920] border border-amber-500/20 dark:border-neutral-800 flex items-center justify-center text-amber-500 dark:text-[#D5FF38] shadow-2xs">
              <GraduationCap className="w-4 h-4 sm:w-4.5 sm:h-4.5" />
            </div>
            <h2 className="text-sm sm:text-base font-black text-slate-900 dark:text-white tracking-tight">
              {searchQuery.trim() ? (
                <>
                  Found {totalCount} scholarship{totalCount !== 1 ? "s" : ""} matching &ldquo;{searchQuery.trim()}&rdquo;
                </>
              ) : (
                <>
                  {totalCount} Available Scholarship{totalCount !== 1 ? "s" : ""}
                </>
              )}
            </h2>
          </div>

          <div className="flex items-center gap-2.5">
            {scholarships.length < totalCount && (
              <span className="text-[11px] font-bold text-slate-400 dark:text-neutral-500">
                Showing top {scholarships.length} of {totalCount}
              </span>
            )}
            <button
              type="button"
              onClick={handleShareList}
              aria-label="Share scholarships"
              suppressHydrationWarning
              className="hidden md:flex w-8 h-8 rounded-lg bg-slate-100 dark:bg-[#181920] hover:bg-slate-200 dark:hover:bg-[#252630] border border-slate-200/80 dark:border-neutral-700/80 items-center justify-center text-slate-700 dark:text-neutral-200 transition-all active:scale-95 cursor-pointer relative"
            >
              {copied ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              {copied && (
                <span className="absolute -bottom-6 text-[10px] font-bold text-emerald-500 whitespace-nowrap">
                  Link copied!
                </span>
              )}
            </button>
          </div>
        </div>
      )}

      {/* ── Small / Compact Horizontal Cards Grid (Exact Events Layout) ── */}
      {isLoading ? (
        <div className="p-8 text-center text-xs font-semibold text-slate-400 dark:text-neutral-400 bg-white dark:bg-[#18191F] border border-slate-200/90 dark:border-neutral-800 rounded-2xl">
          Loading active scholarships...
        </div>
      ) : isError ? (
        <div className="p-8 text-center bg-white dark:bg-[#18191F] rounded-2xl border border-rose-200 dark:border-rose-900/60 space-y-3 shadow-2xs">
          <AlertCircle className="w-8 h-8 text-rose-500 mx-auto" />
          <h4 className="text-sm font-black text-slate-900 dark:text-white">Failed to load scholarships</h4>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            {error instanceof Error ? error.message : "Could not connect to the scholarships service."}
          </p>
          <button
            type="button"
            onClick={() => refetch()}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#D5FF38] text-[#0D0F12] text-xs font-extrabold hover:brightness-105 transition-all cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : scholarships.length === 0 ? (
        <div className="p-8 text-center bg-white dark:bg-[#18191F] border border-dashed border-slate-200/90 dark:border-neutral-800 rounded-2xl space-y-2">
          <GraduationCap className="w-8 h-8 text-slate-300 dark:text-neutral-600 mx-auto" />
          <p className="text-xs font-bold text-slate-700 dark:text-white">
            {searchQuery
              ? `No scholarships matching "${searchQuery}"`
              : "No scholarships available right now."}
          </p>
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="text-xs font-bold text-slate-800 dark:text-neutral-200 hover:underline cursor-pointer"
            >
              Reset search
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-3.5">
          {scholarships.map((item, idx) => (
            <article
              key={item.id}
              onClick={() => setSelectedScholarship(item)}
              className="rounded-[16px] sm:rounded-[20px] bg-white dark:bg-[#111317] border border-slate-200/90 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/[0.16] p-2.5 sm:p-3 shadow-sm dark:shadow-[0_10px_24px_rgba(0,0,0,0.35)] transition-all flex flex-row items-stretch gap-3 sm:gap-3.5 group cursor-pointer"
            >
              {/* Rectangular Left Scholarship Poster Frame (non-rounded, full banner fit) */}
              <div className="relative w-[104px] sm:w-[162px] md:w-[152px] lg:w-[184px] min-h-[76px] sm:min-h-[98px] rounded-none bg-[#0B0D11] border border-slate-200/70 dark:border-white/[0.08] overflow-hidden shrink-0">
                {item.image_url ? (
                  <>
                    <Image
                      src={item.image_url}
                      alt=""
                      fill
                      aria-hidden="true"
                      className="object-cover object-center scale-110 blur-md opacity-45 pointer-events-none select-none"
                      unoptimized
                    />
                    <Image
                      src={item.image_url}
                      alt={item.name}
                      fill
                      priority={idx === 0}
                      className="z-10 object-contain object-center group-hover:scale-[1.03] transition-transform duration-500"
                      unoptimized
                    />
                  </>
                ) : (
                  <div className="w-full h-full bg-gradient-to-tr from-slate-800 to-slate-900 dark:from-[#1A1C24] dark:to-[#111318] flex items-center justify-center text-white/40">
                    <GraduationCap className="w-6 h-6 sm:w-7 sm:h-7" />
                  </div>
                )}
              </div>

              {/* Right Details Column */}
              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  {/* Top Pills Row */}
                  <div className="flex items-center flex-wrap gap-1.5">
                    <span className="px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold bg-slate-100 dark:bg-[#1E222B] text-slate-800 dark:text-white border border-slate-200/90 dark:border-white/[0.08] truncate max-w-[130px] sm:max-w-[175px]">
                      {item.qualification_required}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-extrabold bg-[#D5FF38] text-[#0D0F12] shrink-0">
                      Scholarship
                    </span>
                  </div>

                  {/* Title & Eligibility Summary */}
                  <div className="space-y-0.5">
                    <h3 className="text-sm sm:text-[15px] font-black text-slate-900 dark:text-white tracking-tight leading-snug line-clamp-2">
                      {item.name}
                    </h3>
                    {item.eligibility && (
                      <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400 leading-snug line-clamp-1">
                        {item.eligibility}
                      </p>
                    )}
                  </div>

                  {/* Provider & Deadline Row */}
                  <div className="flex items-center gap-2 text-[11px] sm:text-xs pt-0.5">
                    <span className="font-bold text-slate-900 dark:text-white truncate max-w-[110px] sm:max-w-[165px]">
                      {item.provided_by}
                    </span>
                    <span
                      className="w-px h-3 bg-slate-300 dark:bg-white/20 shrink-0"
                      aria-hidden="true"
                    />
                    <span className="inline-flex items-center gap-1 font-semibold text-slate-700 dark:text-neutral-200 whitespace-nowrap">
                      <Calendar
                        className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-slate-500 dark:text-neutral-300 shrink-0"
                        aria-hidden="true"
                      />
                      <span>{item.visible_until ? formatDateShort(item.visible_until) : "Open"}</span>
                    </span>
                  </div>
                </div>

                {/* Bottom Status & Details CTA Footer */}
                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <span className="text-[11px] sm:text-xs font-semibold text-slate-500 dark:text-neutral-400 truncate">
                    {item.visible_until ? "Applications Closing" : "Applications Open"}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedScholarship(item);
                    }}
                    className="px-2.5 py-1 sm:px-3.5 sm:py-1.5 rounded-full bg-[#D5FF38] text-[#0D0F12] font-bold text-[11px] sm:text-xs inline-flex items-center gap-1 shadow-sm hover:brightness-105 active:scale-[0.98] transition-all cursor-pointer shrink-0"
                  >
                    <span>Details</span>
                    <ArrowRight
                      className="w-3 h-3 sm:w-3.5 sm:h-3.5 stroke-[2.2] transition-transform duration-200 group-hover:translate-x-0.5"
                      aria-hidden="true"
                    />
                  </button>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ── Total Info Modal (Matches EventsWidget Total Info Modal) ── */}
      <AnimatePresence>
        {selectedScholarship && (
          <motion.div
            key={selectedScholarship.id}
            role="dialog"
            aria-modal="true"
            aria-label={selectedScholarship.name}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
          >
            <ScholarshipDetailView
              scholarship={selectedScholarship}
              onBack={() => setSelectedScholarship(null)}
              isModal
            />
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
