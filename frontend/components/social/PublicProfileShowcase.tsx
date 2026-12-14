"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookmarkCheck,
  Code2,
  ExternalLink,
  Flame,
  GraduationCap,
  Lock,
  MapPin,
  Sparkles,
  Target,
  Trophy,
  Users,
  Video,
  Loader2,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import { deriveDisplayHandle } from "@/lib/validation";
import { usePricingModal } from "@/contexts/PricingModalContext";
import { savePlaylist } from "@/lib/api/playlists";
import { fetchPublicProfile, nudgeFriend } from "@/lib/api/social";
import type {
  FollowActionResponse,
  PublicProfileDetail,
  PublicSavedPlaylistItem,
  SolvedBreakdown,
} from "@/types/social";
import PeerAvatar from "./PeerAvatar";
import FollowButton from "./FollowButton";
import { FocusCity } from "@/components/ui/focus-city";

type ProfileTab = "overview" | "coding" | "videos";

function QuestionsSolvedSection({ breakdown }: { breakdown: SolvedBreakdown }) {
  const leetcodeTotal = breakdown.leetcode_total ?? breakdown.dsa_total ?? 0;
  const easyPct = leetcodeTotal > 0 ? Math.round((breakdown.easy_solved / leetcodeTotal) * 100) : 0;
  const medPct = leetcodeTotal > 0 ? Math.round((breakdown.medium_solved / leetcodeTotal) * 100) : 0;
  const hardPct = leetcodeTotal > 0 ? Math.max(0, 100 - easyPct - medPct) : 0;

  return (
    <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 sm:p-6 space-y-5">
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
            Questions Solved Breakdown
          </h2>
          <p className="text-xs text-slate-500 dark:text-neutral-400">
            Live LeetCode counts &amp; placement prep accuracy
          </p>
        </div>
        <span className="px-3 py-1 rounded-full bg-slate-100 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] text-xs font-extrabold text-slate-900 dark:text-[#D5FF38] whitespace-nowrap shrink-0">
          {breakdown.total_solved} Total
        </span>
      </div>

      {/* 1. LeetCode Count + Easy / Medium / Hard */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
          LeetCode
        </p>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-[#0F172A] dark:text-[#D5FF38]">
              LeetCode Total
            </span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {leetcodeTotal}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-emerald-500">Easy</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.easy_solved}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-amber-500">Medium</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.medium_solved}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-rose-500">Hard</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.hard_solved}
            </p>
          </div>
        </div>

        {leetcodeTotal > 0 && (
          <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] overflow-hidden flex">
            <div style={{ width: `${easyPct}%` }} className="bg-emerald-500 h-full" />
            <div style={{ width: `${medPct}%` }} className="bg-amber-400 h-full" />
            <div style={{ width: `${hardPct}%` }} className="bg-rose-500 h-full" />
          </div>
        )}
      </div>

      {/* 2. Aptitude, Reasoning & Verbal Ability */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 dark:text-neutral-400">
          Aptitude, Reasoning &amp; Verbal Ability
        </p>
        <div className="grid grid-cols-3 gap-3">
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-sky-500 dark:text-sky-400">Aptitude</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.aptitude_solved}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-emerald-500 dark:text-emerald-400">Reasoning</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.reasoning_solved}
            </p>
          </div>
          <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730]">
            <span className="text-[11px] font-bold text-amber-500 dark:text-amber-400">Verbal Ability</span>
            <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
              {breakdown.verbal_solved}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

interface PublicProfileShowcaseProps {
  identifier: string;
}

/** Public / friend learning profile page adapting the desktop 8+4 reference card structure. */
export default function PublicProfileShowcase({ identifier }: PublicProfileShowcaseProps) {
  const router = useRouter();
  const { session, isLoading: authLoading } = useAuth();
  const { openPricingModal } = usePricingModal();
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const [nudgeStatus, setNudgeStatus] = useState<string | null>(null);
  const [savingPlaylistIds, setSavingPlaylistIds] = useState<Record<string, boolean>>({});
  const [savedPlaylistIds, setSavedPlaylistIds] = useState<Record<string, boolean>>({});
  const [playlistFeedback, setPlaylistFeedback] = useState<string | null>(null);

  const profileQueryKey = ["public-profile", identifier, session?.user_id || "guest"] as const;
  const {
    data = null,
    isLoading: queryLoading,
    error: queryError,
    refetch,
  } = useQuery<PublicProfileDetail>({
    queryKey: profileQueryKey,
    queryFn: () => fetchPublicProfile(identifier),
    enabled: !authLoading,
    staleTime: 45_000,
    gcTime: 5 * 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });

  const loading = authLoading || queryLoading;
  const errorMsg = queryError ? ((queryError as Error)?.message || "Unable to load profile.") : null;

  const handleFollowUpdated = (res: FollowActionResponse) => {
    queryClient.setQueryData<PublicProfileDetail>(profileQueryKey, (prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        relationship: {
          ...prev.relationship,
          is_following: res.is_following,
          follows_you: res.follows_you,
          is_mutual: res.is_mutual,
          followers_count: res.followers_count,
        },
      };
    });
    void queryClient.invalidateQueries({ queryKey: ["friends-hub"] });
    void queryClient.invalidateQueries({ queryKey: ["recommended-peers"] });
    void queryClient.invalidateQueries({ queryKey: ["discover-peers"] });
    // Reload full payload if mutual status just unlocked a private profile
    if (data?.is_locked && res.is_mutual) {
      void refetch();
    }
  };

  const handleSendNudge = async () => {
    if (!data || !session?.user_id || nudgeBusy || data.nudged_today) return;
    setNudgeBusy(true);
    setNudgeStatus(null);
    try {
      const res = await nudgeFriend(data.profile.id);
      setNudgeStatus(res.message);
      queryClient.setQueryData<PublicProfileDetail>(profileQueryKey, (prev) =>
        prev ? { ...prev, nudged_today: true } : prev
      );
    } catch (err: any) {
      setNudgeStatus(err?.message || "Could not send streak nudge.");
    } finally {
      setNudgeBusy(false);
    }
  };

  const handleClonePlaylist = async (pl: PublicSavedPlaylistItem) => {
    if (!session?.user_id) {
      router.push("/login");
      return;
    }
    if (savingPlaylistIds[pl.playlist_id] || savedPlaylistIds[pl.playlist_id]) return;

    setSavingPlaylistIds((prev) => ({ ...prev, [pl.playlist_id]: true }));
    setPlaylistFeedback(null);
    try {
      await savePlaylist(
        {
          id: pl.playlist_id,
          title: pl.title,
          channel: pl.channel,
          description: pl.description,
          level: pl.level,
          video_count: pl.video_count,
          duration: pl.duration,
          playlist_url: pl.playlist_url,
          thumbnail: pl.thumbnail,
          source: pl.source === "csv" ? "csv" : "youtube",
        },
        pl.skill_query || pl.title
      );
      setSavedPlaylistIds((prev) => ({ ...prev, [pl.playlist_id]: true }));
      setPlaylistFeedback(`Saved "${pl.title}" to your learning library.`);
    } catch (err: any) {
      if (err?.status === 403 || err?.code === "LIMIT_REACHED") {
        openPricingModal?.();
      } else {
        setPlaylistFeedback(err?.message || "Failed to save playlist.");
      }
    } finally {
      setSavingPlaylistIds((prev) => ({ ...prev, [pl.playlist_id]: false }));
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1100px] mx-auto py-8 space-y-5 animate-pulse">
        <div className="h-6 w-32 rounded-lg bg-slate-200 dark:bg-[#18191E]" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-64 rounded-[24px] bg-slate-100 dark:bg-[#18191E]" />
            <div className="h-44 rounded-[24px] bg-slate-100 dark:bg-[#18191E]" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            <div className="h-44 rounded-[24px] bg-slate-100 dark:bg-[#18191E]" />
            <div className="h-36 rounded-[24px] bg-slate-100 dark:bg-[#18191E]" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] flex items-center justify-center">
          <Users className="w-6 h-6 text-slate-400" />
        </div>
        <h1 className="text-xl font-black text-slate-900 dark:text-white">
          {errorMsg || "Learner Profile Not Found"}
        </h1>
        <p className="text-sm text-slate-500 dark:text-neutral-400">
          This username may have changed or the profile is unavailable.
        </p>
        <Link
          href="/friends"
          className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#D5FF38] text-black font-bold text-xs sm:text-sm"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Back to Friends Hub</span>
        </Link>
      </div>
    );
  }

  const { profile, relationship, stats, vibe_match, solved_breakdown, coding_profiles, saved_playlists, currently_learning, focus_days } = data;
  const displayHandle = deriveDisplayHandle(profile.username, profile.full_name, profile.id, profile.handle);
  const locationText = [profile.city, profile.state, profile.country].filter(Boolean).join(", ");
  const hasLongAbout = profile.about.length > 260;
  const visibleAbout =
    hasLongAbout && !aboutExpanded ? `${profile.about.slice(0, 260).trimEnd()}...` : profile.about;
  const portraitSrc = String(profile.avatar_url || "").trim();
  const hasPortraitPhoto =
    portraitSrc.startsWith("https://") ||
    portraitSrc.startsWith("http://") ||
    portraitSrc.startsWith("data:image/");
  const portraitInitials =
    profile.full_name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0]?.toUpperCase() || "")
      .join("") || "SC";
  const quickHighlightTiles = [
    {
      key: "videos",
      label: "Saved Videos",
      value:
        data.privacy.show_saved_playlists || data.is_own_profile
          ? `${saved_playlists.length} playlists`
          : "Hidden",
      tab: "videos" as ProfileTab,
      icon: <Video className="w-4 h-4 sm:w-5 sm:h-5 text-[#D5FF38] shrink-0" />,
    },
    {
      key: "solved",
      label: "Solved Qs",
      value: solved_breakdown ? `${solved_breakdown.total_solved} solved` : "Hidden",
      tab: "coding" as ProfileTab,
      icon: <Target className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 shrink-0" />,
    },
    {
      key: "coding",
      label: "Coding Links",
      value:
        data.privacy.show_coding_stats || data.is_own_profile
          ? `${coding_profiles.length} linked`
          : "Hidden",
      tab: "coding" as ProfileTab,
      icon: <Code2 className="w-4 h-4 sm:w-5 sm:h-5 text-sky-400 shrink-0" />,
    },
  ];

  const followersSummaryPill = (
    <div className="px-2.5 sm:px-3 py-1.5 sm:py-2 rounded-xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] text-[11px] sm:text-xs font-bold text-slate-700 dark:text-neutral-300 inline-flex items-center gap-1.5 sm:gap-2 whitespace-nowrap shrink-0">
      <span>{relationship.followers_count} followers</span>
      <span className="text-slate-400">·</span>
      <span>{relationship.following_count} following</span>
      {!data.is_own_profile && relationship.mutual_count > 0 && (
        <span className="inline-flex items-center gap-1.5 sm:gap-2">
          <span className="text-slate-400">·</span>
          <span className="text-emerald-600 dark:text-emerald-400">
            {relationship.mutual_count} mutual
          </span>
        </span>
      )}
    </div>
  );

  const followAndNudgeActions = !data.is_own_profile ? (
    <div className="flex flex-wrap items-center gap-2.5">
      <FollowButton
        targetUserId={profile.id}
        isFollowing={relationship.is_following}
        isMutual={relationship.is_mutual}
        onChanged={handleFollowUpdated}
      />

      {relationship.is_following && !data.is_locked && (
        <button
          type="button"
          onClick={handleSendNudge}
          disabled={nudgeBusy || data.nudged_today}
          className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:cursor-default ${
            data.nudged_today
              ? "bg-slate-100 dark:bg-[#111216] border-slate-200 dark:border-[#252730] text-slate-400"
              : "bg-amber-50 dark:bg-[#241C11] hover:bg-amber-100 dark:hover:bg-[#2E2314] border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
          }`}
        >
          {nudgeBusy ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Flame className="w-3.5 h-3.5" />
          )}
          <span>{data.nudged_today ? "Nudged Today" : "Nudge Streak"}</span>
        </button>
      )}
    </div>
  ) : null;

  return (
    <div className="max-w-[1100px] mx-auto pb-16 space-y-5">
      {/* Top Breadcrumb Bar */}
      <div className="flex items-center justify-between gap-3">
        <Link
          href="/friends"
          className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span>Friends &amp; Peers</span>
        </Link>

        {data.is_own_profile && (
          <Link
            href="/profile"
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] text-xs font-bold text-slate-900 dark:text-white hover:border-[#D5FF38] transition-colors"
          >
            <span>Edit My Profile</span>
          </Link>
        )}
      </div>

      {/* Main Two-Column Reference Grid (8 cols Left + 4 cols Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ── LEFT COLUMN (Hero Card + Tabbed Details) ── */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Hero Identity Card (Photo-Overlay Portrait + Vertical Feature Stack, without Projects or Message) */}
          <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-4 sm:p-5 space-y-3.5">
            <div
              className={`grid gap-2.5 sm:gap-4 items-stretch ${
                data.is_locked
                  ? "grid-cols-1"
                  : "grid-cols-[minmax(0,1.06fr)_minmax(0,1fr)] sm:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]"
              }`}
            >
              {/* Left Portrait Card with @handle / Name / Role overlaid at bottom-left */}
              <div className="relative min-h-[216px] sm:min-h-[248px] rounded-[22px] overflow-hidden bg-slate-200 dark:bg-[#1E2028] border border-slate-200 dark:border-[#2C2F3A]">
                {hasPortraitPhoto ? (
                  <img
                    src={portraitSrc}
                    alt={profile.full_name}
                    className="w-full h-full object-cover object-center absolute inset-0"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center pb-14 select-none">
                    <span className="text-4xl sm:text-5xl font-black tracking-tight text-slate-600 dark:text-neutral-300">
                      {portraitInitials}
                    </span>
                  </div>
                )}

                {relationship.is_mutual && (
                  <span className="absolute top-3 left-3 inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#11241B] border border-emerald-700 text-emerald-300 text-[10.5px] font-bold">
                    <Users className="w-3 h-3" />
                    <span>Mutual</span>
                  </span>
                )}

                <div
                  className="absolute inset-x-0 bottom-0 p-3.5 sm:p-4 pt-12"
                  style={{
                    background:
                      "linear-gradient(to top, rgba(9, 10, 13, 0.94) 0%, rgba(9, 10, 13, 0.58) 55%, rgba(9, 10, 13, 0) 100%)",
                  }}
                >
                  {displayHandle && (
                    <h1 className="text-sm sm:text-lg font-black text-white tracking-tight truncate">
                      @{displayHandle}
                    </h1>
                  )}
                  <p className="text-xs sm:text-sm font-bold text-white/95 truncate">
                    {profile.full_name}
                  </p>
                  <p className="text-[11px] sm:text-xs font-medium text-neutral-300 truncate">
                    {profile.headline || "Learner"}
                  </p>
                </div>
              </div>

              {/* Right Vertical Cards (Saved Videos, Solved Qs, Coding Links — no Projects) */}
              {!data.is_locked && (
                <div className="flex flex-col justify-between gap-2 sm:gap-2.5 min-w-0">
                  {quickHighlightTiles.map((tile) => (
                    <button
                      key={tile.key}
                      type="button"
                      onClick={() => setActiveTab(tile.tab)}
                      className="flex-1 w-full text-left px-2.5 sm:px-4 py-2.5 sm:py-3 rounded-[18px] bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] hover:border-[#D5FF38] transition-colors cursor-pointer flex items-center justify-between gap-1.5 sm:gap-2.5 min-w-0"
                    >
                      <div className="min-w-0">
                        <p className="text-[11.5px] sm:text-sm font-extrabold text-slate-900 dark:text-white leading-tight truncate">
                          {tile.label}
                        </p>
                        <p className="text-[10.5px] sm:text-xs font-medium text-slate-500 dark:text-neutral-400 mt-0.5 truncate">
                          {tile.value}
                        </p>
                      </div>
                      <span className="w-7 h-7 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#252730] flex items-center justify-center shrink-0">
                        {tile.icon}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Connections + Follow Action Row (No Message, No Share) */}
            <div className="space-y-2 pt-0.5">
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                {followersSummaryPill}
                {followAndNudgeActions}
              </div>

              {(profile.college || locationText) && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] sm:text-xs text-slate-500 dark:text-neutral-400">
                  {profile.college && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-[#D5FF38] shrink-0" />
                      <span>{profile.college}</span>
                    </span>
                  )}
                  {locationText && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>{locationText}</span>
                    </span>
                  )}
                </div>
              )}
            </div>

            {nudgeStatus && (
              <p className="text-xs font-semibold text-amber-600 dark:text-amber-300">
                {nudgeStatus}
              </p>
            )}
          </section>

          {/* Locked / Private Profile State */}
          {data.is_locked ? (
            <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] flex items-center justify-center">
                <Lock className="w-5 h-5 text-slate-400" />
              </div>
              <h2 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white">
                This Study Profile is Private
              </h2>
              <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 max-w-md mx-auto">
                Streaks, saved playlists, solved questions, and coding profiles are visible once you
                both follow each other as mutual friends.
              </p>
            </section>
          ) : (
            <>
              {/* Clean Segmented Tabs */}
              <div
                role="tablist"
                aria-label="Profile sections"
                className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
              >
                {(
                  [
                    { id: "overview", label: "Overview" },
                    { id: "coding", label: "Coding & Solved" },
                    { id: "videos", label: `Saved Videos (${saved_playlists.length})` },
                  ] as const
                ).map((tab) => {
                  const active = activeTab === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setActiveTab(tab.id)}
                      className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-bold whitespace-nowrap transition-all cursor-pointer ${
                        active
                          ? "bg-[#D5FF38] text-black"
                          : "bg-white dark:bg-[#18191E] text-slate-600 dark:text-neutral-300 border border-slate-200 dark:border-[#262830] hover:border-[#D5FF38]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>

              {/* Tab Content */}
              {activeTab === "overview" && (
                <div className="space-y-4">
                  {/* About Card */}
                  <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 sm:p-6">
                    <h2 className="text-base font-extrabold text-slate-900 dark:text-white mb-2.5">
                      About
                    </h2>
                    {profile.about ? (
                      <p className="text-sm text-slate-600 dark:text-neutral-300 leading-relaxed whitespace-pre-line">
                        {visibleAbout}
                        {hasLongAbout && (
                          <button
                            type="button"
                            onClick={() => setAboutExpanded((prev) => !prev)}
                            className="ml-1.5 font-bold text-[#0F172A] dark:text-[#D5FF38] hover:underline cursor-pointer"
                          >
                            {aboutExpanded ? "show less" : "more"}
                          </button>
                        )}
                      </p>
                    ) : (
                      <p className="text-xs sm:text-sm text-slate-400 dark:text-neutral-500">
                        No bio added yet.
                      </p>
                    )}
                  </section>

                  {/* Questions Solved Overview */}
                  {solved_breakdown && <QuestionsSolvedSection breakdown={solved_breakdown} />}

                  {/* Peer Aptitude, Reasoning & Verbal Ability Focus City */}
                  {(data.is_own_profile || data.privacy.show_practice_stats) && (
                    <FocusCity
                      days={focus_days || []}
                      compact
                      title="Placement Prep Focus City"
                      description="Aptitude, Reasoning & Verbal Ability practice"
                    />
                  )}
                </div>
              )}

              {activeTab === "coding" && (
                <div className="space-y-4">
                  {/* Questions Solved Detailed Card */}
                  {solved_breakdown ? (
                    <QuestionsSolvedSection breakdown={solved_breakdown} />
                  ) : (
                    <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-6 text-center text-xs text-slate-500 dark:text-neutral-400">
                      This learner chose to hide their solved questions breakdown.
                    </section>
                  )}

                  {/* Coding Platform Cards */}
                  {coding_profiles.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {coding_profiles.map((cp) => (
                        <div
                          key={cp.platform}
                          className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 flex flex-col justify-between gap-4"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div>
                              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white">
                                {cp.label}
                              </h3>
                              {cp.handle && (
                                <p className="text-xs font-semibold text-slate-500 dark:text-neutral-400 mt-0.5">
                                  @{cp.handle}
                                </p>
                              )}
                            </div>
                            {cp.url && (
                              <a
                                href={cp.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] hover:bg-[#D5FF38] hover:text-black hover:border-[#D5FF38] text-xs font-bold text-slate-700 dark:text-neutral-200 transition-colors"
                              >
                                <span>Visit</span>
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>

                          {cp.summary && (
                            <p className="text-xs font-semibold text-slate-700 dark:text-neutral-300">
                              {cp.summary}
                            </p>
                          )}

                          {Object.keys(cp.metrics).length > 0 && (
                            <div className="flex flex-wrap gap-2">
                              {Object.entries(cp.metrics)
                                .slice(0, 4)
                                .map(([k, val]) => (
                                  <span
                                    key={k}
                                    className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] text-[11px] font-bold text-slate-600 dark:text-neutral-300"
                                  >
                                    {k.replace(/_/g, " ")}: {String(val)}
                                  </span>
                                ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  ) : (
                    <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-6 text-center text-xs text-slate-500 dark:text-neutral-400">
                      No public coding profiles linked yet.
                    </section>
                  )}
                </div>
              )}

              {activeTab === "videos" && (
                <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 sm:p-6 space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                        Saved Learning Playlists
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-neutral-400">
                        Save any playlist directly into your own Learning Library
                      </p>
                    </div>
                  </div>

                  {playlistFeedback && (
                    <div className="px-3.5 py-2.5 rounded-xl bg-emerald-50 dark:bg-[#11241B] border border-emerald-200 dark:border-emerald-800 text-xs font-bold text-emerald-700 dark:text-emerald-300">
                      {playlistFeedback}
                    </div>
                  )}

                  {!(data.privacy.show_saved_playlists || data.is_own_profile) ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 py-4 text-center">
                      Saved videos are hidden by this learner&apos;s privacy settings.
                    </p>
                  ) : saved_playlists.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 py-4 text-center">
                      No saved playlists shared yet.
                    </p>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      {saved_playlists.map((pl) => {
                        const isSaved = Boolean(savedPlaylistIds[pl.playlist_id]);
                        const isSaving = Boolean(savingPlaylistIds[pl.playlist_id]);
                        return (
                          <div
                            key={pl.playlist_id}
                            className="rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] overflow-hidden flex flex-col justify-between"
                          >
                            <div>
                              <div className="relative h-32 w-full bg-[#18191E] overflow-hidden">
                                {pl.thumbnail ? (
                                  <img
                                    src={pl.thumbnail}
                                    alt={pl.title}
                                    className="w-full h-full object-cover"
                                  />
                                ) : (
                                  <div className="w-full h-full flex items-center justify-center">
                                    <Video className="w-8 h-8 text-neutral-600" />
                                  </div>
                                )}
                                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black text-[10px] font-bold text-white border border-[#2A2C34]">
                                  {pl.watched_videos} watched · {pl.video_count} videos
                                </span>
                              </div>
                              <div className="p-3.5">
                                <h3 className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white line-clamp-2 leading-snug">
                                  {pl.title}
                                </h3>
                                <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1 truncate">
                                  {pl.channel || pl.skill_query || "Curated Track"}
                                </p>
                              </div>
                            </div>

                            <div className="px-3.5 pb-3.5 flex items-center gap-2">
                              {!data.is_own_profile && (
                                <button
                                  type="button"
                                  onClick={() => void handleClonePlaylist(pl)}
                                  disabled={isSaving || isSaved}
                                  className={`flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl text-xs font-extrabold transition-all cursor-pointer disabled:cursor-default ${
                                    isSaved
                                      ? "bg-emerald-50 dark:bg-[#11241B] border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                                      : "bg-[#D5FF38] hover:bg-[#c5ef2a] text-black"
                                  }`}
                                >
                                  {isSaving ? (
                                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                  ) : isSaved ? (
                                    <BookmarkCheck className="w-3.5 h-3.5" />
                                  ) : (
                                    <Bookmark className="w-3.5 h-3.5" />
                                  )}
                                  <span>{isSaved ? "Saved" : "Save Playlist"}</span>
                                </button>
                              )}

                              {pl.playlist_url && (
                                <a
                                  href={pl.playlist_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  aria-label={`Open ${pl.title}`}
                                  className="p-2 rounded-xl bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#2A2C34] text-slate-700 dark:text-neutral-200 hover:border-[#D5FF38]"
                                >
                                  <ExternalLink className="w-3.5 h-3.5" />
                                </a>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              )}

            </>
          )}
        </div>

        {/* ── RIGHT RAIL (Matches Reference Image 2x2 Stats + Vibe Match + Currently Learning) ── */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 1. Compact 3-Stat Grid (Streak, Solved, Badges — Level/XP removed) */}
          <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-4 sm:p-5">
            <div className="grid grid-cols-3 gap-2.5">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] flex flex-col items-start gap-2">
                <span className="w-8 h-8 rounded-xl bg-amber-50 dark:bg-[#241C11] border border-amber-200 dark:border-amber-900 text-amber-500 flex items-center justify-center shrink-0">
                  <Flame className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Streak
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                    {data.is_locked ? "--" : `${stats.streak_days}d`}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] flex flex-col items-start gap-2">
                <span className="w-8 h-8 rounded-xl bg-emerald-50 dark:bg-[#11241B] border border-emerald-200 dark:border-emerald-900 text-emerald-400 flex items-center justify-center shrink-0">
                  <Trophy className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Solved
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                    {data.is_locked ? "--" : stats.problems_solved}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] flex flex-col items-start gap-2">
                <span className="w-8 h-8 rounded-xl bg-sky-50 dark:bg-[#121F2A] border border-sky-200 dark:border-sky-900 text-sky-400 flex items-center justify-center shrink-0">
                  <Award className="w-4 h-4" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Badges
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white tabular-nums">
                    {data.is_locked ? "--" : stats.badges_count}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Study / Vibe Match Card */}
          {!data.is_locked && (
            <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#D5FF38]" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Study Match
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 dark:bg-[#11241B] border border-emerald-200 dark:border-emerald-800 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {vibe_match.match_label}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <PeerAvatar
                  src={vibe_match.viewer_avatar_url}
                  name={vibe_match.viewer_initials}
                  tone="neutral"
                  sizeClass="w-9 h-9"
                  textClass="text-xs"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-center text-lg font-black text-emerald-500 leading-none mb-1.5">
                    {vibe_match.match_percent}%
                  </p>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, vibe_match.match_percent)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#D5FF38]"
                    />
                  </div>
                </div>
                <PeerAvatar
                  src={profile.avatar_url}
                  name={profile.full_name}
                  tone="neutral"
                  sizeClass="w-9 h-9"
                  textClass="text-xs"
                />
              </div>

              {vibe_match.shared_skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {vibe_match.shared_skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] text-[11px] font-bold text-slate-700 dark:text-neutral-300"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              )}
            </section>
          )}

          {/* 3. Currently Learning / Tech Stack */}
          {!data.is_locked && (
            <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Currently Learning
              </h2>
              {currently_learning.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {currently_learning.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] text-xs font-bold text-slate-800 dark:text-neutral-200"
                    >
                      {skill}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-slate-400 dark:text-neutral-500">
                  No skills added yet.
                </p>
              )}
            </section>
          )}

          {/* 4. Compact Coding Profiles Strip below Currently Learning */}
          {!data.is_locked && coding_profiles.length > 0 && (
            <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-4 sm:p-5 space-y-2.5">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                  Coding Profiles
                </h2>
                <button
                  type="button"
                  onClick={() => setActiveTab("coding")}
                  className="text-[11px] font-bold text-slate-500 dark:text-[#D5FF38] hover:underline cursor-pointer"
                >
                  View details
                </button>
              </div>
              <div className="space-y-2">
                {coding_profiles.map((cp) => (
                  <div
                    key={cp.platform}
                    className="px-3 py-2.5 rounded-xl bg-slate-50 dark:bg-[#111216] border border-slate-200 dark:border-[#252730] flex items-center justify-between gap-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-extrabold text-slate-900 dark:text-white truncate">
                        {cp.label}
                      </p>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                        {cp.summary || (cp.handle ? `@${cp.handle}` : "Profile linked")}
                      </p>
                    </div>
                    {cp.url && (
                      <a
                        href={cp.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Open ${cp.label}`}
                        className="p-1.5 rounded-lg bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#2A2C34] text-slate-700 dark:text-white hover:border-[#D5FF38] shrink-0"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}
        </aside>
      </div>
    </div>
  );
}
