"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  Award,
  Bookmark,
  BookmarkCheck,
  Check,
  Code2,
  ExternalLink,
  Flame,
  FolderGit2,
  GraduationCap,
  Lock,
  MapPin,
  Share2,
  Sparkles,
  Target,
  Trophy,
  Users,
  Video,
  Zap,
  Loader2,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import { usePricingModal } from "@/contexts/PricingModalContext";
import { savePlaylist } from "@/lib/api/playlists";
import { fetchPublicProfile, nudgeFriend } from "@/lib/api/social";
import type {
  FollowActionResponse,
  PublicProfileDetail,
  PublicSavedPlaylistItem,
} from "@/types/social";
import PeerAvatar from "./PeerAvatar";
import FollowButton from "./FollowButton";

type ProfileTab = "overview" | "coding" | "videos" | "projects";

interface PublicProfileShowcaseProps {
  identifier: string;
}

/** Public / friend learning profile page adapting the desktop 8+4 reference card structure. */
export default function PublicProfileShowcase({ identifier }: PublicProfileShowcaseProps) {
  const router = useRouter();
  const { session } = useAuth();
  const { openPricingModal } = usePricingModal();

  const [data, setData] = useState<PublicProfileDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ProfileTab>("overview");
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [nudgeBusy, setNudgeBusy] = useState(false);
  const [nudgeStatus, setNudgeStatus] = useState<string | null>(null);
  const [savingPlaylistIds, setSavingPlaylistIds] = useState<Record<string, boolean>>({});
  const [savedPlaylistIds, setSavedPlaylistIds] = useState<Record<string, boolean>>({});
  const [playlistFeedback, setPlaylistFeedback] = useState<string | null>(null);

  const loadProfile = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const detail = await fetchPublicProfile(identifier);
      setData(detail);
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to load profile.");
    } finally {
      setLoading(false);
    }
  }, [identifier]);

  useEffect(() => {
    void loadProfile();
  }, [loadProfile]);

  const handleFollowUpdated = (res: FollowActionResponse) => {
    setData((prev) => {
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
    // Reload full payload if mutual status just unlocked a private profile
    if (data?.is_locked && res.is_mutual) {
      void loadProfile();
    }
  };

  const handleShareProfile = async () => {
    if (typeof window === "undefined") return;
    const handle = data?.profile.username || data?.profile.id || identifier;
    const shareUrl = `${window.location.origin}/u/${encodeURIComponent(handle)}`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  };

  const handleSendNudge = async () => {
    if (!data || !session?.user_id || nudgeBusy || data.nudged_today) return;
    setNudgeBusy(true);
    setNudgeStatus(null);
    try {
      const res = await nudgeFriend(data.profile.id);
      setNudgeStatus(res.message);
      setData((prev) => (prev ? { ...prev, nudged_today: true } : prev));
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
        <div className="h-6 w-32 rounded-lg bg-slate-200 dark:bg-white/10" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-5">
            <div className="h-64 rounded-[24px] bg-slate-100 dark:bg-[#1D1D1D]" />
            <div className="h-44 rounded-[24px] bg-slate-100 dark:bg-[#1D1D1D]" />
          </div>
          <div className="lg:col-span-4 space-y-5">
            <div className="h-44 rounded-[24px] bg-slate-100 dark:bg-[#1D1D1D]" />
            <div className="h-36 rounded-[24px] bg-slate-100 dark:bg-[#1D1D1D]" />
          </div>
        </div>
      </div>
    );
  }

  if (errorMsg || !data) {
    return (
      <div className="max-w-lg mx-auto py-16 text-center space-y-4">
        <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-[#1D1D1D] border border-slate-200 dark:border-white/10 flex items-center justify-center">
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

  const { profile, relationship, stats, vibe_match, solved_breakdown, coding_profiles, saved_playlists, currently_learning, projects } = data;
  const locationText = [profile.city, profile.state, profile.country].filter(Boolean).join(", ");
  const hasLongAbout = profile.about.length > 260;
  const visibleAbout =
    hasLongAbout && !aboutExpanded ? `${profile.about.slice(0, 260).trimEnd()}...` : profile.about;

  const dsaTotal = solved_breakdown?.dsa_total || 0;
  const easyPct = dsaTotal > 0 ? Math.round(((solved_breakdown?.easy_solved || 0) / dsaTotal) * 100) : 0;
  const medPct = dsaTotal > 0 ? Math.round(((solved_breakdown?.medium_solved || 0) / dsaTotal) * 100) : 0;
  const hardPct = dsaTotal > 0 ? Math.max(0, 100 - easyPct - medPct) : 0;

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
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1D1D1D] border border-slate-200 dark:border-white/10 text-xs font-bold text-slate-900 dark:text-white hover:border-[#D5FF38]/50 transition-colors"
          >
            <span>Edit My Profile</span>
          </Link>
        )}
      </div>

      {/* Main Two-Column Reference Grid (8 cols Left + 4 cols Right) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* ── LEFT COLUMN (Hero Card + Tabbed Details) ── */}
        <div className="lg:col-span-8 space-y-5 min-w-0">
          {/* Hero Identity Card */}
          <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 shadow-sm">
            <div className="flex flex-col sm:flex-row gap-5 items-start">
              {/* Square-Rounded Portrait Photo matching reference proportion */}
              <PeerAvatar
                src={profile.avatar_url}
                name={profile.full_name}
                shape="rounded"
                sizeClass="w-24 h-24 sm:w-32 sm:h-32"
                textClass="text-2xl sm:text-3xl"
              />

              <div className="flex-1 min-w-0 w-full">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight truncate">
                    {profile.full_name}
                  </h1>
                  {relationship.is_mutual && (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300 text-[11px] font-bold">
                      <Users className="w-3 h-3" />
                      <span>Mutual Friend</span>
                    </span>
                  )}
                </div>

                {profile.username && (
                  <p className="text-xs sm:text-sm font-semibold text-slate-500 dark:text-neutral-400 mt-0.5">
                    @{profile.username}
                  </p>
                )}

                {profile.headline && (
                  <p className="text-sm font-bold text-slate-800 dark:text-neutral-200 mt-1.5">
                    {profile.headline}
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500 dark:text-neutral-400 mt-1.5">
                  {profile.college && (
                    <span className="inline-flex items-center gap-1">
                      <GraduationCap className="w-3.5 h-3.5 text-[#D5FF38]" />
                      <span>{profile.college}</span>
                    </span>
                  )}
                  {locationText && (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" />
                      <span>{locationText}</span>
                    </span>
                  )}
                </div>

                {/* Connections + Actions Row */}
                <div className="mt-4 flex flex-wrap items-center gap-2.5">
                  <div className="px-3 py-2 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] text-xs font-bold text-slate-700 dark:text-neutral-300 flex items-center gap-2">
                    <span>{relationship.followers_count} followers</span>
                    <span className="text-slate-400">·</span>
                    <span>{relationship.following_count} following</span>
                    {!data.is_own_profile && relationship.mutual_count > 0 && (
                      <>
                        <span className="text-slate-400">·</span>
                        <span className="text-emerald-600 dark:text-emerald-400">
                          {relationship.mutual_count} mutual
                        </span>
                      </>
                    )}
                  </div>

                  {!data.is_own_profile && (
                    <FollowButton
                      targetUserId={profile.id}
                      isFollowing={relationship.is_following}
                      isMutual={relationship.is_mutual}
                      onChanged={handleFollowUpdated}
                    />
                  )}

                  {!data.is_own_profile && relationship.is_following && !data.is_locked && (
                    <button
                      type="button"
                      onClick={handleSendNudge}
                      disabled={nudgeBusy || data.nudged_today}
                      className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold border transition-all cursor-pointer disabled:cursor-default ${
                        data.nudged_today
                          ? "bg-slate-100 dark:bg-white/[0.05] border-slate-200 dark:border-white/10 text-slate-400"
                          : "bg-amber-500/10 hover:bg-amber-500/20 border-amber-500/30 text-amber-600 dark:text-amber-300"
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

                  <button
                    type="button"
                    onClick={handleShareProfile}
                    aria-label="Copy profile link"
                    className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-slate-200 dark:hover:bg-white/10 border border-slate-200/80 dark:border-white/10 text-xs font-bold text-slate-700 dark:text-neutral-200 transition-colors cursor-pointer"
                  >
                    {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink ? "Copied" : "Share"}</span>
                  </button>
                </div>

                {nudgeStatus && (
                  <p className="mt-2 text-xs font-semibold text-amber-600 dark:text-amber-300">
                    {nudgeStatus}
                  </p>
                )}

                {/* 3 Quick Highlight Tiles mirroring reference hero sub-cards */}
                {!data.is_locked && (
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <button
                      type="button"
                      onClick={() => setActiveTab("videos")}
                      className="text-left p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] hover:border-[#D5FF38]/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          Saved Videos
                        </span>
                        <Video className="w-3.5 h-3.5 text-[#D5FF38] shrink-0" />
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1">
                        {data.privacy.show_saved_playlists || data.is_own_profile
                          ? `${saved_playlists.length} playlists`
                          : "Hidden"}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("coding")}
                      className="text-left p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] hover:border-[#D5FF38]/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          Solved Qs
                        </span>
                        <Target className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1">
                        {solved_breakdown ? `${solved_breakdown.total_solved} solved` : "Hidden"}
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setActiveTab("coding")}
                      className="text-left p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] hover:border-[#D5FF38]/40 transition-colors cursor-pointer"
                    >
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                          Coding Links
                        </span>
                        <Code2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-1">
                        {data.privacy.show_coding_stats || data.is_own_profile
                          ? `${coding_profiles.length} linked`
                          : "Hidden"}
                      </p>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </section>

          {/* Locked / Private Profile State */}
          {data.is_locked ? (
            <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-8 text-center space-y-3">
              <div className="w-12 h-12 mx-auto rounded-2xl bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center">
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
                    { id: "projects", label: `Projects (${projects.length})` },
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
                          ? "bg-[#D5FF38] text-black shadow-xs"
                          : "bg-white dark:bg-[#1D1D1D] text-slate-600 dark:text-neutral-300 border border-slate-200/80 dark:border-white/[0.08] hover:border-[#D5FF38]/40"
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
                  <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6">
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
                  {solved_breakdown && (
                    <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between gap-2">
                        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                          Questions Solved Breakdown
                        </h2>
                        <span className="text-xs font-extrabold text-[#0F172A] dark:text-[#D5FF38]">
                          {solved_breakdown.total_solved} Total
                        </span>
                      </div>

                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-emerald-500">Easy DSA</span>
                          <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.easy_solved}
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-amber-500">Medium DSA</span>
                          <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.medium_solved}
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-rose-500">Hard DSA</span>
                          <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.hard_solved}
                          </p>
                        </div>
                        <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-sky-400">Aptitude &amp; Prep</span>
                          <p className="text-lg font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.aptitude_solved}
                          </p>
                        </div>
                      </div>

                      {dsaTotal > 0 && (
                        <div className="w-full h-2.5 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden flex">
                          <div style={{ width: `${easyPct}%` }} className="bg-emerald-500 h-full" />
                          <div style={{ width: `${medPct}%` }} className="bg-amber-400 h-full" />
                          <div style={{ width: `${hardPct}%` }} className="bg-rose-500 h-full" />
                        </div>
                      )}
                    </section>
                  )}

                  {/* Quick Coding Profiles Strip */}
                  {coding_profiles.length > 0 && (
                    <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-3">
                      <div className="flex items-center justify-between">
                        <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                          Coding Profiles
                        </h2>
                        <button
                          type="button"
                          onClick={() => setActiveTab("coding")}
                          className="text-xs font-bold text-slate-500 dark:text-[#D5FF38] hover:underline cursor-pointer"
                        >
                          View details
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {coding_profiles.map((cp) => (
                          <div
                            key={cp.platform}
                            className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <p className="text-xs font-extrabold text-slate-900 dark:text-white">
                                {cp.label}
                              </p>
                              <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                                {cp.summary || (cp.handle ? `@${cp.handle}` : "Profile linked")}
                              </p>
                            </div>
                            {cp.url && (
                              <a
                                href={cp.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                aria-label={`Open ${cp.label}`}
                                className="p-2 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-white hover:border-[#D5FF38]/50 shrink-0"
                              >
                                <ExternalLink className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              )}

              {activeTab === "coding" && (
                <div className="space-y-4">
                  {/* Questions Solved Detailed Card */}
                  {solved_breakdown ? (
                    <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                            Questions Solved
                          </h2>
                          <p className="text-xs text-slate-500 dark:text-neutral-400">
                            Combined DSA sheets, LeetCode &amp; Aptitude practice
                          </p>
                        </div>
                        <span className="px-3 py-1 rounded-full bg-[#D5FF38]/15 border border-[#D5FF38]/35 text-xs font-extrabold text-slate-900 dark:text-[#D5FF38]">
                          {solved_breakdown.total_solved} Solved
                        </span>
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-emerald-500">Easy DSA</span>
                          <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.easy_solved}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-amber-500">Medium DSA</span>
                          <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.medium_solved}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-rose-500">Hard DSA</span>
                          <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.hard_solved}
                          </p>
                        </div>
                        <div className="p-3.5 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06]">
                          <span className="text-[11px] font-bold text-sky-400">Aptitude</span>
                          <p className="text-xl font-black text-slate-900 dark:text-white mt-0.5">
                            {solved_breakdown.aptitude_solved}
                          </p>
                        </div>
                      </div>
                    </section>
                  ) : (
                    <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-6 text-center text-xs text-slate-500 dark:text-neutral-400">
                      This learner chose to hide their solved questions breakdown.
                    </section>
                  )}

                  {/* Coding Platform Cards */}
                  {coding_profiles.length > 0 ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {coding_profiles.map((cp) => (
                        <div
                          key={cp.platform}
                          className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 flex flex-col justify-between gap-4"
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
                                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-white/[0.06] hover:bg-[#D5FF38] hover:text-black text-xs font-bold text-slate-700 dark:text-neutral-200 transition-colors"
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
                                    className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] text-[11px] font-bold text-slate-600 dark:text-neutral-300"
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
                    <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-6 text-center text-xs text-slate-500 dark:text-neutral-400">
                      No public coding profiles linked yet.
                    </section>
                  )}
                </div>
              )}

              {activeTab === "videos" && (
                <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-4">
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
                    <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-700 dark:text-emerald-300">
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
                            className="rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] overflow-hidden flex flex-col justify-between"
                          >
                            <div>
                              <div className="relative h-32 w-full bg-neutral-900 overflow-hidden">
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
                                <span className="absolute bottom-2 right-2 px-2 py-0.5 rounded-md bg-black/80 text-[10px] font-bold text-white">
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
                                      ? "bg-emerald-500/15 border border-emerald-500/35 text-emerald-700 dark:text-emerald-300"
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
                                  className="p-2 rounded-xl bg-white dark:bg-white/[0.06] border border-slate-200 dark:border-white/10 text-slate-700 dark:text-neutral-200 hover:border-[#D5FF38]/50"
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

              {activeTab === "projects" && (
                <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 sm:p-6 space-y-3.5">
                  <h2 className="text-base font-extrabold text-slate-900 dark:text-white">
                    Projects Showcase
                  </h2>
                  {projects.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-neutral-400 py-4 text-center">
                      No portfolio projects listed yet.
                    </p>
                  ) : (
                    <div className="space-y-3">
                      {projects.map((prj) => (
                        <div
                          key={prj.id}
                          className="p-4 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] space-y-2"
                        >
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex items-center gap-2 min-w-0">
                              <FolderGit2 className="w-4 h-4 text-[#D5FF38] shrink-0" />
                              <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">
                                {prj.project_name}
                              </h3>
                            </div>
                            <div className="flex items-center gap-2 shrink-0">
                              {prj.github_url && (
                                <a
                                  href={prj.github_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-slate-600 dark:text-neutral-300 hover:text-[#D5FF38]"
                                >
                                  Code
                                </a>
                              )}
                              {prj.live_demo_url && (
                                <a
                                  href={prj.live_demo_url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="text-xs font-bold text-emerald-600 dark:text-emerald-400 hover:underline"
                                >
                                  Live
                                </a>
                              )}
                            </div>
                          </div>
                          {prj.description && (
                            <p className="text-xs text-slate-600 dark:text-neutral-300 leading-relaxed">
                              {prj.description}
                            </p>
                          )}
                          {prj.technologies.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {prj.technologies.map((tech) => (
                                <span
                                  key={tech}
                                  className="px-2 py-0.5 rounded-md bg-white dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/[0.08] text-[10.5px] font-bold text-slate-700 dark:text-neutral-300"
                                >
                                  {tech}
                                </span>
                              ))}
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              )}
            </>
          )}
        </div>

        {/* ── RIGHT RAIL (Matches Reference Image 2x2 Stats + Vibe Match + Currently Learning) ── */}
        <aside className="lg:col-span-4 space-y-5">
          {/* 1. 2x2 Stats Grid */}
          <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 shadow-sm">
            <div className="grid grid-cols-2 gap-3.5">
              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/60 dark:border-white/[0.06] flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-500 flex items-center justify-center shrink-0">
                  <Flame className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Streak
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {data.is_locked ? "--" : `${stats.streak_days}d`}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/60 dark:border-white/[0.06] flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
                  <Trophy className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Solved
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {data.is_locked ? "--" : stats.problems_solved}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/60 dark:border-white/[0.06] flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#D5FF38]/15 text-[#0F172A] dark:text-[#D5FF38] flex items-center justify-center shrink-0">
                  <Zap className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    XP
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {data.is_locked ? "--" : stats.total_xp.toLocaleString()}
                  </p>
                </div>
              </div>

              <div className="p-3 rounded-2xl bg-slate-50 dark:bg-black/40 border border-slate-200/60 dark:border-white/[0.06] flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-sky-500/15 text-sky-400 flex items-center justify-center shrink-0">
                  <Award className="w-4.5 h-4.5" />
                </span>
                <div>
                  <p className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Badges
                  </p>
                  <p className="text-sm font-black text-slate-900 dark:text-white">
                    {data.is_locked ? "--" : stats.badges_count}
                  </p>
                </div>
              </div>
            </div>
          </section>

          {/* 2. Study / Vibe Match Card */}
          {!data.is_locked && (
            <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 shadow-sm space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-[#D5FF38]" />
                  <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                    Study Match
                  </h2>
                </div>
                <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                  {vibe_match.match_label}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <PeerAvatar
                  src={vibe_match.viewer_avatar_url}
                  name={vibe_match.viewer_initials}
                  sizeClass="w-9 h-9"
                  textClass="text-xs"
                />
                <div className="flex-1 min-w-0">
                  <p className="text-center text-lg font-black text-emerald-500 leading-none mb-1.5">
                    {vibe_match.match_percent}%
                  </p>
                  <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-white/10 overflow-hidden">
                    <div
                      style={{ width: `${Math.max(4, vibe_match.match_percent)}%` }}
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-[#D5FF38]"
                    />
                  </div>
                </div>
                <PeerAvatar
                  src={profile.avatar_url}
                  name={profile.full_name}
                  sizeClass="w-9 h-9"
                  textClass="text-xs"
                />
              </div>

              {vibe_match.shared_skills.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {vibe_match.shared_skills.map((skill) => (
                    <span
                      key={skill}
                      className="px-2.5 py-1 rounded-lg bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.06] text-[11px] font-bold text-slate-700 dark:text-neutral-300"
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
            <section className="rounded-[24px] bg-white dark:bg-[#1D1D1D] border border-slate-200/80 dark:border-white/[0.08] p-5 shadow-sm space-y-3">
              <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
                Currently Learning
              </h2>
              {currently_learning.length > 0 ? (
                <div className="flex flex-wrap gap-2">
                  {currently_learning.map((skill) => (
                    <span
                      key={skill}
                      className="px-3 py-1 rounded-xl bg-slate-50 dark:bg-black/40 border border-slate-200/70 dark:border-white/[0.08] text-xs font-bold text-slate-800 dark:text-neutral-200"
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
        </aside>
      </div>
    </div>
  );
}
