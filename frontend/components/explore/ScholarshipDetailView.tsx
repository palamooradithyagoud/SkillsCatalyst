"use client";

import React, { useState } from "react";
import Image from "next/image";
import {
  ArrowLeft,
  Globe,
  Share2,
  Check,
  ExternalLink,
  BookOpen,
  Building,
  Clock,
  CheckCircle2,
  FileText,
  ShieldCheck,
  GraduationCap,
} from "lucide-react";
import type { ScholarshipItem } from "@/types/scholarships";
import { getSafeHttpUrl } from "@/lib/utils";

function getUtcDeadlineBadge(dateStr?: string | null): { month: string; day: string } | null {
  if (!dateStr) return null;
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return null;
    return {
      month: date.toLocaleDateString("en-US", { month: "short", timeZone: "UTC" }).toUpperCase(),
      day: String(date.getUTCDate()),
    };
  } catch {
    return null;
  }
}

function formatDeadlineDate(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return dateStr;
    return date.toLocaleDateString("en-US", {
      weekday: "short",
      day: "numeric",
      month: "short",
      year: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return dateStr;
  }
}

interface ScholarshipDetailViewProps {
  scholarship: ScholarshipItem;
  onBack: () => void;
  isModal?: boolean;
}

/** Shared editorial detail view for Scholarships (both modal and /scholarships/[id] page) matching EventsWidget aesthetics. */
export default function ScholarshipDetailView({
  scholarship,
  onBack,
  isModal = false,
}: ScholarshipDetailViewProps) {
  const [copied, setCopied] = useState(false);

  const deadlineBadge = getUtcDeadlineBadge(scholarship.visible_until);
  const deadlineLabel = formatDeadlineDate(scholarship.visible_until);
  const safeApplicationUrl = getSafeHttpUrl(scholarship.application_url);

  const handleShare = async () => {
    const shareTitle = `${scholarship.name} | SkillsCatalyst`;
    const shareUrl = safeApplicationUrl || window.location.href;

    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled share dialog
      }
    }

    if (typeof navigator !== "undefined" && navigator.clipboard) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div
      className={
        isModal
          ? "fixed inset-0 z-[80] bg-white dark:bg-[#0B0D11] text-slate-900 dark:text-white overflow-y-auto"
          : "min-h-screen bg-white dark:bg-[#0B0D11] text-slate-900 dark:text-white"
      }
    >
      {/* Desktop Editorial Header (Top-left Back + Top-right Portal & Share) */}
      <div className="hidden md:flex max-w-5xl mx-auto px-6 lg:px-10 pt-6 pb-4 items-center justify-between">
        <button
          type="button"
          onClick={onBack}
          aria-label="Back to scholarships"
          className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-700 dark:text-neutral-300 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-2">
          {safeApplicationUrl && (
            <a
              href={safeApplicationUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open scholarship portal"
              className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-600 dark:text-neutral-300 transition-colors"
            >
              <Globe className="w-[18px] h-[18px]" />
            </a>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share scholarship"
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer"
          >
            {copied ? (
              <Check className="w-[18px] h-[18px] text-emerald-500" />
            ) : (
              <Share2 className="w-[18px] h-[18px]" />
            )}
          </button>
        </div>
      </div>

      {/* Main Responsive Content */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-4 md:pt-2 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-[minmax(0,340px)_1fr] lg:grid-cols-[400px_1fr] gap-6 md:gap-10 lg:gap-12 items-start">
          {/* Left Poster Visual (Desktop Card / Mobile with Floating Top Controls) */}
          <div className="relative w-full aspect-[4/3] sm:aspect-square rounded-[22px] sm:rounded-[26px] overflow-hidden bg-[#11141B] border border-slate-200/80 dark:border-white/[0.08] shadow-xl shrink-0">
            {/* Mobile Top Floating Controls inside Poster */}
            <div className="md:hidden absolute top-3.5 inset-x-3.5 z-20 flex items-center justify-between pointer-events-none">
              <button
                type="button"
                onClick={onBack}
                aria-label="Back to scholarships"
                className="pointer-events-auto w-9 h-9 rounded-full bg-white/85 dark:bg-black/55 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-slate-900 dark:text-white shadow-sm active:scale-95 transition-transform cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>

              <div className="pointer-events-auto flex items-center gap-2">
                {safeApplicationUrl && (
                  <a
                    href={safeApplicationUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="Open scholarship portal"
                    className="w-9 h-9 rounded-full bg-white/85 dark:bg-black/55 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-slate-900 dark:text-white shadow-sm active:scale-95 transition-transform"
                  >
                    <Globe className="w-4 h-4" />
                  </a>
                )}
                <button
                  type="button"
                  onClick={handleShare}
                  aria-label="Share scholarship"
                  className="w-9 h-9 rounded-full bg-white/85 dark:bg-black/55 backdrop-blur-md border border-black/10 dark:border-white/15 flex items-center justify-center text-slate-900 dark:text-white shadow-sm active:scale-95 transition-transform cursor-pointer"
                >
                  {copied ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Share2 className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {scholarship.image_url ? (
              <>
                <Image
                  src={scholarship.image_url}
                  alt=""
                  fill
                  aria-hidden="true"
                  className="object-cover object-center scale-110 blur-xl opacity-50 pointer-events-none select-none"
                  unoptimized
                />
                <Image
                  src={scholarship.image_url}
                  alt={scholarship.name}
                  fill
                  priority
                  className="z-10 object-contain object-center"
                  unoptimized
                />
              </>
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-[#1B1F27] to-[#11141B] flex items-center justify-center select-none text-white/40">
                <GraduationCap className="w-16 h-16 stroke-[1.6]" />
              </div>
            )}
          </div>

          {/* Right Details Column */}
          <div className="flex flex-col items-start space-y-5 md:pt-2 min-w-0">
            {/* Verified & Scholarship Pills */}
            <div className="flex items-center flex-wrap gap-2">
              <span className="px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/25 inline-flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Verified</span>
              </span>
              <span className="px-3 py-1 rounded-full text-xs font-extrabold bg-[#D5FF38] text-[#0D0F12]">
                Scholarship
              </span>
            </div>

            {/* Title & Provider */}
            <div className="space-y-1.5 w-full">
              <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-black text-slate-900 dark:text-white tracking-tight leading-[1.15]">
                {scholarship.name}
              </h1>
              <p className="text-sm font-medium text-slate-500 dark:text-neutral-400">
                Provided by{" "}
                <span className="text-slate-900 dark:text-white font-bold">
                  {scholarship.provided_by}
                </span>
              </p>
            </div>

            {/* Stacked Calendar Badge + Deadline & Qualification Row */}
            <div className="flex items-center gap-3.5">
              {deadlineBadge ? (
                <div className="w-11 h-11 rounded-xl border border-slate-200/90 dark:border-white/[0.12] bg-slate-50 dark:bg-[#14171D] overflow-hidden flex flex-col items-center justify-center shrink-0 shadow-2xs">
                  <span className="w-full py-0.5 text-[9px] font-black tracking-wider text-center bg-slate-200/80 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300 leading-none">
                    {deadlineBadge.month}
                  </span>
                  <span className="text-[15px] font-black text-slate-900 dark:text-white leading-tight mt-0.5">
                    {deadlineBadge.day}
                  </span>
                </div>
              ) : (
                <div className="w-11 h-11 rounded-xl border border-slate-200/90 dark:border-white/[0.12] bg-slate-50 dark:bg-[#14171D] flex items-center justify-center shrink-0 text-slate-600 dark:text-[#D5FF38] shadow-2xs">
                  <GraduationCap className="w-5 h-5" />
                </div>
              )}
              <div className="min-w-0">
                <div className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white leading-snug">
                  {deadlineLabel ? `Closes ${deadlineLabel}` : "Applications Open"}
                </div>
                <div className="text-xs sm:text-[13px] font-medium text-slate-500 dark:text-neutral-400 mt-0.5">
                  {scholarship.qualification_required}
                </div>
              </div>
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex items-center flex-wrap gap-3 pt-1">
              {safeApplicationUrl ? (
                <a
                  href={safeApplicationUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-6 py-2.5 rounded-full bg-slate-900 dark:bg-[#D5FF38] text-white dark:text-[#0D0F12] font-extrabold text-sm inline-flex items-center gap-2 shadow-sm hover:brightness-105 active:scale-[0.98] transition-all"
                >
                  <ExternalLink className="w-4 h-4 stroke-[2.2]" />
                  <span>Apply Now</span>
                </a>
              ) : (
                <span className="px-6 py-2.5 rounded-full bg-slate-200 dark:bg-white/[0.08] text-slate-500 dark:text-neutral-400 font-bold text-sm inline-flex items-center gap-2">
                  <span>Application Link Unavailable</span>
                </span>
              )}

              <button
                type="button"
                onClick={handleShare}
                className="px-4 py-2.5 rounded-full bg-transparent hover:bg-slate-100 dark:hover:bg-white/[0.07] text-slate-700 dark:text-neutral-200 border border-slate-200/90 dark:border-white/[0.12] font-bold text-sm inline-flex items-center gap-2 transition-all cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-500" />
                    <span>Link Copied</span>
                  </>
                ) : (
                  <>
                    <Share2 className="w-4 h-4" />
                    <span>Share</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>

        {/* Bottom Details Section */}
        <div className="mt-10 pt-8 border-t border-slate-200/80 dark:border-white/[0.08] space-y-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <BookOpen className="w-3.5 h-3.5 shrink-0" />
                <span>Qualification</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                {scholarship.qualification_required}
              </p>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Building className="w-3.5 h-3.5 shrink-0" />
                <span>Provider</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                {scholarship.provided_by}
              </p>
            </div>

            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                <span>Deadline</span>
              </div>
              <p className="text-sm font-semibold text-slate-900 dark:text-white mt-1.5">
                {deadlineLabel || "Open / Ongoing"}
              </p>
            </div>
          </div>

          {scholarship.eligibility && (
            <div className="max-w-3xl space-y-2.5">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-[#D5FF38]" />
                <span>Eligibility Criteria</span>
              </h2>
              <div className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line font-normal">
                {scholarship.eligibility}
              </div>
            </div>
          )}

          {scholarship.requirements && (
            <div className="max-w-3xl space-y-2.5">
              <h2 className="text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                <FileText className="w-3.5 h-3.5 shrink-0 text-neutral-400" />
                <span>Submission Requirements &amp; Documents</span>
              </h2>
              <div className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-300 leading-relaxed whitespace-pre-line font-normal">
                {scholarship.requirements}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
