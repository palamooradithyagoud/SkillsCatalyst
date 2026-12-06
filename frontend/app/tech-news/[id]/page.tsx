"use client";

import React, { use, useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  ExternalLink,
  Clock,
  Building,
  Newspaper,
  Share2,
  Check,
} from "lucide-react";
import { fetchStudentStoryById } from "@/lib/api/tech_news";
import { PremiumLockCard } from "@/components/premium";

interface TechNewsDetailPageProps {
  params: Promise<{ id: string }>;
}

function formatPublishedLabel(dateStr?: string | null): string | null {
  if (!dateStr) return null;
  try {
    const dt = new Date(dateStr);
    if (isNaN(dt.getTime())) return null;
    return dt.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  } catch {
    return null;
  }
}

function getSafeExternalUrl(raw?: string | null): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return null;
}

/** Renders bold **spans** safely in pure JSX without HTML injection. */
function renderInlineFormatting(text: string): React.ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-bold text-slate-900 dark:text-white">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

/** Safely renders light markdown (# Headings, ## Subheadings, - bullets, **bold**) in pure React elements. */
function FormattedBriefingBody({ content }: { content: string }) {
  const lines = content.split("\n");
  const blocks: React.ReactNode[] = [];
  let listItems: string[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const items = [...listItems];
    listItems = [];
    blocks.push(
      <ul key={`list-${keyPrefix}`} className="space-y-1.5 pl-4">
        {items.map((item, i) => (
          <li
            key={i}
            className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed flex items-start gap-2.5"
          >
            <span
              className="mt-2 w-1.5 h-1.5 rounded-full bg-slate-400 dark:bg-[#D5FF38] shrink-0"
              aria-hidden="true"
            />
            <span>{renderInlineFormatting(item)}</span>
          </li>
        ))}
      </ul>
    );
  };

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushList(index);
      return;
    }

    if (trimmed.startsWith("### ")) {
      flushList(index);
      blocks.push(
        <h4 key={`h4-${index}`} className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white pt-1">
          {renderInlineFormatting(trimmed.slice(4))}
        </h4>
      );
      return;
    }

    if (trimmed.startsWith("## ")) {
      flushList(index);
      blocks.push(
        <h3 key={`h3-${index}`} className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white pt-1.5">
          {renderInlineFormatting(trimmed.slice(3))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith("# ")) {
      flushList(index);
      blocks.push(
        <h3 key={`h1-${index}`} className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight">
          {renderInlineFormatting(trimmed.slice(2))}
        </h3>
      );
      return;
    }

    if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
      listItems.push(trimmed.slice(2).trim());
      return;
    }

    flushList(index);
    blocks.push(
      <p key={`p-${index}`} className="text-sm sm:text-[15px] text-slate-700 dark:text-neutral-200 leading-relaxed">
        {renderInlineFormatting(trimmed)}
      </p>
    );
  });

  flushList(lines.length);
  return <div className="space-y-3">{blocks}</div>;
}

