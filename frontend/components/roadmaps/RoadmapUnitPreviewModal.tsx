"use client";

import React, { useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import type {
  RoadmapLessonGroup,
  RoadmapLessonItem,
} from "@/data/roadmaps/lessonsCatalog";
import { SMOOTH_EASE } from "@/components/landing/SmoothReveal";
import AiDesignStudioAnimation from "./AiDesignStudioAnimation";

export interface RoadmapUnitModalNode {
  lesson: RoadmapLessonItem;
  group: RoadmapLessonGroup;
  accentHex: string;
  badgeTextDark: boolean;
}

interface RoadmapUnitPreviewModalProps {
  selectedNode: RoadmapUnitModalNode | null;
  emptyLessonMessage: string;
  onClose: () => void;
}

export default function RoadmapUnitPreviewModal({
  selectedNode,
  emptyLessonMessage,
  onClose,
}: RoadmapUnitPreviewModalProps) {
  const shouldReduceMotion = useReducedMotion();
  const [activeSubIdx, setActiveSubIdx] = useState<number | null>(null);

  const handleClose = () => {
    setActiveSubIdx(null);
    onClose();
  };

  const modalContent = (
    <AnimatePresence>
      {selectedNode && (
        <motion.div
          key={`unit-modal-${selectedNode.lesson.number}`}
          initial={shouldReduceMotion ? false : { opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={shouldReduceMotion ? undefined : { opacity: 0 }}
          transition={{ duration: 0.22 }}
          onClick={handleClose}
          className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-5 md:p-6"
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-preview-title"
        >
          <motion.div
            initial={shouldReduceMotion ? false : { opacity: 0, y: 24, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={shouldReduceMotion ? undefined : { opacity: 0, y: 18, scale: 0.97 }}
            transition={{ duration: 0.34, ease: SMOOTH_EASE }}
            onClick={(e) => e.stopPropagation()}
            className={`w-full max-h-[90dvh] rounded-t-[26px] sm:rounded-[24px] bg-white dark:bg-[#14171D] border border-slate-200 dark:border-white/[0.1] shadow-2xl flex flex-col overflow-hidden ${
              selectedNode.lesson.subLessons?.length
                ? "sm:max-w-[540px] md:max-w-[740px]"
                : "sm:max-w-md"
            }`}
          >
            {/* Header matching Reference Image 3 */}
            <div className="px-5 md:px-6 pt-3.5 sm:pt-4 md:pt-5 pb-3 md:pb-3.5 border-b border-slate-200/80 dark:border-white/[0.08] flex items-start justify-between gap-3 shrink-0">
              <div className="min-w-0 space-y-1">
                <span
                  style={{ backgroundColor: selectedNode.accentHex }}
                  className={`inline-flex items-center px-2.5 py-0.5 rounded-md text-[10.5px] font-black uppercase tracking-[0.07em] ${
                    selectedNode.badgeTextDark ? "text-[#0D0F12]" : "text-white"
                  }`}
                >
                  {selectedNode.lesson.partLabel ?? selectedNode.group.rangeLabel}
                </span>

                <h3
                  id="lesson-preview-title"
                  className="text-[20px] sm:text-[24px] md:text-[26px] font-black text-slate-900 dark:text-white tracking-tight leading-[1.12]"
                >
                  {selectedNode.lesson.title}
                </h3>
              </div>

              <button
                type="button"
                onClick={handleClose}
                aria-label="Close lesson preview"
                className="w-8 h-8 md:w-9 md:h-9 rounded-xl border border-slate-200 dark:border-white/[0.12] bg-slate-50 dark:bg-white/[0.05] text-slate-500 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-colors flex items-center justify-center cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Responsive Modal Body: Single Column on Mobile, Balanced Two-Column on Desktop */}
            {selectedNode.lesson.subLessons?.length ? (
              <>
                <div className="flex-1 overflow-y-auto px-5 md:px-6 py-3 sm:py-4 md:py-5">
                  <div className="grid grid-cols-1 md:grid-cols-[1.05fr_1fr] gap-3.5 sm:gap-4 md:gap-7 md:items-center">
                    {/* Left Column (Summary + Coded Studio Preview Box) */}
                    <div className="space-y-3 sm:space-y-4">
                      {selectedNode.lesson.summary && (
                        <p className="text-[12.5px] sm:text-[14px] text-slate-600 dark:text-neutral-300 leading-snug sm:leading-relaxed font-medium">
                          {selectedNode.lesson.summary}
                        </p>
                      )}

                      {selectedNode.lesson.previewAnimation === "ai-design-studio" && (
                        <div
                          className="rounded-2xl border p-2.5 sm:p-4 transition-colors"
                          style={{
                            borderColor: `${selectedNode.accentHex}70`,
                            backgroundColor: `${selectedNode.accentHex}12`,
                          }}
                        >
                          <AiDesignStudioAnimation activeStepOverride={activeSubIdx} />
                        </div>
                      )}
                    </div>

                    {/* Right Column (8 Lessons List) */}
                    <div className="space-y-2 md:space-y-2.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                        {selectedNode.lesson.subLessons.length} Lessons in this unit
                      </div>

                      <div className="space-y-1 md:space-y-1.5">
                        {selectedNode.lesson.subLessons.map((sub, idx) => {
                          const isActive = activeSubIdx === idx;
                          const lessonHref = selectedNode.lesson.learnBaseHref
                            ? `${selectedNode.lesson.learnBaseHref}?unit=${selectedNode.lesson.number}&lesson=${encodeURIComponent(sub.code)}`
                            : null;

                          const badgeEl = (
                            <span
                              className={`min-w-[34px] px-1.5 py-0.5 rounded-md border text-[11px] font-extrabold text-center tabular-nums shrink-0 transition-colors ${
                                isActive
                                  ? "bg-[#5B4DFF] border-[#5B4DFF] text-white dark:bg-[#D5FF38] dark:border-[#D5FF38] dark:text-[#0D0F12]"
                                  : "bg-slate-50 dark:bg-white/[0.06] border-slate-200 dark:border-white/[0.12] text-slate-700 dark:text-neutral-300"
                              }`}
                            >
                              {sub.code}
                            </span>
                          );

                          const labelEl = (
                            <span className="text-[13px] sm:text-[14px] font-semibold underline decoration-slate-300 dark:decoration-white/25 underline-offset-3 group-hover:text-[#5B4DFF] dark:group-hover:text-[#D5FF38] transition-colors">
                              {sub.title}
                            </span>
                          );

                          if (lessonHref) {
                            return (
                              <Link
                                key={sub.code}
                                href={lessonHref}
                                onMouseEnter={() => setActiveSubIdx(idx)}
                                onMouseLeave={() => setActiveSubIdx(null)}
                                className="w-full flex items-center gap-2.5 text-left group py-0.5 rounded-lg transition-colors text-slate-800 dark:text-neutral-100"
                              >
                                {badgeEl}
                                {labelEl}
                              </Link>
                            );
                          }

                          return (
                            <button
                              key={sub.code}
                              type="button"
                              onClick={() =>
                                setActiveSubIdx((prev) => (prev === idx ? null : idx))
                              }
                              className={`w-full flex items-center gap-2.5 text-left group py-0.5 rounded-lg transition-colors cursor-pointer ${
                                isActive
                                  ? "text-[#5B4DFF] dark:text-[#D5FF38]"
                                  : "text-slate-800 dark:text-neutral-100"
                              }`}
                            >
                              {badgeEl}
                              {labelEl}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Pinned Acid-Lime CTA Button */}
                {selectedNode.lesson.ctaLabel && (
                  <div className="px-5 md:px-6 py-3 md:py-3.5 border-t border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-[#14171D] shrink-0">
                    <Link
                      href={
                        selectedNode.lesson.learnBaseHref
                          ? `${selectedNode.lesson.learnBaseHref}?unit=${selectedNode.lesson.number}&lesson=${encodeURIComponent(
                              selectedNode.lesson.subLessons[activeSubIdx ?? 0]?.code ?? "1.1"
                            )}`
                          : selectedNode.lesson.learningQuery
                            ? `/learning?q=${encodeURIComponent(selectedNode.lesson.learningQuery)}`
                            : "/learning"
                      }
                      className="w-full sm:w-auto inline-flex items-center justify-center px-6 py-2.5 rounded-xl bg-[#D5FF38] hover:bg-[#c8f232] text-[#0D0F12] font-black text-sm tracking-tight shadow-sm active:scale-[0.98] transition-all cursor-pointer"
                    >
                      {selectedNode.lesson.ctaLabel}
                    </Link>
                  </div>
                )}
              </>
            ) : (
              <div className="px-5 py-5">
                <p className="text-xs sm:text-sm text-slate-600 dark:text-neutral-300 leading-relaxed">
                  {emptyLessonMessage}
                </p>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );

  if (typeof document === "undefined") {
    return null;
  }

  return createPortal(modalContent, document.body);
}
