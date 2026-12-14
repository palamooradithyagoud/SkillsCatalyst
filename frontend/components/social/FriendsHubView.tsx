"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  GraduationCap,
  Search,
  RefreshCw,
  Users,
} from "lucide-react";

import { useAuth } from "@/lib/auth";
import { deriveDisplayHandle, publicProfilePath } from "@/lib/validation";
import { discoverPeers, fetchFriendsHub } from "@/lib/api/social";
import type {
  FriendsListResponse,
  PublicUserSummary,
} from "@/types/social";
import PeerAvatar from "./PeerAvatar";
import LeaderboardBoard from "./LeaderboardBoard";

type FriendsTab = "leaderboard" | "discover" | "mutual" | "following" | "followers";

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

function PeerSummaryCard({ peer }: { peer: PublicUserSummary }) {
  const peerHandle = deriveDisplayHandle(peer.username, peer.full_name, peer.id, peer.handle);
  const href = publicProfilePath(peer);

  return (
    <div className="rounded-[20px] bg-white dark:bg-[#18191E] border border-slate-200 dark:border-[#262830] hover:border-[#D5FF38] p-4 sm:p-5 flex flex-col items-center text-center transition-colors">
      <Link href={href} className="flex flex-col items-center w-full min-w-0 group">
        <PeerAvatar
          src={peer.avatar_url}
          name={peer.full_name}
          sizeClass="w-16 h-16"
          textClass="text-lg"
        />
        <h3 className="mt-3 w-full text-sm font-extrabold text-slate-900 dark:text-white truncate group-hover:text-slate-700 dark:group-hover:text-[#D5FF38] transition-colors">
          {peer.full_name}
        </h3>
        {peerHandle && (
          <p className="mt-0.5 w-full text-xs font-semibold text-slate-500 dark:text-neutral-400 truncate">
            @{peerHandle}
          </p>
        )}
      </Link>

      <Link
        href={href}
        className="mt-4 w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 dark:bg-[#0B0C0F] dark:hover:bg-[#D5FF38] dark:border dark:border-[#2A2D38] dark:hover:border-[#D5FF38] text-white dark:hover:text-black text-xs font-extrabold transition-colors text-center"
      >
        View Profile
      </Link>
    </div>
  );
}

/** Study Friends & Peers Hub with Discovery, Mutual Graph, and Weekly Streak Leaderboard. */
export default function FriendsHubView({ initialTab = "leaderboard" }: { initialTab?: FriendsTab }) {
  const { session, isLoading: authLoading } = useAuth();

  const [activeTab, setActiveTab] = useState<FriendsTab>(initialTab);
  const [hub, setHub] = useState<FriendsListResponse | null>(null);
  const [discoverList, setDiscoverList] = useState<PublicUserSummary[]>([]);
  const [searchQuery, setSearchQuery] = useState("");
  const [scope, setScope] = useState<"all" | "college">("all");
  const [loadingHub, setLoadingHub] = useState(true);
  const [loadingDiscover, setLoadingDiscover] = useState(true);
  const [hubError, setHubError] = useState<string | null>(null);
  const [discoverError, setDiscoverError] = useState<string | null>(null);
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
      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4">
        {items.map((peer) => (
          <PeerSummaryCard key={peer.id} peer={peer} />
        ))}
      </div>
    );
  };

  return (
    <div className="max-w-[1100px] mx-auto pb-20 space-y-5">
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
            { id: "leaderboard", label: "Streak Leaderboard" },
            { id: "discover", label: "Discover" },
            { id: "mutual", label: `Mutual Friends (${hub?.mutual_count ?? 0})` },
            { id: "following", label: `Following (${hub?.following_count ?? 0})` },
            { id: "followers", label: `Followers (${hub?.followers_count ?? 0})` },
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
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3.5 sm:gap-4 animate-pulse">
            {Array.from({ length: 10 }).map((_, idx) => (
              <div key={idx} className="h-52 rounded-[20px] bg-slate-100 dark:bg-[#18191E]" />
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

      {activeTab === "leaderboard" &&
        (loadingHub && !hub && !hubError ? (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 animate-pulse">
            <div className="lg:col-span-8 h-96 rounded-[24px] bg-slate-100 dark:bg-[#14151A]" />
            <div className="lg:col-span-4 h-96 rounded-[24px] bg-slate-100 dark:bg-[#14151A]" />
          </div>
        ) : (
          <LeaderboardBoard
            entries={hub?.leaderboard || []}
            viewerUserId={session?.user_id}
            socialCounts={{
              mutual: hub?.mutual_count ?? 0,
              following: hub?.following_count ?? 0,
              followers: hub?.followers_count ?? 0,
            }}
          />
        ))}
    </div>
  );
}
