"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight } from "lucide-react";

export interface FeaturedCourseItem {
  id: string;
  title: string;
  description: string;
  href: string;
  gradientStyle: string;
  glowStyle: string;
  badgeText: string;
  motif: "python" | "java" | "linux" | "dsa" | "react";
}

export const FEATURED_COURSES: FeaturedCourseItem[] = [
  {
    id: "python",
    title: "Python Programming",
    description:
      "Master Python fundamentals, data structures, scripting, and real-world problem solving.",
    href: "/learning?q=Python",
    gradientStyle: "linear-gradient(135deg, #0C4A6E 0%, #1D4ED8 54%, #0F172A 100%)",
    glowStyle:
      "radial-gradient(circle at 80% 78%, rgba(250, 204, 21, 0.28), transparent 56%)",
    badgeText: "Python",
    motif: "python",
  },
  {
    id: "java",
    title: "Java Programming",
    description:
      "Build strong OOP foundations, collections, multithreading, and backend problem solving.",
    href: "/learning?q=Java",
    gradientStyle: "linear-gradient(135deg, #7C2D12 0%, #EA580C 48%, #1C1917 100%)",
    glowStyle:
      "radial-gradient(circle at 80% 24%, rgba(251, 146, 60, 0.34), transparent 56%)",
    badgeText: "Java",
    motif: "java",
  },
  {
    id: "linux",
    title: "Linux Fundamentals to Real Server Admin",
    description:
      "Go from your first Linux command to securing and running a real production server.",
    href: "/learning?q=Linux",
    gradientStyle: "linear-gradient(135deg, #3730A3 0%, #4F46E5 48%, #1E1B4B 100%)",
    glowStyle:
      "radial-gradient(circle at 80% 24%, rgba(165, 180, 252, 0.28), transparent 55%)",
    badgeText: "Linux",
    motif: "linux",
  },
  {
    id: "dsa",
    title: "DSA Complete Track",
    description:
      "Master arrays, trees, graphs, and dynamic programming patterns for tech interviews.",
    href: "/learning?q=DSA",
    gradientStyle: "linear-gradient(135deg, #7F1D1D 0%, #9F1239 48%, #18181B 100%)",
    glowStyle:
      "radial-gradient(circle at 78% 24%, rgba(251, 113, 133, 0.3), transparent 55%)",
    badgeText: "DSA",
    motif: "dsa",
  },
  {
    id: "react",
    title: "React JS",
    description: "A beginner friendly React journey for building modern interactive UIs.",
    href: "/learning?q=React",
    gradientStyle: "linear-gradient(135deg, #8A2C0F 0%, #86198F 48%, #2E1065 100%)",
    glowStyle:
      "radial-gradient(circle at 18% 22%, rgba(251, 146, 60, 0.36), transparent 54%)",
    badgeText: "React",
    motif: "react",
  },
];

