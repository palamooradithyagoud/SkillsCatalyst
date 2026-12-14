/** API client functions for peer following, discovery, public profiles, nudges, and privacy. */

import { API_BASE, apiFetch, getAuthHeaders } from "./client";
import type {
  DiscoverPeersResponse,
  FollowActionResponse,
  FriendsListResponse,
  NudgeResponse,
  PublicFocusDayItem,
  PublicProfileDetail,
  RecommendedPeersResponse,
  SocialPrivacySettings,
  SocialPrivacyUpdatePayload,
} from "@/types/social";

async function parseSocialResponse<T>(res: Response, fallbackMessage: string): Promise<T> {
  if (!res.ok) {
    const errBody = await res.json().catch(() => null);
    const detail = errBody?.detail || errBody?.message || fallbackMessage;
    const error: Error & { status?: number } = new Error(
      typeof detail === "string" ? detail : fallbackMessage
    );
    error.status = res.status;
    throw error;
  }
  return res.json() as Promise<T>;
}

/** Fetches the authenticated user's friends, followers, following, and streak leaderboard. */
export async function fetchFriendsHub(): Promise<FriendsListResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(`${API_BASE}/api/social/friends`, {
    headers: { ...authHeaders },
  });
  return parseSocialResponse<FriendsListResponse>(res, "Failed to load friends hub");
}

/** Searches discoverable peer profiles filtered by text query and scope ("all" | "college"). */
export async function discoverPeers(
  query: string = "",
  scope: "all" | "college" = "all",
  limit: number = 24
): Promise<DiscoverPeersResponse> {
  const authHeaders = await getAuthHeaders();
  const params = new URLSearchParams({
    q: query.trim(),
    scope,
    limit: String(limit),
  });
  const res = await apiFetch(`${API_BASE}/api/social/discover?${params.toString()}`, {
    headers: { ...authHeaders },
  });
  return parseSocialResponse<DiscoverPeersResponse>(res, "Failed to search peers");
}

/** Fetches a privacy-aware public or friend profile by username or UUID. */
export async function fetchPublicProfile(identifier: string): Promise<PublicProfileDetail> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/social/profile/${encodeURIComponent(identifier.trim())}`,
    { headers: { ...authHeaders } }
  );
  return parseSocialResponse<PublicProfileDetail>(res, "Failed to load profile");
}

/** Follows target user and returns updated mutual/follower relationship state. */
export async function followUser(targetUserId: string): Promise<FollowActionResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/social/follow/${encodeURIComponent(targetUserId)}`,
    {
      method: "POST",
      headers: { ...authHeaders },
    }
  );
  return parseSocialResponse<FollowActionResponse>(res, "Failed to follow user");
}

/** Unfollows target user and returns updated mutual/follower relationship state. */
export async function unfollowUser(targetUserId: string): Promise<FollowActionResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/social/follow/${encodeURIComponent(targetUserId)}`,
    {
      method: "DELETE",
      headers: { ...authHeaders },
    }
  );
  return parseSocialResponse<FollowActionResponse>(res, "Failed to unfollow user");
}

/** Sends a daily rate-limited streak encouragement nudge to a followed friend. */
export async function nudgeFriend(targetUserId: string): Promise<NudgeResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/social/nudge/${encodeURIComponent(targetUserId)}`,
    {
      method: "POST",
      headers: { ...authHeaders },
    }
  );
  return parseSocialResponse<NudgeResponse>(res, "Failed to send streak nudge");
}

/** Reads the authenticated user's social privacy visibility settings. */
export async function fetchSocialPrivacySettings(): Promise<SocialPrivacySettings> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(`${API_BASE}/api/social/privacy`, {
    headers: { ...authHeaders },
  });
  return parseSocialResponse<SocialPrivacySettings>(res, "Failed to load privacy settings");
}

/** Updates the authenticated user's social privacy visibility toggles. */
export async function updateSocialPrivacySettings(
  payload: SocialPrivacyUpdatePayload
): Promise<SocialPrivacySettings> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(`${API_BASE}/api/social/privacy`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json", ...authHeaders },
    body: JSON.stringify(payload),
  });
  return parseSocialResponse<SocialPrivacySettings>(res, "Failed to update privacy settings");
}

/** Fetches real daily Aptitude, Reasoning, and Verbal Ability focus sessions for the current user. */
export async function fetchPracticeFocusActivity(
  days: number = 90
): Promise<{ days: PublicFocusDayItem[] }> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/practice/focus-activity?days=${encodeURIComponent(String(days))}`,
    { headers: { ...authHeaders } }
  );
  return parseSocialResponse<{ days: PublicFocusDayItem[] }>(res, "Failed to load practice focus history");
}

/** Fetches skill-matched friend recommendations for the dashboard below TechNews. */
export async function fetchRecommendedPeers(
  limit: number = 4
): Promise<RecommendedPeersResponse> {
  const authHeaders = await getAuthHeaders();
  const res = await apiFetch(
    `${API_BASE}/api/social/recommendations?limit=${encodeURIComponent(String(limit))}`,
    { headers: { ...authHeaders } }
  );
  return parseSocialResponse<RecommendedPeersResponse>(res, "Failed to load recommended friends");
}
