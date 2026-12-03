"use client";

import React, { useRef, useState, useEffect, useCallback } from "react";
import Image from "next/image";
import dynamic from "next/dynamic";
import {
  Volume2,
  VolumeX,
  Play,
  Pause,
  X,
  ArrowRight,
  AlertCircle,
  RotateCcw,
} from "lucide-react";
import type MuxPlayerElement from "@mux/mux-player";
import type { StudentSkillBit } from "@/types/skillbits";
import { fetchSkillBitProgress, saveSkillBitProgress } from "@/lib/api/skillbits";

// Dynamically import MuxPlayer to ensure optimal client-side hydration
const MuxPlayer = dynamic(
  () => import("@mux/mux-player-react"),
  { ssr: false }
);

const SCROLL_SETTLE_PLAY_DELAY_MS = 85;

export const SKILLBIT_LIQUID_GLASS_BUTTON_CLASS =
  "bg-black/25 hover:bg-black/40 backdrop-blur-xl border border-white/30 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.32),0_4px_16px_rgba(0,0,0,0.22)] transition-all active:scale-95";

export const SKILLBIT_LIQUID_GLASS_CHIP_CLASS =
  "bg-black/25 backdrop-blur-xl border border-white/25 text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.24)]";

export const MUX_CLEAN_REEL_STYLE = {
  width: "100%",
  height: "100%",
  aspectRatio: "9/16",
  objectFit: "cover",
  pointerEvents: "none",
  // Disable built-in Mux sound/volume slider, 3-dot settings menu, fullscreen, and bottom icons
  "--controls": "none",
  "--controls-backdrop-color": "transparent",
  "--top-controls": "none",
  "--center-controls": "none",
  "--bottom-controls": "none",
  "--play-button": "none",
  "--bottom-play-button": "none",
  "--seek-backward-button": "none",
  "--bottom-seek-backward-button": "none",
  "--seek-forward-button": "none",
  "--bottom-seek-forward-button": "none",
  "--mute-button": "none",
  "--bottom-mute-button": "none",
  "--media-mute-button-display": "none",
  "--volume-range": "none",
  "--bottom-volume-range": "none",
  "--media-volume-range-display": "none",
  "--time-display": "none",
  "--bottom-time-display": "none",
  "--duration-display": "none",
  "--bottom-duration-display": "none",
  "--captions-button": "none",
  "--captions-menu-button": "none",
  "--bottom-captions-menu-button": "none",
  "--media-captions-menu-button-display": "none",
  "--rendition-menu-button": "none",
  "--bottom-rendition-menu-button": "none",
  "--media-rendition-menu-button-display": "none",
  "--audio-track-menu-button": "none",
  "--bottom-audio-track-menu-button": "none",
  "--media-audio-track-menu-button-display": "none",
  "--playback-rate-button": "none",
  "--playback-rate-menu-button": "none",
  "--bottom-playback-rate-menu-button": "none",
  "--media-playback-rate-menu-button-display": "none",
  "--pip-button": "none",
  "--bottom-pip-button": "none",
  "--media-pip-button-display": "none",
  "--airplay-button": "none",
  "--bottom-airplay-button": "none",
  "--cast-button": "none",
  "--bottom-cast-button": "none",
  "--fullscreen-button": "none",
  "--bottom-fullscreen-button": "none",
  "--media-fullscreen-button-display": "none",
  "--live-button": "none",
  "--bottom-live-button": "none",
} as React.CSSProperties & Record<`--${string}`, string | undefined>;

export function computeReelAudioPlaybackState(params: {
  isActive: boolean;
  userPaused: boolean;
  isEnded: boolean;
  videoError: boolean;
  isMuted: boolean;
}): { shouldPlay: boolean; effectiveMuted: boolean } {
  const shouldPlay =
    params.isActive &&
    !params.userPaused &&
    !params.isEnded &&
    !params.videoError;

  return {
    shouldPlay,
    effectiveMuted: !shouldPlay || params.isMuted,
  };
}

export function shouldMountReelPlayer(index: number, activeIndex: number): boolean {
  return Math.abs(index - activeIndex) <= 1;
}

