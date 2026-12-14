/** Shared TypeScript contracts for Peer Friends, Discovery, Privacy, and /u/[username] Profiles. */

export interface SocialPrivacySettings {
  is_public: boolean;
  show_saved_playlists: boolean;
  show_coding_stats: boolean;
  show_practice_stats: boolean;
}

export type SocialPrivacyUpdatePayload = Partial<SocialPrivacySettings>;

export interface SocialRelationship {
  followers_count: number;
  following_count: number;
  mutual_count: number;
  is_following: boolean;
  follows_you: boolean;
  is_mutual: boolean;
}

export interface PublicUserSummary {
  id: string;
  username: string | null;
  handle?: string;
  full_name: string;
  headline: string;
  avatar_url: string;
  college: string;
  city: string;
  country: string;
  streak_days: number;
  total_xp: number;
  level?: number;
  problems_solved: number;
  is_following: boolean;
  follows_you: boolean;
  is_mutual: boolean;
}

export interface SolvedBreakdown {
  total_solved: number;
  leetcode_total: number;
  dsa_total: number;
  easy_solved: number;
  medium_solved: number;
  hard_solved: number;
  aptitude_solved: number;
  reasoning_solved: number;
  verbal_solved: number;
}

export interface PublicCodingProfileItem {
  platform: string;
  label: string;
  url: string;
  handle: string;
  summary: string;
  verified: boolean;
  metrics: Record<string, string | number | boolean>;
}

export interface PublicSavedPlaylistItem {
  playlist_id: string;
  title: string;
  channel: string;
  description: string;
  level: string;
  video_count: string;
  duration: string;
  playlist_url: string;
  thumbnail: string;
  source: string;
  skill_query: string;
  watched_videos: number;
}

export interface SkillMatchSummary {
  match_percent: number;
  match_label: string;
  shared_skills: string[];
  viewer_avatar_url: string;
  viewer_initials: string;
}

export interface PublicProjectItem {
  id: string;
  project_name: string;
  description: string;
  technologies: string[];
  github_url: string;
  live_demo_url: string;
}

export interface PublicProfileIdentity {
  id: string;
  username: string | null;
  handle?: string;
  full_name: string;
  headline: string;
  avatar_url: string;
  college: string;
  city: string;
  state: string;
  country: string;
  about: string;
}

export interface PublicStatsSummary {
  streak_days: number;
  total_xp: number;
  level: number;
  badges_count: number;
  problems_solved: number;
}

export interface PublicFocusSessionItem {
  id: string;
  title: string;
  minutes: number;
  startedAt?: string;
  category?: string;
  questions?: number;
}

export interface PublicFocusDayItem {
  date: string;
  sessions: PublicFocusSessionItem[];
}

export interface PublicProfileDetail {
  profile: PublicProfileIdentity;
  privacy: SocialPrivacySettings;
  is_own_profile: boolean;
  is_locked: boolean;
  relationship: SocialRelationship;
  stats: PublicStatsSummary;
  vibe_match: SkillMatchSummary;
  solved_breakdown: SolvedBreakdown | null;
  coding_profiles: PublicCodingProfileItem[];
  saved_playlists: PublicSavedPlaylistItem[];
  currently_learning: string[];
  projects: PublicProjectItem[];
  focus_days?: PublicFocusDayItem[];
  nudged_today: boolean;
}

export interface FriendsListResponse {
  viewer_username: string | null;
  viewer_college: string;
  followers_count: number;
  following_count: number;
  mutual_count: number;
  mutual_friends: PublicUserSummary[];
  following: PublicUserSummary[];
  followers: PublicUserSummary[];
  leaderboard: PublicUserSummary[];
}

export interface DiscoverPeersResponse {
  query: string;
  scope: "all" | "college";
  total: number;
  peers: PublicUserSummary[];
}

export interface PublicMutualPreview {
  id: string;
  full_name: string;
  avatar_url: string;
}

export interface RecommendedPeerItem extends PublicUserSummary {
  match_percent: number;
  match_label: string;
  shared_skills: string[];
  top_skills: string[];
  mutual_count?: number;
  mutual_avatars?: PublicMutualPreview[];
}

export interface RecommendedPeersResponse {
  viewer_skills_count: number;
  peers: RecommendedPeerItem[];
}

export interface FollowActionResponse {
  success: boolean;
  target_user_id: string;
  is_following: boolean;
  follows_you: boolean;
  is_mutual: boolean;
  followers_count: number;
}

export interface NudgeResponse {
  success: boolean;
  already_nudged: boolean;
  message: string;
}
