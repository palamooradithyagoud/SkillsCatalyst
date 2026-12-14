"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { ChevronLeft, ChevronRight, X } from "lucide-react";

import { useAuth } from "@/lib/auth";
import { fetchRecommendedPeers, followUser, unfollowUser } from "@/lib/api/social";
import { publicProfilePath } from "@/lib/validation";
import type { RecommendedPeerItem } from "@/types/social";
import PeerAvatar from "./PeerAvatar";

/** Instagram-style borderless horizontal Recommended Friends carousel below TechNews on /dashboard. */
export default function RecommendedFriendsStrip() {
  const { session } = useAuth();
  const router = useRouter();
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [followOverrides, setFollowOverrides] = useState<Record<string, boolean>>({});
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});

  const { data, isLoading } = useQuery({
    queryKey: ["recommended-peers", session?.user_id || "guest"],
    queryFn: () => fetchRecommendedPeers(10),
    staleTime: 60_000,
    retry: 1,
  });

  const visiblePeers = useMemo(
    () => (data?.peers || []).filter((peer) => !dismissedIds[peer.id]),
    [data?.peers, dismissedIds]
  );

  const updateScrollButtons = useCallback(() => {
    const el = scrollContainerRef.current;
    if (!el) return;
    setCanScrollLeft(el.scrollLeft > 5);
    setCanScrollRight(el.scrollLeft + el.clientWidth < el.scrollWidth - 5);
  }, []);

  useEffect(() => {
    updateScrollButtons();
    const el = scrollContainerRef.current;
    if (!el) return;
    el.addEventListener("scroll", updateScrollButtons, { passive: true });
    window.addEventListener("resize", updateScrollButtons);
    return () => {
      el.removeEventListener("scroll", updateScrollButtons);
      window.removeEventListener("resize", updateScrollButtons);
    };
  }, [visiblePeers.length, updateScrollButtons]);

  const scrollByOffset = (offset: number) => {
    scrollContainerRef.current?.scrollBy({ left: offset, behavior: "smooth" });
  };

  const handleToggleFollow = async (peer: RecommendedPeerItem) => {
    if (!session?.user_id) {
      router.push("/login");
      return;
    }
    if (busyIds[peer.id]) return;

    const current = followOverrides[peer.id] ?? peer.is_following;
    const nextState = !current;
    setBusyIds((prev) => ({ ...prev, [peer.id]: true }));
    setFollowOverrides((prev) => ({ ...prev, [peer.id]: nextState }));

    try {
      const res = nextState ? await followUser(peer.id) : await unfollowUser(peer.id);
      setFollowOverrides((prev) => ({ ...prev, [peer.id]: res.is_following }));
    } catch {
      setFollowOverrides((prev) => ({ ...prev, [peer.id]: current }));
    } finally {
      setBusyIds((prev) => ({ ...prev, [peer.id]: false }));
    }
  };

  if (!isLoading && visiblePeers.length === 0) {
    return null;
  }

  return (
    <section aria-label="Recommended Friends" className="w-full max-w-[760px] space-y-2.5">
      <div className="flex items-center justify-between px-0.5">
        <h3 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white tracking-tight">
          Recommended Friends
        </h3>
        <Link
          href="/friends"
          className="text-[11px] sm:text-xs font-bold text-slate-600 dark:text-neutral-300 hover:text-slate-900 dark:hover:text-white flex items-center gap-0.5 transition-colors"
        >
          <span>View All</span>
          <ChevronRight className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
        </Link>
      </div>

      {isLoading ? (
        <div className="flex items-stretch gap-3 overflow-hidden py-1 px-0.5 animate-pulse">
          {Array.from({ length: 4 }).map((_, idx) => (
            <div
              key={idx}
              className="w-[154px] sm:w-[166px] h-[204px] shrink-0 rounded-2xl bg-slate-100 dark:bg-[#18191E]"
            />
          ))}
        </div>
      ) : (
        <div className="relative">
          {canScrollLeft && (
            <button
              type="button"
              onClick={() => scrollByOffset(-240)}
              aria-label="Scroll recommended friends left"
              className="hidden sm:flex absolute left-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white dark:bg-[#23252E] text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#2E313D] items-center justify-center shadow-md transition-colors cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
          )}

          <div
            ref={scrollContainerRef}
            className="flex items-stretch gap-3 overflow-x-auto py-1 px-0.5 no-scrollbar scroll-smooth"
            style={{ scrollbarWidth: "none", msOverflowStyle: "none" }}
          >
            {visiblePeers.map((peer) => {
              const href = publicProfilePath(peer);
              const isFollowing = followOverrides[peer.id] ?? peer.is_following;
              const busy = Boolean(busyIds[peer.id]);
              const mutualCount = peer.mutual_count ?? 0;
              const mutualAvatars = peer.mutual_avatars || [];
              const fallbackSubtitle =
                peer.shared_skills.length > 0
                  ? peer.shared_skills.slice(0, 2).join(" · ")
                  : peer.top_skills.length > 0
                  ? peer.top_skills.slice(0, 2).join(" · ")
                  : peer.college || "Suggested peer";

              return (
                <div
                  key={peer.id}
                  className="w-[154px] sm:w-[166px] shrink-0 rounded-2xl p-3.5 bg-slate-100 dark:bg-[#18191E] relative flex flex-col items-center justify-between text-center"
                >
                  <button
                    type="button"
                    aria-label={`Dismiss ${peer.full_name}`}
                    onClick={() => setDismissedIds((prev) => ({ ...prev, [peer.id]: true }))}
                    className="absolute top-2.5 right-2.5 p-1 rounded-full text-slate-400 dark:text-neutral-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>

                  <div className="flex flex-col items-center w-full min-w-0">
                    <Link href={href} className="shrink-0 mt-0.5">
                      <PeerAvatar
                        src={peer.avatar_url}
                        name={peer.full_name}
                        sizeClass="w-[78px] h-[78px] sm:w-[86px] sm:h-[86px]"
                        textClass="text-lg sm:text-xl"
                        tone="neutral"
                        borderless={true}
                      />
                    </Link>

                    <Link href={href} className="w-full min-w-0 mt-2.5">
                      <h4 className="text-[13px] font-bold text-slate-900 dark:text-white truncate leading-tight">
                        {peer.full_name}
                      </h4>
                    </Link>

                    <div className="min-h-[20px] flex items-center justify-center gap-1.5 mt-1 w-full min-w-0">
                      {mutualCount > 0 ? (
                        <>
                          {mutualAvatars.length > 0 && (
                            <div className="flex items-center -space-x-1.5 shrink-0">
                              {mutualAvatars.slice(0, 3).map((m) =>
                                m.avatar_url ? (
                                  <img
                                    key={m.id}
                                    src={m.avatar_url}
                                    alt={m.full_name || "Mutual friend"}
                                    className="w-[18px] h-[18px] rounded-full object-cover ring-2 ring-slate-100 dark:ring-[#18191E]"
                                  />
                                ) : (
                                  <span
                                    key={m.id}
                                    aria-hidden="true"
                                    className="w-[18px] h-[18px] rounded-full bg-slate-300 dark:bg-[#2B2E3A] text-slate-700 dark:text-neutral-200 text-[8px] font-bold ring-2 ring-slate-100 dark:ring-[#18191E] flex items-center justify-center"
                                  >
                                    {(m.full_name || "P").trim().slice(0, 1).toUpperCase()}
                                  </span>
                                )
                              )}
                            </div>
                          )}
                          <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                            {mutualCount} {mutualCount === 1 ? "mutual" : "mutuals"}
                          </span>
                        </>
                      ) : (
                        <span className="text-[11px] text-slate-500 dark:text-neutral-400 truncate max-w-full">
                          {fallbackSubtitle}
                        </span>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleFollow(peer)}
                    className={`mt-3 w-full py-1.5 px-3 rounded-lg text-xs font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                      isFollowing
                        ? "bg-slate-200 dark:bg-[#23252E] text-slate-800 dark:text-neutral-200"
                        : "bg-[#D5FF38] hover:bg-[#c5ef2a] text-black"
                    }`}
                  >
                    {isFollowing ? "Following" : "Follow"}
                  </button>
                </div>
              );
            })}
          </div>

          {canScrollRight && (
            <button
              type="button"
              onClick={() => scrollByOffset(240)}
              aria-label="Scroll recommended friends right"
              className="hidden sm:flex absolute right-1 top-1/2 -translate-y-1/2 z-10 w-7 h-7 rounded-full bg-white dark:bg-[#23252E] text-slate-800 dark:text-white hover:bg-slate-100 dark:hover:bg-[#2E313D] items-center justify-center shadow-md transition-colors cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      )}
    </section>
  );
}
