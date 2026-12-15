"use client";

import React, { useEffect, useRef } from "react";
import { useReducedMotion } from "framer-motion";

interface DreamcoreButterflyProps {
  /** Card element that scopes interactive cursor-follow motion strictly to the banner. */
  containerRef?: React.RefObject<HTMLElement | null>;
}

/**
 * Animated Dreamcore Morpho butterfly matching the Framer reference geometry,
 * pastel lavender/ice-blue palette, pink ambient glow, -25deg angle, and harmonic
 * 3D wing-flap + floating motion. When hovered inside `containerRef`, the
 * butterfly smoothly flies toward the cursor clamped strictly inside the card.
 */
export default function DreamcoreButterfly({
  containerRef,
}: DreamcoreButterflyProps) {
  const prefersReducedMotion = useReducedMotion();
  const anchorRef = useRef<HTMLDivElement>(null);
  const flightRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const foreLeftRef = useRef<SVGGElement>(null);
  const foreRightRef = useRef<SVGGElement>(null);
  const hindLeftRef = useRef<SVGGElement>(null);
  const hindRightRef = useRef<SVGGElement>(null);
  const antLeftRef = useRef<SVGGElement>(null);
  const antRightRef = useRef<SVGGElement>(null);

  const cursorTargetRef = useRef({ x: 0, y: 0, active: false });

  useEffect(() => {
    const cardEl = containerRef?.current;
    if (!cardEl || prefersReducedMotion) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") return;
      const anchorEl = anchorRef.current;
      if (!anchorEl) return;

      const cardRect = cardEl.getBoundingClientRect();
      const anchorRect = anchorEl.getBoundingClientRect();
      if (cardRect.width <= 0 || cardRect.height <= 0) return;

      const padX = Math.min(72, cardRect.width * 0.12);
      const padY = Math.min(58, cardRect.height * 0.28);

      const clampedClientX = Math.max(
        cardRect.left + padX,
        Math.min(cardRect.right - padX, e.clientX)
      );
      const clampedClientY = Math.max(
        cardRect.top + padY,
        Math.min(cardRect.bottom - padY, e.clientY)
      );

      const anchorCenterX = anchorRect.left + anchorRect.width / 2;
      const anchorCenterY = anchorRect.top + anchorRect.height / 2;

      cursorTargetRef.current = {
        x: clampedClientX - anchorCenterX,
        y: clampedClientY - anchorCenterY,
        active: true,
      };
    };

    const handlePointerLeave = () => {
      cursorTargetRef.current = { x: 0, y: 0, active: false };
    };

    cardEl.addEventListener("pointermove", handlePointerMove);
    cardEl.addEventListener("pointerleave", handlePointerLeave);
    return () => {
      cardEl.removeEventListener("pointermove", handlePointerMove);
      cardEl.removeEventListener("pointerleave", handlePointerLeave);
    };
  }, [containerRef, prefersReducedMotion]);

  useEffect(() => {
    if (prefersReducedMotion) return;

    let rafId = 0;
    const start = performance.now();
    let lastNow = start;
    let wingPhase = 0;
    let curX = 0;
    let curY = 0;

    const animate = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastNow) / 1000));
      lastNow = now;
      const t = (now - start) / 1000;

      // Smoothly pursue cursor target on card or glide back to dark-side anchor
      const target = cursorTargetRef.current;
      const easeRate = target.active ? 0.085 : 0.055;
      const nextStep = 1 - Math.pow(1 - easeRate, dt * 60);
      const dx = target.x - curX;
      const dy = target.y - curY;
      curX += dx * nextStep;
      curY += dy * nextStep;

      const speed = Math.hypot(dx, dy);
      // Flap slightly faster while chasing cursor, seamlessly via phase accumulation
      const flapCyclesPerSec = 1 + Math.min(speed * 0.008, 0.9);
      wingPhase += dt * flapCyclesPerSec * Math.PI * 2;

      // Forewings oscillate smoothly between 0.70 and 1.00
      const foreScale = 0.85 + 0.15 * Math.cos(wingPhase);
      // Hindwings oscillate slightly softer & phase-lagged (0.80 to 1.00)
      const hindScale = 0.9 + 0.1 * Math.cos(wingPhase - 0.72);
      // Antennae flex gently in opposition (-10deg to +10deg)
      const antAngle = 10 * Math.cos(wingPhase);

      // Gentle ambient hover bob fades slightly while locked closely onto cursor
      const hoverMix = target.active ? 0.45 : 1;
      const driftWave = Math.sin(t * 1.45);
      const driftX = driftWave * 11 * hoverMix;
      const driftY = driftWave * 20 * hoverMix;
      const driftRot = driftWave * 4.5;

      // Bank smoothly into horizontal flight velocity without snapping
      const bankAngle = Math.max(-18, Math.min(18, dx * 0.1));

      if (flightRef.current) {
        flightRef.current.style.transform = `translate3d(${(curX + driftX).toFixed(2)}px, ${(curY + driftY).toFixed(2)}px, 0)`;
      }
      if (bodyRef.current) {
        bodyRef.current.style.transform = `rotate(${(-25 + driftRot + bankAngle).toFixed(3)}deg)`;
      }
      if (foreLeftRef.current) {
        foreLeftRef.current.style.transform = `scaleX(${foreScale.toFixed(4)})`;
      }
      if (foreRightRef.current) {
        foreRightRef.current.style.transform = `scaleX(${foreScale.toFixed(4)})`;
      }
      if (hindLeftRef.current) {
        hindLeftRef.current.style.transform = `scaleX(${hindScale.toFixed(4)})`;
      }
      if (hindRightRef.current) {
        hindRightRef.current.style.transform = `scaleX(${hindScale.toFixed(4)})`;
      }
      if (antLeftRef.current) {
        antLeftRef.current.style.transform = `rotate(${(-antAngle).toFixed(3)}deg)`;
      }
      if (antRightRef.current) {
        antRightRef.current.style.transform = `rotate(${antAngle.toFixed(3)}deg)`;
      }

      rafId = requestAnimationFrame(animate);
    };

    rafId = requestAnimationFrame(animate);
    return () => cancelAnimationFrame(rafId);
  }, [prefersReducedMotion]);

  return (
    <div ref={anchorRef} className="relative flex items-center justify-center overflow-visible">
      <div
        ref={flightRef}
        className="relative flex items-center justify-center overflow-visible"
        style={{ willChange: "transform" }}
      >
        <div
          ref={bodyRef}
          aria-hidden="true"
          className="w-[86px] h-[86px] sm:w-[118px] sm:h-[118px] lg:w-[144px] lg:h-[144px] relative pointer-events-none"
          style={{
            transform: "rotate(-25deg)",
            filter:
              "drop-shadow(rgb(255, 136, 221) 0px 0px 20px) drop-shadow(rgb(255, 136, 221) 0px 0px 10px)",
            perspective: "1000px",
            transformStyle: "preserve-3d",
            willChange: "transform",
          }}
        >
        <svg
          width="100%"
          height="100%"
          viewBox="0 0 200 200"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          style={{ opacity: 0.9 }}
          aria-hidden="true"
        >
          {/* Left Forewing */}
          <g
            ref={foreLeftRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M100 100 Q50 50 25 65 Q10 80 15 105 Q20 130 40 140 Q65 145 100 100Z"
              fill="rgb(232, 180, 240)"
              opacity="0.85"
            />
            <path
              d="M100 100 Q60 65 40 80 Q28 92 32 110 Q38 125 55 130 Q75 128 100 100Z"
              fill="rgb(184, 232, 252)"
              opacity="0.75"
            />
            <ellipse
              cx="45"
              cy="100"
              rx="12"
              ry="18"
              fill="rgb(184, 232, 252)"
              opacity="0.4"
            />
          </g>

          {/* Right Forewing */}
          <g
            ref={foreRightRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M100 100 Q150 50 175 65 Q190 80 185 105 Q180 130 160 140 Q135 145 100 100Z"
              fill="rgb(232, 180, 240)"
              opacity="0.85"
            />
            <path
              d="M100 100 Q140 65 160 80 Q172 92 168 110 Q162 125 145 130 Q125 128 100 100Z"
              fill="rgb(184, 232, 252)"
              opacity="0.75"
            />
            <ellipse
              cx="155"
              cy="100"
              rx="12"
              ry="18"
              fill="rgb(184, 232, 252)"
              opacity="0.4"
            />
          </g>

          {/* Left Hindwing */}
          <g
            ref={hindLeftRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M100 100 Q65 130 50 150 Q40 165 48 175 Q58 182 75 172 Q90 160 100 100Z"
              fill="rgb(232, 180, 240)"
              opacity="0.8"
            />
            <ellipse
              cx="60"
              cy="155"
              rx="10"
              ry="15"
              fill="rgb(184, 232, 252)"
              opacity="0.5"
            />
          </g>

          {/* Right Hindwing */}
          <g
            ref={hindRightRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M100 100 Q135 130 150 150 Q160 165 152 175 Q142 182 125 172 Q110 160 100 100Z"
              fill="rgb(232, 180, 240)"
              opacity="0.8"
            />
            <ellipse
              cx="140"
              cy="155"
              rx="10"
              ry="15"
              fill="rgb(184, 232, 252)"
              opacity="0.5"
            />
          </g>

          {/* Body & Head */}
          <ellipse
            cx="100"
            cy="100"
            rx="8"
            ry="35"
            fill="rgb(232, 180, 240)"
            opacity="0.9"
          />
          <ellipse
            cx="100"
            cy="80"
            rx="6"
            ry="8"
            fill="rgb(232, 180, 240)"
            opacity="0.95"
          />

          {/* Left Antenna */}
          <g
            ref={antLeftRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M95 70 Q92 55 90 50"
              stroke="rgb(232, 180, 240)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.8"
            />
            <circle cx="90" cy="48" r="2" fill="rgb(184, 232, 252)" opacity="0.7" />
          </g>

          {/* Right Antenna */}
          <g
            ref={antRightRef}
            style={{
              transformOrigin: "50% 50%",
              transformBox: "fill-box",
              willChange: "transform",
            }}
          >
            <path
              d="M105 70 Q108 55 110 50"
              stroke="rgb(232, 180, 240)"
              strokeWidth="2"
              strokeLinecap="round"
              opacity="0.8"
            />
            <circle cx="110" cy="48" r="2" fill="rgb(184, 232, 252)" opacity="0.7" />
          </g>
        </svg>
        </div>
      </div>
    </div>
  );
}
