"use client";

import React, { useState } from "react";
import { Play } from "lucide-react";
import { resolvePlaylistThumbnailUrl } from "@/lib/learning/searchValidation";

interface CourseThumbnailProps {
  id?: string;
  playlist_id?: string;
  playlist_url?: string;
  thumbnail?: string | null;
  title?: string;
  channel?: string;
  badgeText?: string;
  rank?: number;
}

/**
 * Shared 16:9 course/playlist thumbnail with URL-keyed error fallback so stale
 * placeholders or broken URLs fall back cleanly without broken image icons.
 */
export function CourseThumbnail({
  id,
  playlist_id,
  playlist_url,
  thumbnail,
  title,
  channel,
  badgeText,
  rank,
}: CourseThumbnailProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);

  const primarySrc = resolvePlaylistThumbnailUrl(
    { id, playlist_id, playlist_url, thumbnail },
    false
  );
  const fallbackSrc = resolvePlaylistThumbnailUrl(
    { id, playlist_id, playlist_url, thumbnail },
    true
  );

  const activeSrc =
    primarySrc && failedSrc !== primarySrc
      ? primarySrc
      : fallbackSrc && failedSrc !== fallbackSrc
        ? fallbackSrc
        : null;

  return (
    <div className="relative aspect-video rounded-lg sm:rounded-xl overflow-hidden bg-black/40">
      {activeSrc ? (
        <img
          src={activeSrc}
          alt={title || "Course thumbnail"}
          loading="lazy"
          onError={() => setFailedSrc(activeSrc)}
          className="w-full h-full object-cover group-hover:scale-102 transition-transform duration-300"
        />
      ) : (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-neutral-800 to-neutral-900 text-neutral-400">
          <Play className="w-7 h-7 sm:w-8 sm:h-8 opacity-40 mb-1" />
          <span className="text-[10px] font-bold uppercase tracking-wider line-clamp-1 px-2 text-center">
            {channel || "Course"}
          </span>
        </div>
      )}

      {badgeText && (
        <div className="absolute bottom-1.5 right-1.5 px-1.5 py-0.5 rounded bg-black/80 text-[9px] sm:text-[10px] font-bold text-white backdrop-blur-xs">
          {badgeText}
        </div>
      )}

      {typeof rank === "number" && (
        <div className="absolute top-1.5 left-1.5 px-2 py-0.5 rounded bg-black/80 text-[9px] sm:text-[10px] font-black text-white border border-white/20 backdrop-blur-xs">
          #{rank}
        </div>
      )}
    </div>
  );
}
