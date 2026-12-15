"use client";

import React, { useRef, useState } from "react";
import { ExternalLink, Loader2 } from "lucide-react";
import { useYouTubePlayer } from "@/hooks/useYouTubePlayer";
import { getLocalVideoProgress, resolveVideoProgress } from "@/lib/progress";

export const VideoPlayerContainer = React.memo(function VideoPlayerContainer({
  videoId,
  startAt,
  playlistId,
  onProgressUpdate,
  onComplete,
}: {
  videoId: string;
  startAt: number;
  playlistId: string;
  onProgressUpdate?: (pct: number) => void;
  onComplete?: (watchedSeconds: number) => void;
}) {
  const isValidYTId = typeof videoId === "string" && /^[a-zA-Z0-9_-]{11}$/.test(videoId);
  const safeVideoId = isValidYTId ? videoId : "rfscVS0vtbw";
  const containerId = `yt-player-${safeVideoId}`;

  const [playerMode, setPlayerMode] = useState<"loading" | "ready" | "fallback" | "restricted">(
    "loading"
  );

  // Deterministic conflict resolution for resume position: computed ONCE on initial mount
  const startRef = useRef<number | null>(null);
  if (startRef.current === null) {
    const localProg = typeof window !== "undefined" ? getLocalVideoProgress(safeVideoId) : null;
    const resolved = resolveVideoProgress(localProg, {
      videoId: safeVideoId,
      playlistId,
      lastPosition: startAt,
    });
    startRef.current = resolved ? resolved.lastPosition : startAt;
  }

  useYouTubePlayer({
    containerId,
    videoId: safeVideoId,
    startAt: startRef.current,
    playlistId,
    onProgressUpdate,
    onComplete,
    onReady: () => setPlayerMode("ready"),
    onFallback: () => setPlayerMode("fallback"),
    onPlaybackError: (code) => {
      if (code === 100 || code === 101 || code === 150) {
        setPlayerMode("restricted");
      } else {
        setPlayerMode("fallback");
      }
    },
  });

  const resumeSec = Math.max(0, Math.floor(startRef.current ?? 0));

  return (
    <div className="w-full relative aspect-video sm:aspect-auto sm:h-[360px] lg:h-[420px] bg-slate-950">
      {playerMode === "restricted" ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-6 text-center bg-slate-950 text-neutral-300">
          <p className="text-sm font-semibold text-white">
            Embedding is restricted by this video&apos;s owner on YouTube.
          </p>
          <a
            href={`https://www.youtube.com/watch?v=${safeVideoId}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#D5FF38] text-black font-bold text-xs hover:bg-[#c4ec32] transition-colors"
          >
            <span>Watch on YouTube</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
      ) : playerMode === "fallback" ? (
        <iframe
          src={`https://www.youtube.com/embed/${safeVideoId}?rel=0&playsinline=1&start=${resumeSec}`}
          title="Lesson video player"
          className="w-full h-full border-0"
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
        />
      ) : (
        <>
          {playerMode === "loading" && (
            <div className="pointer-events-none absolute inset-0 z-0 flex items-center justify-center bg-slate-950">
              <Loader2 className="w-7 h-7 animate-spin text-[#D5FF38]" aria-label="Loading player" />
            </div>
          )}
          <div id={containerId} className="relative z-10 w-full h-full" />
        </>
      )}
    </div>
  );
});
