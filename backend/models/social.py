"""Pydantic schemas for peer social profiles, follows, discovery, and privacy controls."""

from typing import Any, Dict, List, Optional
from pydantic import BaseModel, Field


class SocialPrivacySettings(BaseModel):
    """Granular visibility settings controlling what friends and peers can inspect."""

    is_public: bool = True
    show_saved_playlists: bool = True
    show_coding_stats: bool = True
    show_practice_stats: bool = True


class SocialPrivacyUpdateRequest(BaseModel):
    """Partial or full update payload for social profile visibility settings."""

    is_public: Optional[bool] = None
    show_saved_playlists: Optional[bool] = None
    show_coding_stats: Optional[bool] = None
    show_practice_stats: Optional[bool] = None


class SocialRelationship(BaseModel):
    """Bidirectional social connection state between viewer and target user."""

    followers_count: int = 0
    following_count: int = 0
    mutual_count: int = 0
    is_following: bool = False
    follows_you: bool = False
    is_mutual: bool = False


class PublicUserSummary(BaseModel):
    """Safe non-PII summary card for peer discovery, friend lists, and leaderboards."""

    id: str
    username: Optional[str] = None
    handle: str = ""
    full_name: str = "Learner"
    headline: str = ""
    avatar_url: str = ""
    college: str = ""
    city: str = ""
    country: str = ""
    streak_days: int = 0
    total_xp: int = 0
    level: int = 1
    problems_solved: int = 0
    is_following: bool = False
    follows_you: bool = False
    is_mutual: bool = False


class SolvedBreakdown(BaseModel):
    """Unified question-solving summary across LeetCode/DSA and Placement Prep."""

    total_solved: int = 0
    leetcode_total: int = 0
    dsa_total: int = 0
    easy_solved: int = 0
    medium_solved: int = 0
    hard_solved: int = 0
    aptitude_solved: int = 0
    reasoning_solved: int = 0
    verbal_solved: int = 0


class PublicCodingProfileItem(BaseModel):
    """Sanitized representation of one external coding platform profile."""

    platform: str
    label: str
    url: str = ""
    handle: str = ""
    summary: str = ""
    verified: bool = False
    metrics: Dict[str, Any] = Field(default_factory=dict)


class PublicSavedPlaylistItem(BaseModel):
    """Public metadata for a bookmarked YouTube learning playlist."""

    playlist_id: str
    title: str
    channel: str = ""
    description: str = ""
    level: str = "all"
    video_count: str = "?"
    duration: str = "?"
    playlist_url: str = ""
    thumbnail: str = ""
    source: str = "youtube"
    skill_query: str = ""
    watched_videos: int = 0


class SkillMatchSummary(BaseModel):
    """Compatibility metric comparing shared skills and goals with the target peer."""

    match_percent: int = 0
    match_label: str = "Exploring Together"
    shared_skills: List[str] = Field(default_factory=list)
    viewer_avatar_url: str = ""
    viewer_initials: str = "YO"


class PublicProjectItem(BaseModel):
    """Non-sensitive portfolio project showcase item."""

    id: str
    project_name: str
    description: str = ""
    technologies: List[str] = Field(default_factory=list)
    github_url: str = ""
    live_demo_url: str = ""


class PublicProfileIdentity(BaseModel):
    """Public identity fields strictly filtered from PII (no email or phone)."""

    id: str
    username: Optional[str] = None
    handle: str = ""
    full_name: str = "Learner"
    headline: str = ""
    avatar_url: str = ""
    college: str = ""
    city: str = ""
    state: str = ""
    country: str = ""
    about: str = ""


class PublicStatsSummary(BaseModel):
    """Compact 2x2 profile KPI summary."""

    streak_days: int = 0
    total_xp: int = 0
    level: int = 1
    badges_count: int = 0
    problems_solved: int = 0


class PublicFocusSessionItem(BaseModel):
    """Single daily practice session block rendered in FocusCity."""

    id: str
    title: str
    minutes: int = 0
    startedAt: str = ""
    category: str = ""
    questions: int = 0


class PublicFocusDayItem(BaseModel):
    """One calendar day of Aptitude/Reasoning/Verbal focus sessions."""

    date: str
    sessions: List[PublicFocusSessionItem] = Field(default_factory=list)


class PublicProfileDetail(BaseModel):
    """Full peer profile view returned for /api/u/{username}."""

    profile: PublicProfileIdentity
    privacy: SocialPrivacySettings
    is_own_profile: bool = False
    is_locked: bool = False
    relationship: SocialRelationship = Field(default_factory=SocialRelationship)
    stats: PublicStatsSummary = Field(default_factory=PublicStatsSummary)
    vibe_match: SkillMatchSummary = Field(default_factory=SkillMatchSummary)
    solved_breakdown: Optional[SolvedBreakdown] = None
    coding_profiles: List[PublicCodingProfileItem] = Field(default_factory=list)
    saved_playlists: List[PublicSavedPlaylistItem] = Field(default_factory=list)
    currently_learning: List[str] = Field(default_factory=list)
    projects: List[PublicProjectItem] = Field(default_factory=list)
    focus_days: List[PublicFocusDayItem] = Field(default_factory=list)
    nudged_today: bool = False


class FriendsListResponse(BaseModel):
    """Friends Hub overview payload containing lists, counts, and weekly leaderboard."""

    viewer_username: Optional[str] = None
    viewer_college: str = ""
    followers_count: int = 0
    following_count: int = 0
    mutual_count: int = 0
    mutual_friends: List[PublicUserSummary] = Field(default_factory=list)
    following: List[PublicUserSummary] = Field(default_factory=list)
    followers: List[PublicUserSummary] = Field(default_factory=list)
    leaderboard: List[PublicUserSummary] = Field(default_factory=list)


class DiscoverPeersResponse(BaseModel):
    """Peer search and suggestion list."""

    query: str = ""
    scope: str = "all"
    total: int = 0
    peers: List[PublicUserSummary] = Field(default_factory=list)


class PublicMutualPreview(BaseModel):
    """Minimal allowlisted preview for overlapping mutual connection avatar stacks."""

    id: str
    full_name: str = ""
    avatar_url: str = ""


class RecommendedPeerItem(PublicUserSummary):
    """Skill-matched peer recommendation shown directly on the student dashboard."""

    match_percent: int = 0
    match_label: str = "Active Peer"
    shared_skills: List[str] = Field(default_factory=list)
    top_skills: List[str] = Field(default_factory=list)
    mutual_count: int = 0
    mutual_avatars: List[PublicMutualPreview] = Field(default_factory=list)


class RecommendedPeersResponse(BaseModel):
    """Recommended peers matched by skills, career goals, and activity."""

    viewer_skills_count: int = 0
    peers: List[RecommendedPeerItem] = Field(default_factory=list)


class FollowActionResponse(BaseModel):
    """Confirmation payload after following or unfollowing a peer."""

    success: bool = True
    target_user_id: str
    is_following: bool
    follows_you: bool = False
    is_mutual: bool = False
    followers_count: int = 0


class NudgeResponse(BaseModel):
    """Result payload after sending a daily streak encouragement nudge."""

    success: bool = True
    already_nudged: bool = False
    message: str
