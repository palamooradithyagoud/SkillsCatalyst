"""Unit tests for dual desktop/mobile event banners (`banner_url` + `mobile_banner_url`)."""

from types import SimpleNamespace
from unittest.mock import patch

import pytest
from fastapi import HTTPException
from pydantic import ValidationError

from backend.models.event import (
    CreateEventRequest,
    EventResponse,
    UpdateEventRequest,
)
from backend.services import event_service


class _MockTableQuery:
    def __init__(self, fail_first_with_pgrst204: bool = False):
        self._fail_first_with_pgrst204 = fail_first_with_pgrst204
        self._failed_once = False
        self.recorded_payloads: list[dict] = []

    def insert(self, payload: dict):
        self.recorded_payloads.append(dict(payload))
        return self

    def update(self, payload: dict):
        self.recorded_payloads.append(dict(payload))
        return self

    def eq(self, *_args, **_kwargs):
        return self

    def execute(self):
        last_payload = self.recorded_payloads[-1]
        if (
            self._fail_first_with_pgrst204
            and not self._failed_once
            and "mobile_banner_url" in last_payload
        ):
            self._failed_once = True
            raise RuntimeError(
                "PGRST204: Could not find the 'mobile_banner_url' column of 'events' in the schema cache"
            )
        return SimpleNamespace(data=[{"id": "evt-1", **last_payload}])


class _MockSupabase:
    def __init__(self, query: _MockTableQuery):
        self._query = query

    def from_(self, name: str):
        assert name == "events"
        return self._query


def _base_create_payload(**overrides) -> dict:
    payload = {
        "event_name": "Campus Hack 2027",
        "conducted_by_college": "Skillscatalyst Labs",
        "event_link": "https://example.com/register",
        "start_date": "2027-10-01T10:00:00Z",
        "end_date": "2027-10-02T18:00:00Z",
        "category": "online",
        "banner_url": "https://cdn.example.com/desktop-banner.png",
    }
    payload.update(overrides)
    return payload


def test_event_models_accept_and_normalize_optional_mobile_banner_url():
    without_mobile = CreateEventRequest(**_base_create_payload())
    assert without_mobile.mobile_banner_url is None

    blank_mobile = CreateEventRequest(**_base_create_payload(mobile_banner_url="   "))
    assert blank_mobile.mobile_banner_url is None

    with_mobile = CreateEventRequest(
        **_base_create_payload(
            mobile_banner_url="https://cdn.example.com/mobile-hero.png"
        )
    )
    assert with_mobile.mobile_banner_url == "https://cdn.example.com/mobile-hero.png"

    with pytest.raises(ValidationError):
        CreateEventRequest(
            **_base_create_payload(mobile_banner_url="javascript:alert(1)")
        )

    omitted_update = UpdateEventRequest(event_name="Updated Title")
    assert "mobile_banner_url" not in omitted_update.model_fields_set

    cleared_update = UpdateEventRequest(mobile_banner_url="")
    assert "mobile_banner_url" in cleared_update.model_fields_set
    assert cleared_update.mobile_banner_url is None

    response = EventResponse(
        id="evt-1",
        event_name="Campus Hack 2027",
        conducted_by_college="Skillscatalyst Labs",
        event_link="https://example.com/register",
        start_date="2027-10-01T10:00:00+00:00",
        end_date="2027-10-02T18:00:00+00:00",
        category="online",
        status="published",
        banner_url="https://cdn.example.com/desktop-banner.png",
        mobile_banner_url="https://cdn.example.com/mobile-hero.png",
    )
    assert response.mobile_banner_url == "https://cdn.example.com/mobile-hero.png"


def test_create_event_passes_mobile_banner_and_retries_when_column_missing_and_empty():
    query_with_column = _MockTableQuery(fail_first_with_pgrst204=False)
    req_with_mobile = CreateEventRequest(
        **_base_create_payload(
            mobile_banner_url="https://cdn.example.com/mobile-hero.png"
        )
    )
    with patch.object(
        event_service, "get_supabase", return_value=_MockSupabase(query_with_column)
    ), patch.object(event_service, "invalidate_event_cache"):
        created = event_service.create_event(req_with_mobile, user_id="admin-1")

    assert created["mobile_banner_url"] == "https://cdn.example.com/mobile-hero.png"
    assert (
        query_with_column.recorded_payloads[0]["mobile_banner_url"]
        == "https://cdn.example.com/mobile-hero.png"
    )

    # Empty mobile_banner_url gracefully falls back on PGRST204 schema cache miss
    query_missing_col = _MockTableQuery(fail_first_with_pgrst204=True)
    req_without_mobile = CreateEventRequest(**_base_create_payload())
    with patch.object(
        event_service, "get_supabase", return_value=_MockSupabase(query_missing_col)
    ), patch.object(event_service, "invalidate_event_cache"):
        created_fallback = event_service.create_event(req_without_mobile, user_id="admin-1")

    assert len(query_missing_col.recorded_payloads) == 2
    assert "mobile_banner_url" not in query_missing_col.recorded_payloads[1]
    assert "id" in created_fallback

    # Non-empty mobile_banner_url surfaces migration guidance when column is missing
    query_missing_col_strict = _MockTableQuery(fail_first_with_pgrst204=True)
    with patch.object(
        event_service,
        "get_supabase",
        return_value=_MockSupabase(query_missing_col_strict),
    ), pytest.raises(HTTPException) as exc_info:
        event_service.create_event(req_with_mobile, user_id="admin-1")

    assert exc_info.value.status_code == 400
    assert "20261214_add_events_mobile_banner_url.sql" in exc_info.value.detail


def test_update_event_handles_explicit_clear_and_missing_column_safely():
    existing_event = {
        "id": "evt-1",
        "start_date": "2027-10-01T10:00:00+00:00",
        "end_date": "2027-10-02T18:00:00+00:00",
        "visible_from": None,
        "visible_until": None,
    }
    query = _MockTableQuery(fail_first_with_pgrst204=True)
    req_clear_mobile = UpdateEventRequest(mobile_banner_url=None)

    with patch.object(
        event_service, "get_supabase", return_value=_MockSupabase(query)
    ), patch.object(
        event_service, "get_admin_event_by_id", return_value=existing_event
    ), patch.object(event_service, "invalidate_event_cache"):
        updated = event_service.update_event("evt-1", req_clear_mobile)

    assert len(query.recorded_payloads) == 2
    assert query.recorded_payloads[0]["mobile_banner_url"] is None
    assert "mobile_banner_url" not in query.recorded_payloads[1]
    assert updated["id"] == "evt-1"
