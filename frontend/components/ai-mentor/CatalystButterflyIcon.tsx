"use client";

import React from "react";

interface CatalystButterflyIconProps {
  className?: string;
}

/**
 * Custom vector butterfly emblem matching the angled pastel-pink and ice-blue wing silhouette
 * with slender tipped antennae and flat vector rendering (no glow halo or glass effect).
 */
export function CatalystButterflyIcon({ className = "size-10" }: CatalystButterflyIconProps) {
  return (
    <svg
      viewBox="0 0 120 120"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-label="AI Catalyst butterfly emblem"
      role="img"
    >
      <g transform="rotate(-24 60 62)">
        {/* Slender Antennae */}
        <path
          d="M55 36C51 27 47 21 43 17"
          stroke="#EBA4D8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <path
          d="M65 36C69 27 73 21 77 17"
          stroke="#EBA4D8"
          strokeWidth="2.4"
          strokeLinecap="round"
        />
        <circle cx="42" cy="16" r="2.6" fill="#CFE2FC" />
        <circle cx="78" cy="16" r="2.6" fill="#CFE2FC" />

        {/* Left Upper Forewing */}
        <path
          d="M56 52C44 35 16 28 12 46C8 62 24 72 48 64L56 59Z"
          fill="#ECA1D6"
        />
        <path
          d="M50 53C40 41 21 38 19 49C17 59 29 65 46 59Z"
          fill="#CFE2FC"
        />

        {/* Right Upper Forewing (swept slightly wider) */}
        <path
          d="M64 52C75 30 105 26 109 47C112 65 92 73 69 64L64 59Z"
          fill="#F4AADF"
        />
        <path
          d="M69 53C78 38 98 37 100 49C102 61 88 65 71 59Z"
          fill="#D7E6FF"
        />

        {/* Left Lower Hindwing */}
        <path
          d="M56 62C42 66 26 83 32 97C38 109 53 98 57 74Z"
          fill="#E89BD3"
        />
        <ellipse
          cx="40"
          cy="89"
          rx="6.5"
          ry="9.5"
          transform="rotate(20 40 89)"
          fill="#DFC7F2"
        />

        {/* Right Lower Hindwing */}
        <path
          d="M64 62C78 66 95 82 90 96C84 108 68 97 63 74Z"
          fill="#EF9FD8"
        />
        <ellipse
          cx="81"
          cy="88"
          rx="6.5"
          ry="9.5"
          transform="rotate(-20 81 88)"
          fill="#E4CDF4"
        />

        {/* Central Body Capsule */}
        <ellipse cx="60" cy="56" rx="5.2" ry="20" fill="#F29EDB" />
        <path
          d="M60 36C62.8 36 65.2 44.5 65.2 56C65.2 67.5 62.8 76 60 76C61.6 69 62 43 60 36Z"
          fill="#E58CCD"
        />
      </g>
    </svg>
  );
}
