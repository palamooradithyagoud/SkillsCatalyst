"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Check,
  Flame,
  GraduationCap,
  Search,
  Share2,
  Sparkles,
  RefreshCw,
  Target,
  Trophy,
  UserPlus,
  Users,
  Zap,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import { deriveDisplayHandle } from "@/lib/validation";
import { discoverPeers, fetchFriendsHub } from "@/lib/api/social";
import type {
  FollowActionResponse,
  FriendsListResponse,
  PublicUserSummary,
} from "@/types/social";
import PeerAvatar from "./PeerAvatar";
import FollowButton from "./FollowButton";

type FriendsTab = "discover" | "mutual" | "following" | "followers" | "leaderboard";

function profilePath(user: { id: string; username?: string | null }): string {
  return `/u/${encodeURIComponent(user.username || user.id)}`;
}

async function withTransientRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (err) {
    const isNetworkErr =
      err instanceof TypeError ||
      String((err as Error)?.message || "").toLowerCase().includes("failed to fetch");
    if (!isNetworkErr) {
      throw err;
    }
    await new Promise((resolve) => setTimeout(resolve, 700));
    return fn();
  }
}

interface PeerCardProps {
  peer: PublicUserSummary;
  onFollowChange: (res: FollowActionResponse) => void;
}

function PeerSummaryCard({ peer, onFollowChange }: PeerCardProps) {
  const peerHandle = deriveDisplayHandle(peer.username, peer.full_name, peer.id, peer.handle);
  return (
    <div className="rounded-[20px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] hover:border-[#D5FF38] p-4 flex flex-col justify-between gap-3.5 transition-colors">
      <div className="flex items-start justify-between gap-3">
        <Link href={profilePath(peer)} className="flex items-center gap-3 min-w-0 group flex-1">
          <PeerAvatar src={peer.avatar_url} name={peer.full_name} sizeClass="w-12 h-12" />
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate group-hover:text-[#0F172A] dark:group-hover:text-[#D5FF38] transition-colors">
              {peer.full_name}
            </h3>
            {peerHandle && (
              <p className="text-xs font-semibold text-slate-500 dark:text-neutral-400 truncate">
                @{peerHandle}
              </p>
            )}
            {(peer.headline || peer.college) && (
              <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate mt-0.5">
                {peer.headline || peer.college}
              </p>
            )}
          </div>
        </Link>

        <FollowButton
          targetUserId={peer.id}
          isFollowing={peer.is_following}
          isMutual={peer.is_mutual}
          compact
          onChanged={onFollowChange}
        />
      </div>

      <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-[#252730] text-xs font-bold">
        <div className="flex items-center gap-3 text-slate-600 dark:text-neutral-300">
          <span className="inline-flex items-center gap-1">
            <Flame className="w-3.5 h-3.5 text-amber-500" />
            <span>{peer.streak_days}d</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-emerald-400" />
            <span>{peer.problems_solved} solved</span>
          </span>
          <span className="inline-flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-[#D5FF38]" />
            <span>{peer.total_xp.toLocaleString()}</span>
          </span>
        </div>

        <Link
          href={profilePath(peer)}
          className="text-[11px] font-extrabold text-slate-700 dark:text-[#D5FF38] hover:underline shrink-0"
        >
          View Profile
        </Link>
      </div>
    </div>
  );
}

/** Study Friends & Peers Hub with Discovery, Mutual Graph, and Weekly Streak Leaderboard. */
export default function FriendsHubView({ initialTab = "discover" }: { initialTab?: FriendsTab }) {
  const { session, isLoading: authLoading } = useAuth();
  const router = useRouter();

  const [activeTab, setActiveTab] = useState<FriendsTab>(initialTab);
  const [hub, setHub] = useState<FriendsListResponse | null>(null);
  const [discoverList, setDiscoverList] = useState<PublicUserSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [scope, setScope] = useState<"all" | "college">("all");
  const [loadingHub, setLoadingHub] = useState(true);
  const [loadingDiscover, setLoadingDiscover] = useState(true);
  const [hubError, setHubError] = useState<string | null>(null);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
  const [copiedMyLink, setCopiedMyLink] = useState(false);
  const discoverSeqRef = useRef(0);

  const loadHub = useCallback(async () => {
    if (!session?.user_id) {
      setHub(null);
      setHubError(null);
      setLoadingHub(false);
      return;
    }
    setLoadingHub(true);
    setHubError(null);
    try {
      const res = await withTransientRetry(() => fetchFriendsHub());
      setHub(res);
    } catch (err: any) {
      console.warn("[FriendsHub] Failed loading friends hub:", err?.message || err);
      setHubError("Unable to reach the server right now. Check connection and try again.");
    } finally {
      setLoadingHub(false);
    }
  }, [session?.user_id]);

  const loadDiscover = useCallback(async (q: string, sc: "all" | "college") => {
    const seq = ++discoverSeqRef.current;
    setLoadingDiscover(true);
    setDiscoverError(null);
    try {
      const res = await withTransientRetry(() => discoverPeers(q, sc, 24));
      if (seq === discoverSeqRef.current) {
        setDiscoverList(res.peers);
      }
    } catch (err: any) {
      if (seq === discoverSeqRef.current) {
        console.warn("[FriendsHub] Failed loading peer discovery:", err?.message || err);
        setDiscoverError("Unable to load peers right now. Please retry.");
      }
    } finally {
      if (seq === discoverSeqRef.current) {
        setLoadingDiscover(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!authLoading) {
      void loadHub();
    }
  }, [authLoading, loadHub]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadDiscover(searchQuery, scope);
    }, 240);
    return () => clearTimeout(timer);
  }, [searchQuery, scope, loadDiscover]);

  const handleFollowUpdated = (res: FollowActionResponse) => {
    setDiscoverList((prev) =>
      prev.map((p) =>
        p.id === res.target_user_id
          ? { ...p, is_following: res.is_following, follows_you: res.follows_you, is_mutual: res.is_mutual }
          : p
      )
    );
    void loadHub();
  };

  const handleCopyMyProfile = async () => {
    if (!session?.user_id || typeof window === "undefined") {
      router.push("/login");
      return;
    }
    const handle = hub?.viewer_username || session.user_id;
    const url = `${window.location.origin}/u/${encodeURIComponent(handle)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedMyLink(true);
      setTimeout(() => setCopiedMyLink(false), 2200);
    } catch {
      setCopiedMyLink(false);
    }
  };

  const renderPeerGrid = (items: PublicUserSummary[], emptyText: string) => {
    if (items.length === 0) {
      return (
        <div className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-10 text-center space-y-2">
          <Users className="w-7 h-7 mx-auto text-slate-400" />
          <p className="text-sm font-bold text-slate-900 dark:text-white">{emptyText}</p>
        </div>
      );
    }
    return (
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {items.map((peer) => (
          <PeerSummaryCard key={peer.id} peer={peer} onFollowChange={handleFollowUpdated} />
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-[1100px] mx-auto pb-20 space-y-5">
      {/* Header Banner */}
      <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-lime-100 dark:bg-[#1E2411] border border-lime-300 dark:border-[#3E4C1B] text-[11px] font-extrabold text-slate-900 dark:text-[#D5FF38] mb-2">
            <Sparkles className="w-3 h-3" />
            <span>Peer Accountability</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white tracking-tight">
            Study Friends &amp; Peers
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-neutral-400 mt-1">
            Follow classmates, compare daily streaks and coding stats, and save peer learning playlists.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {session?.user_id ? (
            <>
              <button
                type="button"
                onClick={handleCopyMyProfile}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-slate-100 dark:bg-[#111216] hover:bg-slate-200 dark:hover:bg-[#23252C] border border-slate-200 dark:border-[#252730] text-xs font-bold text-slate-800 dark:text-white cursor-pointer transition-colors"
              >
                {copiedMyLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span>{copiedMyLink ? "Link Copied" : "Share My Profile"}</span>
              </button>

              <Link
                href={profilePath({ id: session.user_id, username: hub?.viewer_username })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D5FF38] hover:bg-[#c5ef2a] text-black text-xs font-extrabold transition-colors"
              >
                <Users className="w-3.5 h-3.5" />
                <span>View Public Card</span>
              </Link>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#D5FF38] hover:bg-[#c5ef2a] text-black text-xs font-extrabold transition-colors"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Sign In to Follow Peers</span>
            </Link>
          )}
        </div>
      </section>

      {/* Username Onboarding Prompt when authenticated without @username */}
      {session?.user_id && hub && !hub.viewer_username && (
        <div className="rounded-2xl bg-amber-50 dark:bg-[#241C11] border border-amber-200 dark:border-amber-800 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <p className="text-xs font-semibold text-amber-800 dark:text-amber-200">
            Claim a custom <span className="font-extrabold">@username</span> so friends can find and open your clean shareable link <span className="font-mono">/u/yourname</span>.
          </p>
          <Link
            href="/settings/edit"
            className="text-xs font-extrabold text-amber-900 dark:text-[#D5FF38] hover:underline shrink-0"
          >
            Claim Username →
          </Link>
        </div>
      )}

      {/* Search & Scope Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => {
              setSearchQuery(e.target.value);
              if (activeTab !== "discover") {
                setActiveTab("discover");
              }
            }}
            placeholder="Search peers by @username, name, college, or role..."
            aria-label="Search peers"
            className="w-full pl-10 pr-4 py-2.5 rounded-2xl bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] text-xs sm:text-sm text-slate-900 dark:text-white placeholder:text-slate-400 outline-none focus:border-[#D5FF38]"
          />
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => {
              setScope("all");
              setActiveTab("discover");
            }}
            className={`px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
              scope === "all"
                ? "bg-slate-900 dark:bg-white text-white dark:text-black"
                : "bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] text-slate-600 dark:text-neutral-300"
            }`}
          >
            All Peers
          </button>

          {hub?.viewer_college && (
            <button
              type="button"
              onClick={() => {
                setScope("college");
                setActiveTab("discover");
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                scope === "college"
                  ? "bg-slate-900 dark:bg-white text-white dark:text-black"
                  : "bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] text-slate-600 dark:text-neutral-300"
              }`}
            >
              <GraduationCap className="w-3.5 h-3.5" />
              <span>My College</span>
            </button>
          )}
        </div>
      </div>

      {/* Navigation Tabs */}
      <div
        role="tablist"
        aria-label="Friends hub sections"
        className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar"
      >
        {(
          [
            { id: "discover", label: "Discover" },
            { id: "mutual", label: `Mutual Friends (${hub?.mutual_count ?? 0})` },
            { id: "following", label: `Following (${hub?.following_count ?? 0})` },
            { id: "followers", label: `Followers (${hub?.followers_count ?? 0})` },
            { id: "leaderboard", label: "Streak Leaderboard" },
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
      {(discoverError && activeTab === "discover") || (hubError && activeTab !== "discover") ? (
        <div className="rounded-[24px] bg-white dark:bg-[#18191E] border border-rose-300 dark:border-rose-800 p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
          <p className="text-xs sm:text-sm font-semibold text-rose-600 dark:text-rose-300">
            {activeTab === "discover" ? discoverError : hubError}
          </p>
          <button
            type="button"
            onClick={() => {
              void loadHub();
              void loadDiscover(searchQuery, scope);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D5FF38] hover:bg-[#c5ef2a] text-black text-xs font-extrabold cursor-pointer shrink-0"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>Retry</span>
          </button>
        </div>
      ) : null}

      {activeTab === "discover" &&
        (loadingDiscover ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 animate-pulse">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="h-32 rounded-[20px] bg-slate-100 dark:bg-[#18191E]" />
            ))}
          </div>
        ) : discoverError ? null : (
          renderPeerGrid(discoverList, "No learners matched your search yet.")
        ))}

      {activeTab === "mutual" &&
        (loadingHub
          ? null
          : renderPeerGrid(
              hub?.mutual_friends || [],
              "No mutual friends yet — follow peers and connect together!"
            ))}

      {activeTab === "following" &&
        (loadingHub
          ? null
          : renderPeerGrid(
              hub?.following || [],
              "You aren't following anyone yet. Discover learners above!"
            ))}

      {activeTab === "followers" &&
        (loadingHub
          ? null
          : renderPeerGrid(
              hub?.followers || [],
              "No followers yet — share your /u/ profile link with friends!"
            ))}

      {activeTab === "leaderboard" && (
        <section className="rounded-[24px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-100 dark:border-[#252730] flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Trophy className="w-4 h-4 text-[#D5FF38]" />
              <h2 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white">
                Friends Streak &amp; Practice Board
              </h2>
            </div>
            <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
              Ranked by streak &amp; problems solved
            </span>
          </div>

          {!hub?.leaderboard?.length ? (
            <div className="p-8 text-center text-xs text-slate-500 dark:text-neutral-400">
              Sign in and follow peers to compare streaks on your personal leaderboard.
            </div>
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-[#252730]">
              {hub.leaderboard.map((entry, idx) => {
                const isSelf = session?.user_id === entry.id;
                return (
                  <Link
                    key={entry.id}
                    href={profilePath(entry)}
                    className={`flex items-center justify-between gap-3 px-5 py-3.5 hover:bg-slate-50 dark:hover:bg-[#1E2028] transition-colors ${
                      isSelf ? "bg-lime-50 dark:bg-[#1E2411]" : ""
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className={`w-6 text-center text-xs font-black shrink-0 ${
                          idx === 0
                            ? "text-[#D5FF38]"
                            : idx === 1
                            ? "text-emerald-400"
                            : "text-slate-400"
                        }`}
                      >
                        #{idx + 1}
                      </span>
                      <PeerAvatar src={entry.avatar_url} name={entry.full_name} sizeClass="w-9 h-9" />
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-extrabold text-slate-900 dark:text-white truncate">
                          {entry.full_name} {isSelf ? "(You)" : ""}
                        </p>
                        {(() => {
                          const entryHandle = deriveDisplayHandle(entry.username, entry.full_name, entry.id, entry.handle);
                          return entryHandle ? (
                            <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 truncate">
                              @{entryHandle}
                            </p>
                          ) : null;
                        })()}
                      </div>
                    </div>

                    <div className="flex items-center gap-4 text-xs font-bold shrink-0">
                      <span className="inline-flex items-center gap-1 text-amber-500">
                        <Flame className="w-3.5 h-3.5" />
                        <span>{entry.streak_days}d</span>
                      </span>
                      <span className="inline-flex items-center gap-1 text-emerald-400">
                        <Target className="w-3.5 h-3.5" />
                        <span>{entry.problems_solved}</span>
                      </span>
                      <span className="hidden sm:inline-flex items-center gap-1 text-slate-600 dark:text-neutral-300">
                        <Zap className="w-3.5 h-3.5 text-[#D5FF38]" />
                        <span>{entry.total_xp.toLocaleString()} XP</span>
                      </span>
                    </div>
                  </Link>
                );
              })}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