/** Pure vector motif rendered inside each course card's gradient banner (no raster images). */
function CourseGradientMotif({ motif }: { motif: FeaturedCourseItem["motif"] }) {
  switch (motif) {
    case "python":
      return (
        <div className="relative z-10 flex items-center gap-2 select-none">
          <svg viewBox="0 0 24 24" className="w-8 h-8" aria-hidden="true">
            <path
              d="M11.9 2C8.4 2 6.6 3.5 6.6 5.5v2.2H12v.8H4.7C2.6 8.5 1 10.3 1 12.6s1.4 4 3.7 4h1.9v-2.7c0-2.1 1.7-3.9 3.9-3.9h5.4c1.8 0 3.3-1.5 3.3-3.3V5.5C19.1 3.5 15.5 2 11.9 2Zm-1.8 1.9c.6 0 1.1.5 1.1 1.1s-.5 1.1-1.1 1.1-1.1-.5-1.1-1.1.5-1.1 1.1-1.1Z"
              fill="#60A5FA"
            />
            <path
              d="M12.1 22c3.5 0 5.3-1.5 5.3-3.5v-2.2H12v-.8h7.3c2 0 3.7-1.8 3.7-4.1s-1.4-4-3.7-4h-1.9v2.7c0 2.1-1.7 3.9-3.9 3.9H8.1c-1.8 0-3.3 1.5-3.3 3.3v1.2c0 2 3.7 3.5 7.3 3.5Zm1.8-1.9c-.6 0-1.1-.5-1.1-1.1s.5-1.1 1.1-1.1 1.1.5 1.1 1.1-.5 1.1-1.1 1.1Z"
              fill="#FACC15"
            />
          </svg>
          <span className="text-lg font-extrabold tracking-tight text-white">Python</span>
        </div>
      );
    case "java":
      return (
        <div className="relative z-10 flex items-center gap-2 select-none">
          <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
            <path
              d="M14 5c2.2 2.2-1.8 4.4 0 6.5M20 4c2.4 2.4-2 4.6 0 7"
              fill="none"
              stroke="#FED7AA"
              strokeWidth="2"
              strokeLinecap="round"
            />
            <path
              d="M8 14h16v6.5a7.5 7.5 0 0 1-7.5 7.5h-1A7.5 7.5 0 0 1 8 20.5V14Z"
              fill="#FFFFFF"
              fillOpacity="0.92"
            />
            <path
              d="M24 15.5h2.4a2.8 2.8 0 0 1 0 5.6H24"
              fill="none"
              stroke="#FED7AA"
              strokeWidth="2.1"
              strokeLinecap="round"
            />
            <line
              x1="6.5"
              y1="30.5"
              x2="26.5"
              y2="30.5"
              stroke="#FDBA74"
              strokeWidth="2.2"
              strokeLinecap="round"
            />
          </svg>
          <span className="text-xl font-black tracking-tight text-white">Java</span>
        </div>
      );
    case "linux":
      return (
        <div className="relative z-10 flex items-center gap-2.5 select-none">
          <span className="inline-flex items-center justify-center px-2.5 py-1 rounded-lg bg-white/15 border border-white/25 font-mono text-sm font-bold text-indigo-100">
            $_
          </span>
          <span className="text-xl font-serif tracking-tight text-white/95">Linux</span>
        </div>
      );
    case "dsa":
      return (
        <div className="relative z-10 flex items-center gap-2.5 select-none">
          <svg viewBox="0 0 40 36" className="w-9 h-8" aria-hidden="true">
            <line x1="20" y1="7" x2="9" y2="25" stroke="#FDA4AF" strokeWidth="2" />
            <line x1="20" y1="7" x2="31" y2="25" stroke="#FDA4AF" strokeWidth="2" />
            <line x1="9" y1="25" x2="31" y2="25" stroke="#FB7185" strokeWidth="1.5" strokeDasharray="3 2" />
            <circle cx="20" cy="7" r="4.5" fill="#FFF1F2" />
            <circle cx="9" cy="25" r="4" fill="#FB7185" />
            <circle cx="31" cy="25" r="4" fill="#FB7185" />
          </svg>
          <span className="text-lg font-black tracking-wide text-white">DSA</span>
        </div>
      );
    case "react":
      return (
        <div className="relative z-10 flex items-center gap-2 select-none">
          <svg viewBox="0 0 48 44" className="w-10 h-9" aria-hidden="true">
            <circle cx="24" cy="22" r="4" fill="#F472B6" />
            <g fill="none" stroke="#F472B6" strokeWidth="2">
              <ellipse cx="24" cy="22" rx="19" ry="7.2" />
              <ellipse cx="24" cy="22" rx="19" ry="7.2" transform="rotate(60 24 22)" />
              <ellipse cx="24" cy="22" rx="19" ry="7.2" transform="rotate(120 24 22)" />
            </g>
          </svg>
          <span className="text-lg font-extrabold tracking-tight text-white">React</span>
        </div>
      );
  }
}