export function resolveClosestReelIndex(
  scrollTop: number,
  slideOffsets: number[],
  fallbackViewportHeight: number
): number {
  if (slideOffsets.length === 0) return 0;
  let bestIdx = 0;
  let bestDist = Infinity;

  for (let i = 0; i < slideOffsets.length; i += 1) {
    const offset = Number.isFinite(slideOffsets[i])
      ? slideOffsets[i]
      : i * Math.max(1, fallbackViewportHeight);
    const dist = Math.abs(offset - scrollTop);
    if (dist < bestDist) {
      bestDist = dist;
      bestIdx = i;
    }
  }
  return bestIdx;
}

function updateMuxMediaElements(
  player: MuxPlayerElement | HTMLMediaElement | null | undefined,
  muted: boolean,
  pause: boolean
): void {
  if (!player) return;
  try {
    const innerMedia = (player as unknown as { media?: HTMLMediaElement | null }).media;
    const shadowVideo = (player as unknown as Element).shadowRoot?.querySelector?.(
      "video, audio"
    ) as HTMLMediaElement | null | undefined;
    const targets: Array<MuxPlayerElement | HTMLMediaElement> = [player];
    if (innerMedia) targets.push(innerMedia);
    if (shadowVideo) targets.push(shadowVideo);

    for (const target of targets) {
      if ("muted" in target) {
        target.muted = muted;
      }
      if (pause) {
        target.pause?.();
      }
    }
  } catch {
    // Ignore detached custom element cleanup errors
  }
}

export function pauseMuxMediaElement(
  player: MuxPlayerElement | HTMLMediaElement | null | undefined
): void {
  updateMuxMediaElements(player, true, true);
}

export function syncMuxMediaMuted(
  player: MuxPlayerElement | HTMLMediaElement | null | undefined,
  muted: boolean
): void {
  updateMuxMediaElements(player, muted, false);
}

export function hasDocumentUserActivation(): boolean {
  if (typeof navigator === "undefined") return true;
  const nav = navigator as Navigator & { userActivation?: { hasBeenActive?: boolean } };
  if (!nav.userActivation || typeof nav.userActivation.hasBeenActive !== "boolean") {
    return true;
  }
  return nav.userActivation.hasBeenActive;
}

export function safePlayMuxElement(
  player: MuxPlayerElement | HTMLMediaElement | null | undefined,
  options: {
    muted: boolean;
    onCanPlayFallbackMuted?: () => void;
    shouldAbort?: () => boolean;
  }
): void {
  if (!player) return;
  try {
    syncMuxMediaMuted(player, options.muted);
    const maybePromise = player.play?.();
    if (maybePromise === undefined) return;

    Promise.resolve(maybePromise).catch((err: unknown) => {
      const errName =
        err && typeof err === "object" && "name" in err
          ? String((err as { name: string }).name)
          : "";
      if (errName === "AbortError" || options.shouldAbort?.()) {
        return;
      }
      if (!options.muted && (errName === "NotAllowedError" || errName === "")) {
        syncMuxMediaMuted(player, true);
        options.onCanPlayFallbackMuted?.();
        try {
          Promise.resolve(player.play?.()).catch(() => {});
        } catch {
          // Ignore synchronous play failures
        }
      }
    });
  } catch {
    // Never propagate unhandled synchronous play failures
  }
}

export function pauseAllInactiveContainerMedia(
  container: HTMLElement | null,
  activeSkillBitId?: string
): void {
  if (!container) return;
  const mediaNodes = container.querySelectorAll("mux-player, video, audio");
  mediaNodes.forEach((node) => {
    const slide = node.closest("[data-skillbit-id]");
    const slideId = slide?.getAttribute("data-skillbit-id") ?? undefined;
    if (activeSkillBitId && slideId === activeSkillBitId) return;
    pauseMuxMediaElement(node as unknown as MuxPlayerElement);
  });
}

interface SkillBitReelItemProps {
  skillbit: StudentSkillBit;
  isActive: boolean;
  isNext: boolean;
  shouldMount?: boolean;
  isMuted: boolean;
  onToggleMute: () => void;
  onAutoplayBlockedMuted?: () => void;
  onBack: () => void;
}

