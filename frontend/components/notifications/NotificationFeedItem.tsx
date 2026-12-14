"use client";

import React, { useState } from "react";
import {
  Bell,
  Calendar,
  FileText,
  Flame,
  GraduationCap,
  Trash2,
  UserPlus,
} from "lucide-react";

import type { NotificationItem } from "@/contexts/NotificationContext";
import PeerAvatar from "@/components/social/PeerAvatar";

/** Strips legacy leading emoji prefixes (e.g. rocket/fire/cap) for crisp editorial titles. */
export function stripLeadingEmoji(raw: string): string {
  return String(raw || "")
    .replace(/^[\p{Extended_Pictographic}\uFE0F\u200D\s]+/u, "")
    .trim() || String(raw || "");
}

/** Splits notification items into Today vs Earlier buckets matching the clean grouped feed. */
export function splitNotificationsByPeriod(items: NotificationItem[]): {
  today: NotificationItem[];
  earlier: NotificationItem[];
} {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayCutoff = startOfToday.getTime();

  const today: NotificationItem[] = [];
  const earlier: NotificationItem[] = [];

  for (const item of items) {
    const ts = item.createdAt ?? 0;
    if (ts >= todayCutoff) {
      today.push(item);
    } else {
      earlier.push(item);
    }
  }

  return { today, earlier };
}

function NotificationLeadingMedia({ notif }: { notif: NotificationItem }) {
  const [imgFailed, setImgFailed] = useState(false);
  const meta = (notif.metadata || {}) as Record<string, any>;
  const imageUrl = String(meta.image_url || "").trim();
  const kind = String(meta.kind || "");

  const actorAvatar = String(meta.viewer_avatar_url || meta.actor_avatar_url || "").trim();
  const actorName = String(meta.viewer_name || meta.actor_name || "").trim();

  if (
    imageUrl &&
    !imgFailed &&
    (notif.type === "event" || notif.type === "scholarship" || meta.source_type === "event" || meta.source_type === "scholarship")
  ) {
    return (
      <div className="w-11 h-11 rounded-xl overflow-hidden bg-[#20222A] shrink-0">
        <img
          src={imageUrl}
          alt={stripLeadingEmoji(notif.title)}
          onError={() => setImgFailed(true)}
          className="w-full h-full object-cover object-center"
        />
      </div>
    );
  }

  if (notif.type === "profile_view" || kind === "profile_view" || kind === "follow" || kind === "nudge") {
    return (
      <PeerAvatar
        src={actorAvatar || null}
        name={actorName || stripLeadingEmoji(notif.title)}
        sizeClass="w-11 h-11"
        textClass="text-xs"
        tone="neutral"
        borderless={true}
      />
    );
  }

  let Icon = Bell;
  if (notif.type === "event") Icon = Calendar;
  else if (notif.type === "scholarship") Icon = GraduationCap;
  else if (notif.type === "streak") Icon = Flame;
  else if (notif.type === "resume") Icon = FileText;
  else if (kind === "follow") Icon = UserPlus;

  return (
    <div className="w-11 h-11 rounded-full bg-[#20222A] text-neutral-200 flex items-center justify-center shrink-0">
      <Icon className="w-4 h-4" strokeWidth={1.9} />
    </div>
  );
}

interface NotificationFeedRowProps {
  notif: NotificationItem;
  onSelect: (notif: NotificationItem) => void;
  onDelete: (id: string) => void;
  compact?: boolean;
}

/** Shared non-glass, glow-free notification row used by both /notifications and NotificationPanel. */
export function NotificationFeedRow({
  notif,
  onSelect,
  onDelete,
  compact = false,
}: NotificationFeedRowProps) {
  const cleanTitle = stripLeadingEmoji(notif.title);

  return (
    <div
      className={`group flex items-center justify-between gap-3 transition-colors ${
        compact ? "px-3.5 py-3" : "px-4 py-3.5"
      } ${!notif.isRead ? "bg-[#171920] hover:bg-[#1D1F28]" : "hover:bg-[#191B22]"}`}
    >
      <button
        type="button"
        onClick={() => onSelect(notif)}
        className="flex-1 flex items-center gap-3.5 text-left cursor-pointer min-w-0"
      >
        <NotificationLeadingMedia notif={notif} />

        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <p
              className={`text-[13px] sm:text-sm truncate ${
                !notif.isRead ? "font-bold text-white" : "font-semibold text-neutral-200"
              }`}
            >
              {cleanTitle}
            </p>
            {!notif.isRead && (
              <span
                aria-label="Unread notification"
                className="w-2 h-2 rounded-full bg-[#D5FF38] shrink-0"
              />
            )}
          </div>
          <p className="text-xs text-neutral-400 truncate mt-0.5 leading-snug">
            {notif.description}
            {notif.time ? ` · ${notif.time}` : ""}
          </p>
        </div>
      </button>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onDelete(notif.id);
        }}
        className="opacity-0 group-hover:opacity-100 p-1.5 rounded-lg hover:bg-[#252834] text-neutral-500 hover:text-red-400 transition-opacity cursor-pointer shrink-0"
        title="Delete notification"
        aria-label="Delete notification"
      >
        <Trash2 className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