/** Gradient-banner horizontal course strip positioned below the main dashboard cards. */
export default function FeaturedCoursesStrip() {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);

  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 8);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 8);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [updateScrollButtons]);

  const scrollByOffset = (delta: number) => {
    scrollContainerRef.current?.scrollBy({ left: delta, behavior: "smooth" });
  };

  return (
    <section className="w-full pt-1" aria-label="Featured Courses">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white tracking-tight">
          Courses
        </h3>
        <Link
          href="/learning"
          className="inline-flex items-center gap-0.5 text-xs font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-[#D5FF38] transition-colors"
        >
          <span>Explore All</span>
          <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
        </Link>
      </div>

      <div className="relative">
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => scrollByOffset(-288)}
            aria-label="Scroll courses left"
            className="hidden sm:flex absolute left-1.5 top-[68px] -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 backdrop-blur-xs items-center justify-center shadow-md transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
        )}

        <div
          ref={scrollContainerRef}
          className="flex items-stretch gap-3 sm:gap-3.5 overflow-x-auto pb-1 no-scrollbar scroll-smooth -mx-3.5 px-3.5 sm:mx-0 sm:px-0"
          style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
        >
          {FEATURED_COURSES.map((course) => (
            <Link
              key={course.id}
              href={course.href}
              className="group w-[238px] sm:w-[260px] lg:w-[266px] shrink-0 rounded-[18px] sm:rounded-[20px] bg-white dark:bg-[#141519] border border-slate-200/90 dark:border-[#262830] hover:border-slate-300 dark:hover:border-white/20 p-2.5 flex flex-col transition-colors"
            >
              {/* Gradient Banner replacing thumbnail image */}
              <div
                className="relative h-[108px] sm:h-[116px] w-full rounded-[12px] overflow-hidden flex items-center justify-center shrink-0"
                style={{ background: course.gradientStyle }}
              >
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none"
                  style={{ background: course.glowStyle }}
                />
                {/* Crisp low-contrast geometric grid accent */}
                <div
                  aria-hidden="true"
                  className="absolute inset-0 pointer-events-none opacity-[0.09]"
                  style={{
                    backgroundImage:
                      "linear-gradient(to right, rgba(255,255,255,0.6) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.6) 1px, transparent 1px)",
                    backgroundSize: "22px 22px",
                  }}
                />
                <CourseGradientMotif motif={course.motif} />
              </div>

              {/* Body Copy */}
              <div className="px-1.5 pt-3 pb-1 flex-1 flex flex-col">
                <h4 className="text-[14px] sm:text-[15px] font-bold text-slate-900 dark:text-white leading-[1.3] line-clamp-2">
                  {course.title}
                </h4>

                <p className="mt-1.5 text-[12px] sm:text-[12.5px] text-slate-600 dark:text-neutral-400 leading-[1.45] line-clamp-2">
                  {course.description}
                </p>

                <div className="mt-auto pt-3.5 inline-flex items-center gap-1.5 text-[12.5px] font-bold text-indigo-600 dark:text-[#D5FF38]">
                  <span>Start course</span>
                  <ArrowRight
                    className="w-3.5 h-3.5 transition-transform duration-200 group-hover:translate-x-1"
                    aria-hidden="true"
                  />
                </div>
              </div>
            </Link>
          ))}
        </div>

        {canScrollRight && (
          <button
            type="button"
            onClick={() => scrollByOffset(288)}
            aria-label="Scroll courses right"
            className="hidden sm:flex absolute right-1.5 top-[68px] -translate-y-1/2 z-10 w-8 h-8 rounded-full bg-black/65 hover:bg-black/85 text-white border border-white/15 backdrop-blur-xs items-center justify-center shadow-md transition-colors cursor-pointer"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        )}
      </div>
    </section>
  );
}