export function resolveLearnMoreDestination(
  bit: StudentSkillBit
): { label: string; href: string } | null {
  if (Array.isArray(bit.lessons) && bit.lessons.length > 0) {
    const lesson = bit.lessons[0] as Record<string, unknown>;
    const id = lesson?.id || lesson?.slug;
    if (id) {
      return {
        label: "Learn More in Lesson →",
        href: `/learning?lesson=${encodeURIComponent(String(id))}`,
      };
    }
  }

  if (Array.isArray(bit.courses) && bit.courses.length > 0) {
    const course = bit.courses[0] as Record<string, unknown>;
    const id = course?.id || course?.slug;
    if (id) {
      return {
        label: "Learn More in Course →",
        href: `/courses?id=${encodeURIComponent(String(id))}`,
      };
    }
  }

  if (Array.isArray(bit.roadmaps) && bit.roadmaps.length > 0) {
    const roadmap = bit.roadmaps[0] as Record<string, unknown>;
    const id = roadmap?.id || roadmap?.slug;
    if (id) {
      return {
        label: "Explore Roadmap →",
        href: `/roadmaps?id=${encodeURIComponent(String(id))}`,
      };
    }
  }

  return null;
}

export default function SkillBitReelItem({
  skillbit,
  isActive,
  isNext,
  shouldMount = true,
  isMuted,
  onToggleMute,
  onAutoplayBlockedMuted,
  onBack,
}: SkillBitReelItemProps) {
  const playerRef = useRef<MuxPlayerElement | null>(null);
  const [playerMounted, setPlayerMounted] = useState<boolean>(false);
  const [prevIsActive, setPrevIsActive] = useState<boolean>(isActive);
  const [userPaused, setUserPaused] = useState<boolean>(false);
  const [showPlayFeedback, setShowPlayFeedback] = useState<"play" | "pause" | null>(null);
  const [videoError, setVideoError] = useState<boolean>(false);
  const [isEnded, setIsEnded] = useState<boolean>(false);
  const [expandedDesc, setExpandedDesc] = useState<boolean>(false);
  const [progressPercent, setProgressPercent] = useState<number>(0);

  // Reset per-visit pause/feedback state synchronously when slide deactivates without setState inside an effect
  if (isActive !== prevIsActive) {
    setPrevIsActive(isActive);
    if (!isActive) {
      setUserPaused(false);
      setShowPlayFeedback(null);
    }
  }

  const watchedSecondsRef = useRef<number>(0);
  const lastPositionRef = useRef<number>(0);
  const lastSavedTimeRef = useRef<number>(0);
  const lastTickTimeRef = useRef<number>(0);
  const hasInitialSeekRef = useRef<boolean>(false);
  const durationRef = useRef<number>(skillbit.duration_seconds || 0);
  const isCompletedRef = useRef<boolean>(false);

  const isActiveRef = useRef<boolean>(isActive);
  const isMutedRef = useRef<boolean>(isMuted);
  const userPausedRef = useRef<boolean>(userPaused);
  const isEndedRef = useRef<boolean>(isEnded);
  const playAttemptIdRef = useRef<number>(0);
  const activationTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const feedbackTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    isActiveRef.current = isActive;
    isMutedRef.current = isMuted;
    userPausedRef.current = userPaused;
    isEndedRef.current = isEnded;
  }, [isActive, isMuted, userPaused, isEnded]);

  const setPlayerRef = useCallback((el: MuxPlayerElement | null) => {
    playerRef.current = el;
    setPlayerMounted(Boolean(el));
  }, []);

  const learnMore = resolveLearnMoreDestination(skillbit);
  const { shouldPlay, effectiveMuted } = computeReelAudioPlaybackState({
    isActive,
    userPaused,
    isEnded,
    videoError,
    isMuted,
  });

  // Save progress helper (non-blocking)
  const persistProgress = useCallback(
    (pos: number, watched: number, pct: number) => {
      if (!skillbit.id) return;
      saveSkillBitProgress(skillbit.id, {
        watched_seconds: Math.round(watched),
        last_position_seconds: Math.round(pos * 100) / 100,
        completion_percentage: Math.min(100, Math.max(0, Math.round(pct * 10) / 10)),
      })
        .then((res) => {
          if (res.completed) {
            isCompletedRef.current = true;
          }
        })
        .catch(() => {
          // Safe fallback: keeps in-memory progress without breaking playback
        });
    },
    [skillbit.id]
  );

  // Load progress when slide becomes active
  useEffect(() => {
    if (!isActive) return;

    let cancelled = false;
    fetchSkillBitProgress(skillbit.id)
      .then((p) => {
        if (cancelled || !isActiveRef.current) return;
        if (p.completed) {
          isCompletedRef.current = true;
        }
        watchedSecondsRef.current = p.watched_seconds || 0;
        lastPositionRef.current = p.last_position_seconds || 0;

        // Resume from saved position if not completed and position > 0
        if (p.last_position_seconds > 0 && !p.completed && !hasInitialSeekRef.current) {
          hasInitialSeekRef.current = true;
          const player = playerRef.current;
          if (player) {
            player.currentTime = p.last_position_seconds;
          }
        }
      })
      .catch(() => {
        // Resilience: fallback to 0:00 on unauthenticated or network error
      });

    return () => {
      cancelled = true;
    };
  }, [isActive, skillbit.id]);

  // Pause media and save progress cleanly when leaving an active slide
  useEffect(() => {
    if (isActive) return;

    if (activationTimerRef.current) {
      clearTimeout(activationTimerRef.current);
      activationTimerRef.current = null;
    }
    playAttemptIdRef.current += 1;
    userPausedRef.current = false;
    pauseMuxMediaElement(playerRef.current);

    if (lastPositionRef.current > 0) {
      const curTime = lastPositionRef.current;
      const dur = durationRef.current || skillbit.duration_seconds || 0;
      const pct = dur > 0 ? (curTime / dur) * 100 : 0;
      persistProgress(curTime, watchedSecondsRef.current, pct);
    }
  }, [isActive, skillbit.duration_seconds, persistProgress]);

  // Synchronize playback with resolved player mount, active state, and explicit userPaused state
  useEffect(() => {
    const player = playerRef.current;
    if (!player || !playerMounted) return;

    if (!shouldPlay) {
      if (activationTimerRef.current) {
        clearTimeout(activationTimerRef.current);
        activationTimerRef.current = null;
      }
      playAttemptIdRef.current += 1;
      pauseMuxMediaElement(player);
      return;
    }

    const attemptId = ++playAttemptIdRef.current;
    activationTimerRef.current = setTimeout(() => {
      activationTimerRef.current = null;
      const currentPlayer = playerRef.current;
      if (
        !currentPlayer ||
        attemptId !== playAttemptIdRef.current ||
        !isActiveRef.current ||
        userPausedRef.current ||
        isEndedRef.current
      ) {
        return;
      }

      if (!currentPlayer.paused) {
        syncMuxMediaMuted(currentPlayer, isMutedRef.current);
        return;
      }

      lastTickTimeRef.current = Date.now();
      const canPlayWithSound = isMutedRef.current || hasDocumentUserActivation();
      if (!canPlayWithSound) {
        onAutoplayBlockedMuted?.();
      }
      safePlayMuxElement(currentPlayer, {
        muted: !canPlayWithSound ? true : isMutedRef.current,
        onCanPlayFallbackMuted: onAutoplayBlockedMuted,
        shouldAbort: () =>
          attemptId !== playAttemptIdRef.current ||
          !isActiveRef.current ||
          userPausedRef.current ||
          isEndedRef.current,
      });
    }, SCROLL_SETTLE_PLAY_DELAY_MS);

    return () => {
      if (activationTimerRef.current) {
        clearTimeout(activationTimerRef.current);
        activationTimerRef.current = null;
      }
    };
  }, [playerMounted, shouldPlay, onAutoplayBlockedMuted]);

  // Synchronize mute state independently so unmuting while paused never restarts playback
  useEffect(() => {
    if (!playerMounted) return;
    syncMuxMediaMuted(playerRef.current, effectiveMuted);
  }, [playerMounted, effectiveMuted]);

  // Stop playback and clear timers on unmount
  useEffect(() => {
    return () => {
      if (activationTimerRef.current) {
        clearTimeout(activationTimerRef.current);
        activationTimerRef.current = null;
      }
      if (feedbackTimerRef.current) {
        clearTimeout(feedbackTimerRef.current);
        feedbackTimerRef.current = null;
      }
      playAttemptIdRef.current += 1;
      pauseMuxMediaElement(playerRef.current);
    };
  }, []);

  // Best effort save on window beforeunload
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (isActive && lastPositionRef.current > 0) {
        const curTime = lastPositionRef.current;
        const dur = durationRef.current || skillbit.duration_seconds || 0;
        const pct = dur > 0 ? (curTime / dur) * 100 : 0;
        persistProgress(curTime, watchedSecondsRef.current, pct);
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isActive, skillbit.duration_seconds, persistProgress]);

  // Throttled time update & completion check
  const handleTimeUpdate = useCallback(() => {
    const player = playerRef.current;
    if (!player || !isActiveRef.current || userPausedRef.current) return;

    const curTime = player.currentTime || 0;
    lastPositionRef.current = curTime;
    const dur = durationRef.current || player.duration || skillbit.duration_seconds || 0;
    if (dur > 0 && durationRef.current <= 0) {
      durationRef.current = dur;
    }

    const now = Date.now();
    if (lastTickTimeRef.current > 0) {
      const delta = (now - lastTickTimeRef.current) / 1000;
      if (delta > 0 && delta < 3) {
        watchedSecondsRef.current += Math.round(delta);
      }
    }
    lastTickTimeRef.current = now;

    const pct = dur > 0 ? Math.min(100, Math.round((curTime / dur) * 1000) / 10) : 0;
    setProgressPercent(pct);
    if (pct >= 90 && !isCompletedRef.current) {
      isCompletedRef.current = true;
      persistProgress(curTime, watchedSecondsRef.current, pct);
    } else if (now - lastSavedTimeRef.current >= 7000) {
      lastSavedTimeRef.current = now;
      persistProgress(curTime, watchedSecondsRef.current, pct);
    }
  }, [skillbit.duration_seconds, persistProgress]);

  // Tap video to toggle play/pause deterministically without AbortError restart loops
  const handleTogglePlay = useCallback(() => {
    if (!isActiveRef.current) return;
    const player = playerRef.current;
    if (!player) return;

    if (activationTimerRef.current) {
      clearTimeout(activationTimerRef.current);
      activationTimerRef.current = null;
    }
    playAttemptIdRef.current += 1;

    const shouldResume = userPausedRef.current || player.paused;
    if (shouldResume) {
      userPausedRef.current = false;
      setUserPaused(false);
      isEndedRef.current = false;
      setIsEnded(false);
      lastTickTimeRef.current = Date.now();
      safePlayMuxElement(player, {
        muted: isMutedRef.current,
        onCanPlayFallbackMuted: onAutoplayBlockedMuted,
        shouldAbort: () => !isActiveRef.current || userPausedRef.current,
      });
      setShowPlayFeedback("play");
    } else {
      userPausedRef.current = true;
      setUserPaused(true);
      pauseMuxMediaElement(player);
      setShowPlayFeedback("pause");

      // Save immediately on pause
      const curTime = player.currentTime || lastPositionRef.current;
      const dur = durationRef.current || skillbit.duration_seconds || 0;
      const pct = dur > 0 ? Math.min(100, (curTime / dur) * 100) : 0;
      persistProgress(curTime, watchedSecondsRef.current, pct);
    }

    if (feedbackTimerRef.current) {
      clearTimeout(feedbackTimerRef.current);
    }
    feedbackTimerRef.current = setTimeout(() => {
      setShowPlayFeedback(null);
      feedbackTimerRef.current = null;
    }, 600);
  }, [skillbit.duration_seconds, persistProgress, onAutoplayBlockedMuted]);

  // Desktop Keyboard Shortcut (Space / K) to toggle play/pause when this slide is active
  useEffect(() => {
    if (!isActive) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === "Space" || e.key === " " || e.key === "k" || e.key === "K") {
        e.preventDefault();
        e.stopPropagation();
        handleTogglePlay();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isActive, handleTogglePlay]);

  const handleEnded = useCallback(() => {
    isEndedRef.current = true;
    setIsEnded(true);
    setProgressPercent(100);
    isCompletedRef.current = true;
    pauseMuxMediaElement(playerRef.current);
    const dur = durationRef.current || skillbit.duration_seconds || lastPositionRef.current;
    persistProgress(dur, watchedSecondsRef.current, 100);
  }, [skillbit.duration_seconds, persistProgress]);

  const handleReplay = useCallback(() => {
    const player = playerRef.current;
    if (!player) return;
    isEndedRef.current = false;
    setIsEnded(false);
    setProgressPercent(0);
    userPausedRef.current = false;
    setUserPaused(false);
    playAttemptIdRef.current += 1;
    player.currentTime = 0;
    lastPositionRef.current = 0;
    lastTickTimeRef.current = Date.now();
    safePlayMuxElement(player, {
      muted: isMutedRef.current,
      onCanPlayFallbackMuted: onAutoplayBlockedMuted,
      shouldAbort: () => !isActiveRef.current || userPausedRef.current,
    });
  }, [onAutoplayBlockedMuted]);

  return (
    <div
      className="relative w-full h-full flex items-center justify-center bg-white dark:bg-black snap-start select-none overflow-hidden cursor-pointer"
      data-skillbit-id={skillbit.id}
      onClick={handleTogglePlay}
    >
      {/* 9:16 Video Container */}
      <div
        className="relative w-full h-full max-w-[440px] aspect-[9/16] bg-slate-950 flex items-center justify-center overflow-hidden shadow-2xl rounded-2xl md:border md:border-slate-200/80 md:dark:border-white/10"
        onClick={(e) => {
          e.stopPropagation();
          handleTogglePlay();
        }}
      >
        {/* MUX VIDEO PLAYER (mounted only for active and adjacent slides) */}
        {skillbit.playback_id && !videoError ? (
          <div
            className="w-full h-full cursor-pointer relative"
          >
            {shouldMount && (
              <MuxPlayer
                ref={setPlayerRef}
                playbackId={skillbit.playback_id}
                streamType="on-demand"
                preload={isActive ? "auto" : isNext ? "metadata" : "none"}
                autoPlay={false}
                paused={shouldPlay ? undefined : true}
                muted={effectiveMuted}
                nohotkeys
                noMutedPref
                playsInline
                loop={false}
                thumbnailTime={0}
                className="w-full h-full object-cover pointer-events-none"
                primaryColor="#FFFFFF"
                secondaryColor="transparent"
                accentColor="#FFFFFF"
                style={MUX_CLEAN_REEL_STYLE}
                onPlay={() => {
                  const player = playerRef.current;
                  if (!player) return;
                  // Enforce pause & silence immediately if this reel is paused, ended, or off-screen
                  if (!isActiveRef.current || userPausedRef.current || isEndedRef.current) {
                    pauseMuxMediaElement(player);
                    return;
                  }
                  player.muted = isMutedRef.current;
                }}
                onTimeUpdate={handleTimeUpdate}
                onEnded={handleEnded}
                onError={() => setVideoError(true)}
              />
            )}

            {/* Persistent Paused Play Prompt (when stopped by user) */}
            {userPaused && !isEnded && !showPlayFeedback && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div
                  data-testid="skillbit-paused-indicator"
                  className={`p-4 rounded-full ${SKILLBIT_LIQUID_GLASS_CHIP_CLASS}`}
                >
                  <Play className="w-8 h-8 fill-current text-white" />
                </div>
              </div>
            )}

            {/* Tap Feedback Animation Indicator */}
            {showPlayFeedback && (
              <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-30">
                <div
                  className={`p-4 rounded-full animate-out fade-out zoom-out-90 duration-500 ${SKILLBIT_LIQUID_GLASS_CHIP_CLASS}`}
                >
                  {showPlayFeedback === "play" ? (
                    <Play className="w-8 h-8 fill-current text-white" />
                  ) : (
                    <Pause className="w-8 h-8 fill-current text-white" />
                  )}
                </div>
              </div>
            )}

            {/* Replay Overlay when video finishes */}
            {isEnded && (
              <div
                onClick={(e) => {
                  e.stopPropagation();
                  handleReplay();
                }}
                className="absolute inset-0 bg-black/35 backdrop-blur-xs flex flex-col items-center justify-center gap-2 cursor-pointer z-25 text-white animate-in fade-in duration-200"
              >
                <div className={`p-3.5 rounded-full hover:scale-105 ${SKILLBIT_LIQUID_GLASS_BUTTON_CLASS}`}>
                  <RotateCcw className="w-6 h-6 text-white" />
                </div>
                <span className="text-xs font-semibold tracking-wide">Replay Video</span>
              </div>
            )}

            {/* Minimal liquid-glass bottom progress track (replaces Mux controls clutter) */}
            <div
              data-testid="skillbit-progress-track"
              className="absolute bottom-0 inset-x-0 h-[3px] bg-white/20 pointer-events-none z-25"
            >
              <div
                className="h-full bg-white/90 transition-[width] duration-150 ease-linear"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        ) : (
          /* Video Error or Missing playback_id Fallback */
          <div className="flex flex-col items-center justify-center text-center p-6 text-slate-400 space-y-3">
            <div className="p-3 bg-rose-500/10 border border-rose-500/20 rounded-full text-rose-400">
              <AlertCircle className="w-6 h-6" />
            </div>
            <p className="text-sm font-semibold text-slate-200">Video temporarily unavailable</p>
            <p className="text-xs text-slate-500 max-w-xs">
              This SkillBit is currently transcoding or buffering. Swipe up for the next lesson.
            </p>
          </div>
        )}

        {/* Soft neutral edge readability scrims (no purple) */}
        <div className="absolute top-0 inset-x-0 h-24 bg-gradient-to-b from-black/45 to-transparent pointer-events-none z-10" />
        <div className="absolute bottom-0 inset-x-0 h-56 bg-gradient-to-t from-black/75 via-black/35 to-transparent pointer-events-none z-10" />

        {/* TOP OVERLAY BAR */}
        <div className="absolute top-0 inset-x-0 p-4 pt-[max(1rem,env(safe-area-inset-top))] flex items-center justify-between z-20">
          <div className="flex items-center gap-2">
            <div
              className={`relative w-7 h-7 sm:w-8 sm:h-8 rounded-xl overflow-hidden shrink-0 ${SKILLBIT_LIQUID_GLASS_CHIP_CLASS}`}
            >
              <Image
                src="/images/icons/skillbits-icon-tight.png"
                alt="SkillBits Mascot"
                fill
                sizes="32px"
                className="object-contain"
                priority
              />
            </div>
            <span className="text-sm font-bold tracking-tight text-white drop-shadow">
              SkillBits
            </span>
          </div>

          <button
            onClick={(e) => {
              e.stopPropagation();
              pauseMuxMediaElement(playerRef.current);
              onBack();
            }}
            aria-label="Close and return"
            className={`p-2 rounded-full ${SKILLBIT_LIQUID_GLASS_BUTTON_CLASS}`}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FLOATING ACTION: MUTE/UNMUTE BUTTON */}
        <div className="absolute right-4 bottom-24 z-30 flex flex-col items-center gap-4">
          <button
            onClick={(e) => {
              e.stopPropagation();
              onToggleMute();
            }}
            aria-label={isMuted ? "Unmute audio" : "Mute audio"}
            className={`p-3 rounded-full ${SKILLBIT_LIQUID_GLASS_BUTTON_CLASS}`}
          >
            {isMuted ? (
              <VolumeX className="w-5 h-5 text-white/80" />
            ) : (
              <Volume2 className="w-5 h-5 text-white" />
            )}
          </button>
        </div>

        {/* BOTTOM LEARNING OVERLAY: clean topic heading + description only */}
        <div className="absolute bottom-0 inset-x-0 p-4 pr-16 pb-[max(4rem,calc(env(safe-area-inset-bottom)+3.5rem))] space-y-1.5 z-20 text-left pointer-events-none">
          {/* Topic / Title */}
          <h2 className="text-base sm:text-lg font-black text-white tracking-tight leading-snug drop-shadow-md">
            {skillbit.title}
          </h2>

          {/* Description */}
          {skillbit.description && (
            <p
              onClick={(e) => {
                e.stopPropagation();
                setExpandedDesc(!expandedDesc);
              }}
              className={`text-xs text-white/90 leading-relaxed cursor-pointer pointer-events-auto drop-shadow-[0_1px_4px_rgba(0,0,0,0.85)] ${
                expandedDesc ? "" : "line-clamp-2"
              }`}
            >
              {skillbit.description}
            </p>
          )}

          {/* CONDITIONAL LEARN MORE CTA (Only when a real destination exists!) */}
          {learnMore && (
            <div className="pt-2">
              <a
                href={learnMore.href}
                onClick={(e) => {
                  e.stopPropagation();
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-1.5 text-xs font-semibold rounded-full pointer-events-auto ${SKILLBIT_LIQUID_GLASS_BUTTON_CLASS}`}
              >
                <span>{learnMore.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
