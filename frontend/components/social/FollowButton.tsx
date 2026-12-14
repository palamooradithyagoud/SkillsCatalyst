"use client";

import React, { useState } from "react";
import { UserPlus, UserCheck, Users, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { followUser, unfollowUser } from "@/lib/api/social";
import type { FollowActionResponse } from "@/types/social";

interface FollowButtonProps {
  targetUserId: string;
  isFollowing: boolean;
  isMutual?: boolean;
  compact?: boolean;
  onChanged?: (res: FollowActionResponse) => void;
}

/** Stateful optimistic Follow / Following / Mutual button backed by social endpoints. */
export default function FollowButton({
  targetUserId,
  isFollowing,
  isMutual = false,
  compact = false,
  onChanged,
}: FollowButtonProps) {
  const { session } = useAuth();
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  if (session?.user_id && session.user_id === targetUserId) {
    return null;
  }

  const handleToggle = async (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();

    if (!session?.user_id) {
      router.push("/login");
      return;
    }
    if (busy) return;

    setBusy(true);
    try {
      const res = isFollowing
        ? await unfollowUser(targetUserId)
        : await followUser(targetUserId);
      onChanged?.(res);
    } catch (err) {
      console.warn("[FollowButton] Failed toggling follow state:", err);
    } finally {
      setBusy(false);
    }
  };

  const sizeStyles = compact
    ? "px-3 py-1.5 text-xs rounded-xl gap-1.5"
    : "px-5 py-2.5 text-xs sm:text-sm rounded-xl gap-2";

  if (isFollowing) {
    return (
      <button
        type="button"
        onClick={handleToggle}
        disabled={busy}
        aria-pressed="true"
        aria-label={isMutual ? "Mutual friend - click to unfollow" : "Following - click to unfollow"}
        className={`inline-flex items-center justify-center font-bold border transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${sizeStyles} ${
          isMutual
            ? "bg-emerald-50 dark:bg-[#11241B] border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-[#152E22]"
            : "bg-slate-100 dark:bg-[#111216] border-slate-200 dark:border-[#2A2C34] text-slate-900 dark:text-white hover:bg-slate-200 dark:hover:bg-[#23252C]"
        }`}
      >
        {busy ? (
          <Loader2 className="w-3.5 h-3.5 animate-spin" />
        ) : isMutual ? (
          <Users className="w-3.5 h-3.5" />
        ) : (
          <UserCheck className="w-3.5 h-3.5" />
        )}
        <span>{isMutual ? "Friends" : "Following"}</span>
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handleToggle}
      disabled={busy}
      aria-pressed="false"
      aria-label="Follow learner"
      className={`inline-flex items-center justify-center font-extrabold bg-[#D5FF38] hover:bg-[#c5ef2a] text-black shadow-xs transition-all active:scale-95 cursor-pointer disabled:opacity-60 ${sizeStyles}`}
    >
      {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <UserPlus className="w-3.5 h-3.5" />}
      <span>Follow</span>
    </button>
  );
}
