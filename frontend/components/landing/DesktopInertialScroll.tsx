"use client";

import { useEffect } from "react";

/** Lower damping yields a slower, heavier Lenis-style inertial deceleration tail (~1.1s). */
const INERTIAL_DAMPING = 3.2;
const WHEEL_MULTIPLIER = 0.88;
const SETTLE_EPSILON_PX = 0.15;

export function normalizeWheelDelta(
  deltaY: number,
  deltaMode: number,
  viewportHeight: number
): number {
  if (deltaMode === 1) return deltaY * 36;
  if (deltaMode === 2) return deltaY * viewportHeight * 0.85;
  return deltaY;
}

export function computeInertialStep(
  currentY: number,
  targetY: number,
  dtSeconds: number,
  damping: number = INERTIAL_DAMPING
): { nextY: number; settled: boolean } {
  const diff = targetY - currentY;
  if (Math.abs(diff) <= SETTLE_EPSILON_PX) {
    return { nextY: targetY, settled: true };
  }
  const safeDt = Math.min(Math.max(dtSeconds, 0.001), 0.05);
  const alpha = 1 - Math.exp(-damping * safeDt);
  return { nextY: currentY + diff * alpha, settled: false };
}

function hasScrollableAncestor(target: EventTarget | null, deltaY: number): boolean {
  let el = target instanceof HTMLElement ? target : null;
  while (el && el !== document.body && el !== document.documentElement) {
    const style = window.getComputedStyle(el);
    const overflowY = style.overflowY;
    const isScrollable = overflowY === "auto" || overflowY === "scroll";
    if (isScrollable && el.scrollHeight > el.clientHeight + 1) {
      if (deltaY < 0 && el.scrollTop > 0) return true;
      if (deltaY > 0 && el.scrollTop + el.clientHeight < el.scrollHeight - 1) return true;
    }
    el = el.parentElement;
  }
  return false;
}

function isModalOrScrollLocked(): boolean {
  if (document.body.dataset.hideAppbars === "true") return true;
  if (window.getComputedStyle(document.body).overflowY === "hidden") return true;
  if (document.querySelector('[aria-modal="true"], dialog[open]')) return true;
  return false;
}

/**
 * Provides slow, weighted frame-rate independent damped inertial wheel scrolling
 * on desktop viewports (including touchscreen laptops with a fine pointer/mouse)
 * while preserving native position:sticky behavior and yielding cleanly to modals,
 * nested scrollable regions, reduced-motion preferences, and scrollbar drags.
 */
