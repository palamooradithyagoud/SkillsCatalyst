"use client";

import React, { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check } from "lucide-react";

const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

interface StudioVariant {
  id: number;
  accentHex: string;
  badgeTextDark?: boolean;
}

const STUDIO_VARIANTS: readonly StudioVariant[] = [
  { id: 0, accentHex: "#D5FF38", badgeTextDark: true },
  { id: 1, accentHex: "#5B4DFF" },
  { id: 2, accentHex: "#FACC15", badgeTextDark: true },
];

/**
 * Coded animated studio wireframe inspired by Reference Image 2:
 * rounded obsidian window, 3 top chrome dots (white, #D5FF38, muted),
 * curved sidebar divider with 4 vertical tool tiles, and 3 dashed canvas frames
 * that populate sequentially as the AI studio cycles through brief variants.
 */
export default function AiDesignStudioAnimation({
  activeStepOverride,
}: {
  activeStepOverride?: number | null;
}) {
  const shouldReduceMotion = useReducedMotion();
  // Cycle steps: 0 = frame 1 active, 1 = frame 2 active, 2 = frame 3 active, 3 = all ready hold
  const [cycleStep, setCycleStep] = useState(0);

  useEffect(() => {
    if (shouldReduceMotion || typeof activeStepOverride === "number") return;
    const id = window.setInterval(() => {
      setCycleStep((prev) => (prev + 1) % 4);
    }, 1450);
    return () => clearInterval(id);
  }, [shouldReduceMotion, activeStepOverride]);

  const effectiveStep = shouldReduceMotion
    ? 3
    : typeof activeStepOverride === "number"
      ? activeStepOverride % 3
      : cycleStep;

  const activeToolIdx = effectiveStep % 4;

  return (
    <div
      aria-hidden="true"
      className="w-full max-w-[330px] mx-auto select-none"
    >
      {/* Outer Studio Window Shell (matching Reference Image 2) */}
      <div className="relative rounded-[18px] bg-[#0A0B0E] p-[3px] border-[1.75px] border-white/90 shadow-[0_14px_34px_rgba(0,0,0,0.45)] overflow-hidden">
        <div className="rounded-[14px] bg-[#07080B] overflow-hidden">
          {/* Top Window Bar: White dot, Acid-Lime (#D5FF38) dot, Gray dot */}
          <div className="flex items-center justify-between px-3.5 py-2.5 border-b-[1.5px] border-white/85">
            <div className="flex items-center gap-1.5">
              <motion.span
                animate={
                  shouldReduceMotion
                    ? undefined
                    : { opacity: activeToolIdx === 0 ? 1 : 0.72 }
                }
                className="w-2.5 h-2.5 rounded-full bg-white"
              />
              <motion.span
                animate={
                  shouldReduceMotion
                    ? undefined
                    : {
                        scale: [1, 1.18, 1],
                        boxShadow: [
                          "0 0 0px rgba(213,255,56,0)",
                          "0 0 8px rgba(213,255,56,0.7)",
                          "0 0 0px rgba(213,255,56,0)",
                        ],
                      }
                }
                transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
                className="w-2.5 h-2.5 rounded-full bg-[#D5FF38]"
              />
              <span className="w-2.5 h-2.5 rounded-full bg-[#71717A]" />
            </div>

            {/* Subtle active generation progress pill in chrome */}
            <div className="flex items-center gap-1.5">
              <span
                className="w-1.5 h-1.5 rounded-full transition-colors duration-300"
                style={{
                  backgroundColor:
                    effectiveStep === 3 ? "#10B981" : "#D5FF38",
                }}
              />
              <span className="h-1.5 w-11 rounded-full bg-white/12 overflow-hidden block relative">
                <motion.span
                  className="absolute inset-y-0 left-0 rounded-full bg-[#D5FF38]"
                  animate={{
                    width:
                      effectiveStep === 0
                        ? "34%"
                        : effectiveStep === 1
                          ? "66%"
                          : "100%",
                  }}
                  transition={{ duration: 0.45, ease: SMOOTH_EASE }}
                />
              </span>
            </div>
          </div>

          {/* Body: Left 4-Tile Tool Rail + Curved Divider + 3 Dashed Canvas Frames */}
          <div className="grid grid-cols-[42px_1fr] min-h-[112px] sm:min-h-[120px]">
            {/* Left Vertical 4-Tile Tool Bar */}
            <div className="flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 bg-[#07080B]">
              {[0, 1, 2, 3].map((tileIdx) => {
                const isTileActive = tileIdx === activeToolIdx;
                return (
                  <motion.div
                    key={tileIdx}
                    animate={{
                      backgroundColor: isTileActive ? "#D5FF38" : "#5F636B",
                      scale: isTileActive && !shouldReduceMotion ? 1.08 : 1,
                    }}
                    transition={{ duration: 0.35, ease: SMOOTH_EASE }}
                    className="w-[19px] h-[19px] rounded-[5px] flex items-center justify-center"
                  >
                    {isTileActive && (
                      <motion.span
                        layoutId="studioActiveToolDot"
                        className="w-1.5 h-1.5 rounded-full bg-[#07080B]"
                        transition={{ type: "spring", stiffness: 360, damping: 28 }}
                      />
                    )}
                  </motion.div>
                );
              })}
            </div>

            {/* Right Main Studio Canvas with signature top-left curved border */}
            <div className="relative rounded-tl-[16px] border-t-[1.5px] border-l-[1.5px] border-white/85 bg-[#090B0E] p-3 sm:p-3.5 flex items-center justify-center">
              <div className="grid grid-cols-3 gap-2.5 sm:gap-3 w-full">
                {STUDIO_VARIANTS.map((variant, idx) => {
                  const isPopulated =
                    shouldReduceMotion || effectiveStep === 3 || idx <= effectiveStep;
                  const isScanning =
                    !shouldReduceMotion && effectiveStep < 3 && idx === effectiveStep;
                  const isCompleted =
                    shouldReduceMotion || effectiveStep === 3 || idx < effectiveStep;

                  return (
                    <div key={variant.id} className="relative">
                      {/* Check badge floating cleanly on top-right corner */}
                      <motion.span
                        initial={false}
                        animate={{
                          opacity: isCompleted ? 1 : 0,
                          scale: isCompleted ? 1 : 0.4,
                        }}
                        transition={{ duration: 0.28, ease: SMOOTH_EASE }}
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-[#10B981] border border-[#090B0E] flex items-center justify-center z-20 pointer-events-none shadow-sm"
                      >
                        <Check className="w-2.5 h-2.5 text-white stroke-[3]" />
                      </motion.span>

                      <motion.div
                        animate={{
                          borderColor: isScanning
                            ? variant.accentHex
                            : isPopulated
                              ? "rgba(255,255,255,0.9)"
                              : "rgba(255,255,255,0.45)",
                          y: isScanning && !shouldReduceMotion ? -2 : 0,
                        }}
                        transition={{ duration: 0.35, ease: SMOOTH_EASE }}
                        className="relative aspect-[1/1.02] rounded-[11px] border-[1.75px] border-dashed bg-[#0D1016] p-1.5 sm:p-2 flex flex-col justify-between overflow-hidden"
                      >
                        {/* Scanning beam inside active frame */}
                        {isScanning && (
                          <motion.div
                            initial={{ top: "-20%" }}
                            animate={{ top: "110%" }}
                            transition={{
                              duration: 1.05,
                              repeat: Infinity,
                              ease: "easeInOut",
                            }}
                            style={{ backgroundColor: variant.accentHex }}
                            className="absolute inset-x-0 h-[2px] opacity-85 blur-[0.5px] pointer-events-none z-10"
                          />
                        )}

                        {/* Generated UI Wireframe Inside Dashed Frame */}
                        <motion.div
                          initial={false}
                          animate={{
                            opacity: isPopulated ? 1 : 0.14,
                            scale: isPopulated ? 1 : 0.9,
                            y: isPopulated ? 0 : 4,
                          }}
                          transition={{ duration: 0.42, ease: SMOOTH_EASE }}
                          className="w-full h-full flex flex-col justify-between gap-1.5"
                        >
                          <div
                            className="w-full flex-1 rounded-[6px] opacity-90"
                            style={{ backgroundColor: variant.accentHex }}
                          />
                          <div className="space-y-1 px-0.5">
                            <div
                              className="h-1.5 rounded-full transition-all"
                              style={{
                                width: idx === 1 ? "78%" : "68%",
                                backgroundColor: isCompleted
                                  ? "rgba(255,255,255,0.85)"
                                  : "rgba(255,255,255,0.45)",
                              }}
                            />
                            <div className="h-1 w-1/2 rounded-full bg-white/25" />
                          </div>
                        </motion.div>
                      </motion.div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