export default function TechNewsDetailPage({ params }: TechNewsDetailPageProps) {
  const router = useRouter();
  const resolvedParams = use(params);
  const storyId = resolvedParams.id;
  const [copied, setCopied] = useState(false);

  const {
    data: story,
    isLoading,
    isError,
    error,
  } = useQuery({
    queryKey: ["student-tech-news-story", storyId],
    queryFn: () => fetchStudentStoryById(storyId),
    staleTime: 60 * 1000,
  });

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.body.setAttribute("data-hide-bottombar", "true");
    return () => {
      document.body.removeAttribute("data-hide-bottombar");
    };
  }, []);

  const handleBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/explore?tab=news");
    }
  };

  const handleShare = async () => {
    if (!story) return;
    const shareUrl = typeof window !== "undefined" ? window.location.href : "";
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({
          title: story.title || story.headline || "Tech Story",
          url: shareUrl,
        });
        return;
      } catch {
        // User canceled share dialog
      }
    }
    if (typeof navigator !== "undefined" && navigator.clipboard && shareUrl) {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#0B0D11] text-slate-900 dark:text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 py-6 space-y-6 md:space-y-8 animate-pulse">
          <div className="h-6 bg-slate-200 dark:bg-white/10 rounded w-28" />
          <div className="grid grid-cols-[120px_1fr] sm:grid-cols-[180px_1fr] md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-4 sm:gap-6 md:gap-8 lg:gap-10">
            <div className="w-full aspect-[9/16] bg-slate-200 dark:bg-white/10 rounded-xl md:rounded-2xl" />
            <div className="space-y-3 sm:space-y-4">
              <div className="h-5 bg-slate-200 dark:bg-white/10 rounded w-32 sm:w-40" />
              <div className="h-7 sm:h-9 bg-slate-200 dark:bg-white/10 rounded w-full" />
              <div className="h-7 sm:h-9 bg-slate-200 dark:bg-white/10 rounded w-4/5" />
              <div className="hidden md:block h-24 bg-slate-100 dark:bg-white/5 rounded w-full" />
            </div>
          </div>
          <div className="pt-6 border-t border-slate-200/80 dark:border-white/[0.08] space-y-3">
            <div className="h-4 bg-slate-200 dark:bg-white/10 rounded w-32" />
            <div className="h-4 bg-slate-100 dark:bg-white/5 rounded w-full" />
            <div className="h-4 bg-slate-100 dark:bg-white/5 rounded w-5/6" />
          </div>
        </div>
      </div>
    );
  }

  if (isError || !story) {
    const isLimit =
      (error as { status?: number; code?: string; detail?: { code?: string } })?.status === 403 ||
      (error as { code?: string })?.code === "LIMIT_REACHED" ||
      (error as { detail?: { code?: string } })?.detail?.code === "LIMIT_REACHED";

    if (isLimit) {
      return (
        <div className="max-w-2xl mx-auto my-12 p-4">
          <PremiumLockCard
            title="Daily Tech News Limit Reached"
            description="Free accounts can read up to 2 curated technical stories per day. Upgrade to Premium for unlimited daily stories and real-time tech company briefings."
            benefits={[
              "Unlimited daily technical story drops",
              "Full archive access without daily throttling",
              "Exclusive product engineering & executive summaries",
              "Direct original source & company announcement links",
            ]}
            secondaryAction={{
              label: "Return to Explore",
              onClick: () => router.push("/explore?tab=news"),
            }}
          />
        </div>
      );
    }

    return (
      <div className="min-h-screen bg-white dark:bg-[#0B0D11] px-4 py-14">
        <div className="max-w-lg mx-auto p-8 text-center bg-white dark:bg-[#111317] rounded-3xl border border-slate-200 dark:border-white/[0.08] shadow-sm space-y-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-[#1E222B] border border-amber-200 dark:border-white/[0.08] text-amber-600 dark:text-[#D5FF38] flex items-center justify-center mx-auto">
            <Clock className="w-7 h-7" />
          </div>
          <h2 className="text-xl font-black text-slate-900 dark:text-white">
            Story Unavailable
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 leading-relaxed">
            {error instanceof Error
              ? error.message
              : "This technical news story could not be loaded or is no longer active."}
          </p>
          <div className="pt-2">
            <Link
              href="/explore?tab=news"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D5FF38] text-[#0D0F12] text-xs font-extrabold hover:brightness-105 transition-all shadow-sm"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Return to Tech News</span>
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const headline = story.title || story.headline || "";
  const whyItMattersText = (story.why_it_matters || story.content || "").trim();
  const summaryText = (story.summary || "").trim();
  const showDistinctSummary = Boolean(summaryText && summaryText !== whyItMattersText);
  const publishedLabel = formatPublishedLabel(story.published_at || story.created_at);
  const safeSourceUrl = getSafeExternalUrl(story.source_url);

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B0D11] text-slate-900 dark:text-white">
      {/* ── Top Header Bar ── */}
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-5 pb-4 flex items-center justify-between">
        <button
          type="button"
          onClick={handleBack}
          aria-label="Go back"
          className="-ml-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] text-xs sm:text-sm font-bold text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back</span>
        </button>

        <div className="flex items-center gap-2">
          {safeSourceUrl && (
            <a
              href={safeSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              aria-label="Open original source article"
              className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-600 dark:text-neutral-300 transition-colors"
            >
              <ExternalLink className="w-[18px] h-[18px]" />
            </a>
          )}
          <button
            type="button"
            onClick={handleShare}
            aria-label="Share story"
            className="w-9 h-9 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.08] flex items-center justify-center text-slate-600 dark:text-neutral-300 transition-colors cursor-pointer relative"
          >
            {copied ? (
              <Check className="w-[18px] h-[18px] text-[#D5FF38]" />
            ) : (
              <Share2 className="w-[18px] h-[18px]" />
            )}
          </button>
        </div>
      </div>

      {/* ── Main Content: Responsive 9:16 Left Cover + Aligned Editorial Flow ── */}
      <main className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-10 pt-1 md:pt-2 pb-16 md:pb-24 space-y-5 md:space-y-8">
        <div className="grid grid-cols-[120px_1fr] min-[400px]:grid-cols-[136px_1fr] sm:grid-cols-[180px_1fr] md:grid-cols-[240px_1fr] lg:grid-cols-[260px_1fr] gap-4 sm:gap-6 md:gap-8 lg:gap-10 items-start md:items-stretch">
          {/* LEFT: 9:16 Portrait Cover Picture */}
          <div className="w-full shrink-0">
            <div className="relative w-full aspect-[9/16] rounded-xl md:rounded-2xl overflow-hidden bg-[#0B0D11] border border-slate-200/80 dark:border-white/[0.08] shadow-xl">
              {story.cover_image_url ? (
                <>
                  <Image
                    src={story.cover_image_url}
                    alt=""
                    fill
                    aria-hidden="true"
                    className="object-cover object-center scale-110 blur-xl opacity-45 pointer-events-none select-none"
                    unoptimized
                  />
                  <Image
                    src={story.cover_image_url}
                    alt={headline}
                    fill
                    className="z-10 object-contain object-center"
                    priority
                    unoptimized
                  />
                </>
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#1B1F27] via-[#14171D] to-[#0B0D11] flex flex-col items-center justify-center text-neutral-400 gap-2 p-4 md:p-6">
                  <Newspaper className="w-8 h-8 md:w-10 md:h-10 text-[#D5FF38]/80" />
                  <span className="text-[11px] md:text-xs font-bold tracking-tight text-neutral-300 text-center">
                    {story.source_name || "Tech News"}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* RIGHT: Publisher & Headline Above Fold on Mobile; Full Column on Tablet/Desktop */}
          <div className="min-w-0 flex flex-col justify-between gap-4 md:gap-6">
            <div className="space-y-3 md:space-y-5">
              {/* Publisher Info */}
              <div className="flex items-center gap-2.5 md:gap-3 border-b border-slate-200/80 dark:border-white/[0.08] pb-3 md:pb-4">
                {story.source_logo_url ? (
                  <div className="w-8 h-8 md:w-10 md:h-10 rounded-full border border-slate-200 dark:border-white/15 p-0.5 overflow-hidden bg-slate-50 dark:bg-[#181B22] flex items-center justify-center shrink-0">
                    <Image
                      src={story.source_logo_url}
                      alt={story.source_name || "Publisher"}
                      width={38}
                      height={38}
                      className="w-full h-full object-contain rounded-full"
                      unoptimized
                    />
                  </div>
                ) : (
                  <div className="w-8 h-8 md:w-10 md:h-10 rounded-full bg-slate-100 dark:bg-[#1E222B] text-slate-700 dark:text-[#D5FF38] font-black text-xs md:text-sm flex items-center justify-center border border-slate-200 dark:border-white/10 shrink-0">
                    <Building className="w-4 h-4 md:w-5 md:h-5" />
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-black text-slate-900 dark:text-white truncate">
                    {story.source_name || "Tech News Partner"}
                  </p>
                  <p className="text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400 font-medium truncate">
                    Verified Publisher{publishedLabel ? ` • ${publishedLabel}` : ""}
                  </p>
                </div>
              </div>

              {/* Headline */}
              <h1 className="text-[17px] min-[400px]:text-[19px] sm:text-2xl md:text-3xl lg:text-[34px] font-black text-slate-900 dark:text-white tracking-tight leading-snug md:leading-[1.15]">
                {headline}
              </h1>

              {/* Briefing Summary (Desktop right column) */}
              {showDistinctSummary && (
                <p className="hidden md:block text-base text-slate-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                  {summaryText}
                </p>
              )}
            </div>

            {/* Original Source Action (Desktop bottom of right column) */}
            {safeSourceUrl && (
              <div className="hidden md:flex pt-4 border-t border-slate-200/80 dark:border-white/[0.08] items-center justify-between gap-4">
                <p className="text-xs text-slate-500 dark:text-neutral-400">
                  Original article published by{" "}
                  <strong className="text-slate-800 dark:text-white">
                    {story.source_name || "source publication"}
                  </strong>
                  .
                </p>
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center gap-2 px-6 py-2.5 rounded-full bg-[#D5FF38] hover:brightness-105 text-[#0D0F12] text-xs font-extrabold shadow-sm transition-all cursor-pointer shrink-0"
                >
                  <span>Read Original Source</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
              </div>
            )}
          </div>
        </div>

        {/* MOBILE ONLY: Comfortable Full-Width Summary & Thumb CTA Below Hero */}
        {(showDistinctSummary || safeSourceUrl) && (
          <div className="md:hidden space-y-4">
            {showDistinctSummary && (
              <p className="text-[15px] text-slate-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                {summaryText}
              </p>
            )}
            {safeSourceUrl && (
              <div className="space-y-2.5 pt-1">
                <a
                  href={safeSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full inline-flex items-center justify-center gap-2 px-6 py-3 rounded-full bg-[#D5FF38] hover:brightness-105 text-[#0D0F12] text-xs font-extrabold shadow-sm transition-all cursor-pointer"
                >
                  <span>Read Original Source</span>
                  <ExternalLink className="w-4 h-4" />
                </a>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400 text-center">
                  Original article published by{" "}
                  <strong className="text-slate-700 dark:text-neutral-200">
                    {story.source_name || "source publication"}
                  </strong>
                  .
                </p>
              </div>
            )}
          </div>
        )}

        {/* DOWNSIDE THE PICTURE: Full-Width Open Editorial Why It Matters (No Card Box) */}
        {whyItMattersText && (
          <section
            aria-label="Why it matters"
            className="w-full pt-6 md:pt-7 border-t border-slate-200/80 dark:border-white/[0.08] space-y-3"
          >
            <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-[#D5FF38] tracking-tight">
              Why it matters
            </h2>
            <FormattedBriefingBody content={whyItMattersText} />
          </section>
        )}
      </main>
    </div>
  );
}
