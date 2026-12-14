"""
backend/routers/social.py
FastAPI endpoints for Peer Friends Hub, Follow/Unfollow Graph, Discovery,
Daily Streak Nudges, Profile Privacy Controls, and Allowlisted Public Profiles.
"""

from typing import Optional

from fastapi import APIRouter, Depends, Query, status

from backend.models.social import (
    DiscoverPeersResponse,
    FollowActionResponse,
    FriendsListResponse,
    NudgeResponse,
    PublicProfileDetail,
    RecommendedPeersResponse,
    SocialPrivacySettings,
    SocialPrivacyUpdateRequest,
)
from backend.services import social_service
from backend.services.auth_service import get_current_user_id, get_optional_user_id
from backend.services.rate_limiter import enforce_rate_limit

router = APIRouter(prefix="/api/social", tags=["Social & Friends"])


@router.get(
    "/friends",
    response_model=FriendsListResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=60))],
)
def list_friends_hub(
    current_user_id: str = Depends(get_current_user_id),
):
    """Returns mutual friends, following, followers, and friends streak leaderboard."""
    return social_service.get_friends_hub(current_user_id)


@router.get(
    "/discover",
    response_model=DiscoverPeersResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=45))],
)
def discover_peers_endpoint(
    q: str = Query(default="", max_length=60, description="Search by username, name, college, or headline"),
    scope: str = Query(default="all", pattern="^(all|college)$"),
    limit: int = Query(default=24, ge=1, le=30),
    viewer_id: Optional[str] = Depends(get_optional_user_id),
):
    """Searches discoverable public learner profiles."""
    return social_service.discover_peers(
        viewer_id=viewer_id,
        query=q,
        scope=scope,
        limit=limit,
    )


@router.get(
    "/recommendations",
    response_model=RecommendedPeersResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=45))],
)
def recommend_peers_endpoint(
    limit: int = Query(default=4, ge=1, le=12),
    viewer_id: Optional[str] = Depends(get_optional_user_id),
):
    """Recommends public peers ranked by skill & goal alignment for the dashboard."""
    return social_service.get_recommended_peers(viewer_id=viewer_id, limit=limit)


@router.get(
    "/privacy",
    response_model=SocialPrivacySettings,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=60))],
)
def get_my_privacy_settings(
    current_user_id: str = Depends(get_current_user_id),
):
    """Fetches authenticated user's profile visibility toggles."""
    return social_service.get_privacy_settings(current_user_id)


@router.patch(
    "/privacy",
    response_model=SocialPrivacySettings,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=20))],
)
def update_my_privacy_settings(
    payload: SocialPrivacyUpdateRequest,
    current_user_id: str = Depends(get_current_user_id),
):
    """Updates authenticated user's social visibility toggles."""
    return social_service.update_privacy_settings(current_user_id, payload)


@router.get(
    "/profile/{identifier}",
    response_model=PublicProfileDetail,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=60))],
)
def get_public_friend_profile(
    identifier: str,
    viewer_id: Optional[str] = Depends(get_optional_user_id),
):
    """Returns privacy-enforced, PII-free profile details for a username or user ID."""
    return social_service.get_public_profile(identifier, viewer_id=viewer_id)


@router.post(
    "/follow/{target_user_id}",
    response_model=FollowActionResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=30))],
)
def follow_peer(
    target_user_id: str,
    current_user_id: str = Depends(get_current_user_id),
):
    """Follows target peer idempotently."""
    return social_service.follow_user(current_user_id, target_user_id)


@router.delete(
    "/follow/{target_user_id}",
    response_model=FollowActionResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=30))],
)
def unfollow_peer(
    target_user_id: str,
    current_user_id: str = Depends(get_current_user_id),
):
    """Unfollows target peer cleanly."""
    return social_service.unfollow_user(current_user_id, target_user_id)


@router.post(
    "/nudge/{target_user_id}",
    response_model=NudgeResponse,
    status_code=status.HTTP_200_OK,
    dependencies=[Depends(enforce_rate_limit(max_requests=15))],
)
def nudge_peer_streak(
    target_user_id: str,
    current_user_id: str = Depends(get_current_user_id),
):
    """Sends a 1/day encouragement streak nudge to a followed peer."""
    return social_service.nudge_friend(current_user_id, target_user_id)