export default function DesktopInertialScroll() {
  useEffect(() => {
    if (typeof window === "undefined") return;

    const reducedMotionMq = window.matchMedia("(prefers-reduced-motion: reduce)");
    // Match desktop width & any-pointer: fine so 2-in-1/touchscreen Windows laptops still activate
    const desktopPointerMq = window.matchMedia(
      "(min-width: 1024px) and (any-pointer: fine)"
    );

    let rafId: number | null = null;
    let isActive = false;
    let currentY = window.scrollY;
    let targetY = window.scrollY;
    let lastWrittenY = window.scrollY;
    let lastTime = 0;

    const htmlEl = document.documentElement;
    let savedInlineScrollBehavior: string | null = null;
    let savedScrollBehaviorPriority: string = "";

    const stopLoop = () => {
      if (rafId !== null) {
        window.cancelAnimationFrame(rafId);
        rafId = null;
      }
      lastTime = 0;
    };

    const getMaxScrollY = () =>
      Math.max(0, document.documentElement.scrollHeight - window.innerHeight);

    const stepFrame = (now: number) => {
      if (!isActive) {
        rafId = null;
        return;
      }

      const dt = lastTime > 0 ? (now - lastTime) / 1000 : 1 / 60;
      lastTime = now;

      const maxY = getMaxScrollY();
      if (targetY > maxY) targetY = maxY;
      if (targetY < 0) targetY = 0;

      const { nextY, settled } = computeInertialStep(currentY, targetY, dt);
      currentY = nextY;

      window.scrollTo({
        top: nextY,
        left: window.scrollX,
        behavior: "instant" as ScrollBehavior,
      });
      lastWrittenY = window.scrollY;

      if (settled) {
        stopLoop();
      } else {
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    const startLoop = () => {
      if (rafId === null) {
        lastTime = performance.now();
        rafId = window.requestAnimationFrame(stepFrame);
      }
    };

    const handleWheel = (e: WheelEvent) => {
      if (!isActive) return;
      if (e.ctrlKey || e.metaKey || e.defaultPrevented) return;
      if (isModalOrScrollLocked()) return;
      if (hasScrollableAncestor(e.target, e.deltaY)) return;

      const rawDelta = normalizeWheelDelta(e.deltaY, e.deltaMode, window.innerHeight);
      if (rawDelta === 0) return;

      e.preventDefault();

      if (rafId === null) {
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastWrittenY = window.scrollY;
      }

      const maxY = getMaxScrollY();
      targetY = Math.max(0, Math.min(maxY, targetY + rawDelta * WHEEL_MULTIPLIER));
      startLoop();
    };

    const handleNativeScroll = () => {
      if (!isActive) return;
      const actualY = window.scrollY;
      // Sync smoothly if user dragged scrollbar, used keyboard navigation, or triggered jumpToCard
      if (rafId === null || Math.abs(actualY - lastWrittenY) > 6) {
        stopLoop();
        currentY = actualY;
        targetY = actualY;
        lastWrittenY = actualY;
      }
    };

    const handleResize = () => {
      if (!isActive) return;
      const maxY = getMaxScrollY();
      targetY = Math.min(targetY, maxY);
      currentY = Math.min(currentY, maxY);
    };

    const restoreScrollBehavior = () => {
      if (savedInlineScrollBehavior !== null) {
        if (savedInlineScrollBehavior) {
          htmlEl.style.setProperty(
            "scroll-behavior",
            savedInlineScrollBehavior,
            savedScrollBehaviorPriority
          );
        } else {
          htmlEl.style.removeProperty("scroll-behavior");
        }
        savedInlineScrollBehavior = null;
        savedScrollBehaviorPriority = "";
      }
    };

    const syncEnabledState = () => {
      const shouldEnable = desktopPointerMq.matches && !reducedMotionMq.matches;
      if (shouldEnable === isActive) return;

      isActive = shouldEnable;
      if (shouldEnable) {
        savedInlineScrollBehavior = htmlEl.style.getPropertyValue("scroll-behavior");
        savedScrollBehaviorPriority = htmlEl.style.getPropertyPriority("scroll-behavior");
        htmlEl.style.setProperty("scroll-behavior", "auto", "important");
        currentY = window.scrollY;
        targetY = window.scrollY;
        lastWrittenY = window.scrollY;
        window.addEventListener("wheel", handleWheel, { passive: false });
        window.addEventListener("scroll", handleNativeScroll, { passive: true });
        window.addEventListener("resize", handleResize, { passive: true });
      } else {
        stopLoop();
        window.removeEventListener("wheel", handleWheel);
        window.removeEventListener("scroll", handleNativeScroll);
        window.removeEventListener("resize", handleResize);
        restoreScrollBehavior();
      }
    };

    syncEnabledState();
    desktopPointerMq.addEventListener("change", syncEnabledState);
    reducedMotionMq.addEventListener("change", syncEnabledState);

    return () => {
      desktopPointerMq.removeEventListener("change", syncEnabledState);
      reducedMotionMq.removeEventListener("change", syncEnabledState);
      stopLoop();
      window.removeEventListener("wheel", handleWheel);
      window.removeEventListener("scroll", handleNativeScroll);
      window.removeEventListener("resize", handleResize);
      restoreScrollBehavior();
    };
  }, []);

  return null;
}
