"use client";

import React from "react";

interface PeerAvatarProps {
  src?: string | null;
  name?: string | null;
  sizeClass?: string;
  shape?: "circle" | "rounded";
  textClass?: string;
  tone?: "lime" | "neutral";
  borderless?: boolean;
}

function computeInitials(name?: string | null): string {
  const parts = String(name || "")
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }
  if (parts[0]) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return "SC";
}

function isRenderableImage(src?: string | null): src is string {
  const trimmed = String(src || "").trim();
  return (
    trimmed.startsWith("https://") ||
    trimmed.startsWith("http://") ||
    trimmed.startsWith("data:image/")
  );
}

/** Shared non-distorting peer avatar with high-contrast initials fallback. */
export default function PeerAvatar({
  src,
  name,
  sizeClass = "w-11 h-11",
  shape = "circle",
  textClass = "text-sm",
  tone = "lime",
  borderless = false,
}: PeerAvatarProps) {
  const radiusClass = shape === "rounded" ? "rounded-2xl" : "rounded-full";
  const initials = computeInitials(name);
  const imageBorderClass = borderless ? "" : "border border-slate-200 dark:border-[#2A2C34]";
  const fallbackToneClass =
    tone === "neutral"
      ? borderless
        ? "bg-slate-200 dark:bg-[#1E2028] text-slate-800 dark:text-neutral-200"
        : "bg-slate-200 dark:bg-[#1E2028] border border-slate-300 dark:border-[#2C2F3A] text-slate-800 dark:text-neutral-200"
      : borderless
      ? "bg-lime-100 dark:bg-[#1E2411] text-slate-900 dark:text-[#D5FF38]"
      : "bg-lime-100 dark:bg-[#1E2411] border border-lime-300 dark:border-[#3E4C1B] text-slate-900 dark:text-[#D5FF38]";

  if (isRenderableImage(src)) {
    return (
      <div
        className={`${sizeClass} ${radiusClass} overflow-hidden bg-[#141519] ${imageBorderClass} shrink-0`}
      >
        <img
          src={src}
          alt={name || "Peer avatar"}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  return (
    <div
      aria-label={name || "Peer initials"}
      className={`${sizeClass} ${radiusClass} ${fallbackToneClass} font-bold flex items-center justify-center shrink-0 select-none ${textClass}`}
    >
      {initials}
    </div>
  );
}
