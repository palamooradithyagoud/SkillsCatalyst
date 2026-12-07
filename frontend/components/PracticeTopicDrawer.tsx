"use client";

import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { X, ExternalLink, Check, BookOpen, Clock, Zap, ChevronLeft } from "lucide-react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { SMOOTH_EASE } from "@/components/landing/SmoothReveal";
import {
  COMMON_PREREQS,
  TOPIC_DATASET,
  type LeetCodeProblem,
  type PracticeTopicData,
  type Prerequisite,
} from "@/data/practice/topicProblems";

export type { LeetCodeProblem, PracticeTopicData, Prerequisite };

// Helper to construct exact YouTube Solution video search URL for any problem
function getYoutubeSolutionUrl(p: LeetCodeProblem): string {
  const query = `LeetCode ${p.number} ${p.title} NeetCode solution`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`;
}

interface PracticeTopicDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  topicName: string;
  solvedSet: Record<number, boolean>;
  onToggleSolved: (id: number, details?: { title: string; difficulty: string; pattern: string }) => void;
}

export default function PracticeTopicDrawer({
  isOpen,
  onClose,
  topicName,
  solvedSet,
  onToggleSolved,
}: PracticeTopicDrawerProps) {
  const [mounted, setMounted] = useState(false);
  const drawerScrollRef = useRef<HTMLDivElement>(null);
  const shouldReduceMotion = useReducedMotion();

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen || !mounted) return null;

  const keyLower = topicName.toLowerCase();
  const data = TOPIC_DATASET[keyLower] || {
    definition: `${topicName} pattern fundamentals, optimal time and space complexity strategy for data structure problems.`,
    timeComplexity: "O(N)",
    spaceComplexity: "O(1)",
    masterclassVideoUrl: `https://www.youtube.com/results?search_query=${encodeURIComponent(`${topicName} DSA tutorial NeetCode`)}`,
    prerequisites: COMMON_PREREQS,
    problems: [
      { id: 1, number: 1, title: `${topicName} Problem 1`, url: `https://leetcode.com/problemset/all/?search=${encodeURIComponent(topicName)}`, difficulty: "Easy", pattern: topicName },
      { id: 2, number: 2, title: `${topicName} Intermediate Challenge`, url: `https://leetcode.com/problemset/all/?search=${encodeURIComponent(topicName)}`, difficulty: "Medium", pattern: topicName },
      { id: 3, number: 3, title: `${topicName} Advanced Hard Target`, url: `https://leetcode.com/problemset/all/?search=${encodeURIComponent(topicName)}`, difficulty: "Hard", pattern: topicName },
    ],
  };

  const solvedCount = data.problems.filter((p) => solvedSet[p.id]).length;

  const toggleSolved = (p: any) => {
    onToggleSolved(p.id, { title: p.title, difficulty: p.difficulty, pattern: p.pattern });
  };

  const portalContent = (
    <AnimatePresence>
      <div className="fixed inset-0 z-[9999] overflow-hidden flex justify-end select-none">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity z-[10000]"
        />

        <motion.div
          initial={{ x: "100%" }}
          animate={{ x: 0 }}
          exit={{ x: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 300 }}
          className="relative w-full max-w-4xl xl:max-w-5xl bg-white dark:bg-[#18191F] border-l border-slate-200 dark:border-[#24271F] text-slate-900 dark:text-white shadow-2xl h-full flex flex-col z-[10001] overflow-hidden transition-colors"
        >
          <div className="p-4 sm:p-6 pb-4 border-b border-slate-100 dark:border-[#24271F] bg-slate-50 dark:bg-[#121318] flex items-center justify-between gap-3 shrink-0">
            <div className="flex items-center gap-2.5">
              <button
                onClick={onClose}
                className="px-3 py-1.5 bg-slate-100 dark:bg-[#18191F] hover:bg-slate-200 dark:hover:bg-[#24271F] border border-slate-200 dark:border-[#24271F] text-slate-800 dark:text-neutral-200 rounded-xl text-xs font-black transition-colors flex items-center gap-1 cursor-pointer shadow-none active:scale-95"
              >
                <ChevronLeft className="w-4 h-4 text-slate-700 dark:text-neutral-300" />
                <span>Back</span>
              </button>
              <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400 hidden sm:inline">Foundation Concept &amp; Problem Bank</span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs font-bold text-slate-800 dark:text-[#D5FF38] bg-slate-100 dark:bg-[#18191F] border border-slate-200 dark:border-[#24271F] px-3.5 py-1 rounded-full">
                Solved: <span className="font-extrabold text-slate-900 dark:text-white">({solvedCount} / {data.problems.length})</span>
              </span>
              <button
                onClick={onClose}
                className="p-2 rounded-xl text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white hover:bg-slate-200/80 dark:hover:bg-[#18191F] border border-slate-200/80 dark:border-[#24271F] transition-colors cursor-pointer active:scale-95"
                aria-label="Close drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          <div ref={drawerScrollRef} className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8 space-y-8 pb-28 sm:pb-8">
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
                  {topicName}
                </h2>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 font-medium mt-1">
                  Master Pattern Overview &amp; Curated Practice Questions
                </p>
              </div>

              <div className="p-4 sm:p-5 rounded-2xl bg-slate-50 dark:bg-[#121318] border border-slate-200/80 dark:border-[#24271F] space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-500 dark:text-neutral-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-slate-700 dark:text-[#D5FF38]" /> Pattern Definition
                  </span>
                  <div className="flex items-center gap-2 text-xs font-mono font-bold">
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-[#18191F] text-slate-800 dark:text-neutral-200 border border-slate-200 dark:border-[#24271F]">
                      Time: {data.timeComplexity}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-lg bg-slate-100 dark:bg-[#18191F] text-slate-800 dark:text-neutral-200 border border-slate-200 dark:border-[#24271F]">
                      Space: {data.spaceComplexity}
                    </span>
                  </div>
                </div>
                <p className="text-xs sm:text-sm text-slate-700 dark:text-neutral-200 leading-relaxed font-medium">
                  {data.definition}
                </p>
              </div>

              {data.prerequisites && data.prerequisites.length > 0 && (
                <div className="space-y-2">
                  <span className="text-[10px] font-black uppercase tracking-wider text-slate-400 dark:text-neutral-400 flex items-center gap-1.5">
                    <Zap className="w-3.5 h-3.5 text-amber-500" /> Prerequisite Skills
                  </span>
                  <div className="flex flex-wrap gap-2.5">
                    {data.prerequisites.map((pr: any, pIdx: number) => (
                      <div
                        key={pIdx}
                        className="px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-[#121318] border border-slate-200 dark:border-[#24271F] text-xs font-semibold text-slate-800 dark:text-white flex items-center gap-2"
                      >
                        <span className="w-1.5 h-1.5 rounded-full bg-[#D5FF38]" />
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white leading-none">{pr.title}</div>
                          <div className="text-[10px] text-slate-500 dark:text-neutral-400 font-medium mt-0.5">{pr.subtitle}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-[#24271F] pb-3">
                <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white flex items-center gap-2">
                  <span>Curated Practice Problems</span>
                  <span className="text-xs font-extrabold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-[#121318] text-slate-700 dark:text-neutral-300 border border-slate-200 dark:border-[#24271F]">
                    {data.problems.length} Questions
                  </span>
                </h3>
              </div>

              <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-[#24271F] shadow-none">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="bg-slate-100 dark:bg-[#121318] border-b border-slate-200 dark:border-[#24271F] text-slate-600 dark:text-neutral-400 font-extrabold uppercase text-[10px] tracking-wider">
                      <th className="p-3.5 pl-4">#</th>
                      <th className="p-3.5">Title</th>
                      <th className="p-3.5">Difficulty</th>
                      <th className="p-3.5">Solution Video</th>
                      <th className="p-3.5 pr-4 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-[#24271F] bg-white dark:bg-[#18191F]">
                    {data.problems.map((p: any, pIdx: number) => {
                      const isDone = !!solvedSet[p.id];

                      return (
                        <motion.tr
                          key={p.id}
                          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
                          whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.08, root: drawerScrollRef }}
                          transition={{
                            duration: shouldReduceMotion ? 0 : 0.4,
                            delay: shouldReduceMotion ? 0 : (pIdx % 6) * 0.028,
                            ease: SMOOTH_EASE,
                          }}
                          className="hover:bg-slate-50/80 dark:hover:bg-[#121318]/60 transition-colors"
                        >
                          <td className="p-3.5 pl-4 font-mono font-bold text-slate-400 dark:text-neutral-500">{p.number}</td>
                          <td className="p-3.5 font-bold text-slate-900 dark:text-white">
                            <a
                              href={p.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="hover:text-black dark:hover:text-[#D5FF38] hover:underline flex items-center gap-1.5"
                            >
                              <span>{p.title}</span>
                              <ExternalLink className="w-3 h-3 text-slate-400 dark:text-neutral-500" />
                            </a>
                          </td>
                          <td className="p-3.5">
                            <span
                              className={`text-xs font-bold ${
                                p.difficulty === "Easy"
                                  ? "text-emerald-600 dark:text-emerald-400"
                                  : p.difficulty === "Medium"
                                  ? "text-amber-600 dark:text-amber-400"
                                  : "text-rose-600 dark:text-rose-400"
                              }`}
                            >
                              {p.difficulty}
                            </span>
                          </td>
                          <td className="p-3.5">
                            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-black bg-slate-100 dark:bg-[#121318] text-slate-500 dark:text-neutral-400 border border-slate-200/80 dark:border-[#24271F] shadow-none select-none">
                              <Clock className="w-3 h-3 text-slate-400 dark:text-neutral-400" />
                              <span>Upcoming</span>
                            </span>
                          </td>
                          <td className="p-3.5 pr-4 text-right">
                            <button
                              onClick={() => toggleSolved(p)}
                              aria-label={isDone ? "Mark unsolved" : "Mark solved"}
                              className={`w-6 h-6 rounded-lg border inline-flex items-center justify-center transition-all cursor-pointer ${
                                isDone
                                  ? "bg-[#D5FF38] border-[#D5FF38] text-black font-black shadow-none"
                                  : "border-slate-300 dark:border-[#24271F] bg-white dark:bg-[#121318] text-transparent hover:border-[#D5FF38]"
                              }`}
                            >
                              {isDone && <Check className="w-3.5 h-3.5 stroke-[3] text-black" />}
                            </button>
                          </td>
                        </motion.tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );

  return createPortal(portalContent, document.body);
}
