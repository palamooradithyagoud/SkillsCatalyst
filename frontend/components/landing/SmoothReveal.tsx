"use client";

import React from "react";
import { motion, useReducedMotion } from "framer-motion";

/** Exponential ease-out curve for fluid, decelerating scroll reveals. */
export const SMOOTH_EASE = [0.22, 1, 0.36, 1] as const;

export const SMOOTH_VIEWPORT = {
  once: true,
  amount: 0.16,
} as const;

interface SmoothRevealProps {
  children: React.ReactNode;
  className?: string;
  delay?: number;
  duration?: number;
  y?: number;
  x?: number;
  scale?: number;
  amount?: number;
  once?: boolean;
}

/**
 * Scroll-triggered reveal wrapper using compositor-friendly transforms,
 * exponential ease-out timing, and reduced-motion accessibility fallback.
 */
export default function SmoothReveal({
  children,
  className = "",
  delay = 0,
  duration = 0.72,
  y = 26,
  x = 0,
  scale = 1,
  amount = 0.16,
  once = true,
}: SmoothRevealProps) {
  const shouldReduceMotion = useReducedMotion();

  if (shouldReduceMotion) {
    return <div className={className}>{children}</div>;
  }

  return (
    <motion.div
      initial={{ opacity: 0, y, x, scale }}
      whileInView={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      viewport={{ once, amount }}
      transition={{ duration, delay, ease: SMOOTH_EASE }}
      className={className}
    >
      {children}
    </motion.div>
  );
}
