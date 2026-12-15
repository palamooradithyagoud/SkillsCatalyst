import asyncio
import os
import pytest
from unittest.mock import AsyncMock, MagicMock, patch

from backend.services.learning.search_service import (
    _parse_csv,
    _needs_thumbnail_repair,
    resolve_playlist_thumbnails,
)


def test_parse_csv_never_assigns_python_fallback_thumbnail_to_playlists():
    java_csv = os.path.abspath("data/youtube data/programming languge/java.csv")
    rows = _parse_csv(java_csv)
    assert len(rows) > 0

    playlist_rows = [r for r in rows if "playlist?list=" in (r.get("playlist_url") or "")]
    assert len(playlist_rows) > 0
    for r in playlist_rows:
        assert "rfscVS0vtbw" not in (r.get("thumbnail") or ""), (
            f"Playlist '{r['title']}' must not receive hardcoded Python thumbnail rfscVS0vtbw"
        )

    video_rows = [r for r in rows if "watch?v=" in (r.get("playlist_url") or "")]
    assert len(video_rows) > 0
    for r in video_rows:
        assert r["thumbnail"].endswith("/mqdefault.jpg")


def test_needs_thumbnail_repair_detects_stale_and_invalid_urls():
    assert _needs_thumbnail_repair({"id": "PL12345678901234", "thumbnail": ""}) is True
    assert _needs_thumbnail_repair(
        {"id": "PL12345678901234", "thumbnail": "https://i.ytimg.com/img/no_thumbnail.jpg"}
    ) is True
    assert _needs_thumbnail_repair(
        {
            "id": "PL12345678901234",
            "playlist_url": "https://www.youtube.com/playlist?list=PL12345678901234",
            "thumbnail": "https://img.youtube.com/vi/rfscVS0vtbw/hqdefault.jpg",
        }
    ) is True
    assert _needs_thumbnail_repair(
        {
            "id": "rfscVS0vtbw",
            "playlist_url": "https://www.youtube.com/watch?v=rfscVS0vtbw",
            "thumbnail": "https://i.ytimg.com/vi/rfscVS0vtbw/mqdefault.jpg",
        }
    ) is False


def test_resolve_playlist_thumbnails_batches_youtube_api_and_falls_back_to_oembed():
    items = [
        {
            "id": "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5",
            "playlist_url": "https://www.youtube.com/playlist?list=PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5",
            "thumbnail": "https://img.youtube.com/vi/rfscVS0vtbw/hqdefault.jpg",
        },
        {
            "id": "PLfqMhTWNBTe3LtFWcvwpqTkUSlB32kJop",
            "playlist_url": "https://www.youtube.com/playlist?list=PLfqMhTWNBTe3LtFWcvwpqTkUSlB32kJop",
            "thumbnail": "",
        },
    ]

    api_resp = MagicMock()
    api_resp.is_success = True
    api_resp.json.return_value = {
        "items": [
            {
                "id": "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5",
                "snippet": {"thumbnails": {"medium": {"url": "https://i.ytimg.com/vi/bm0OyhwFDuY/mqdefault.jpg"}}},
            }
        ]
    }

    oembed_resp = MagicMock()
    oembed_resp.is_success = True
    oembed_resp.json.return_value = {
        "thumbnail_url": "https://i.ytimg.com/vi/yRpLlJmRo2w/hqdefault.jpg"
    }

    async def fake_get(url, params=None, **kwargs):
        if "googleapis.com/youtube/v3/playlists" in url:
            return api_resp
        return oembed_resp

    mock_client = AsyncMock()
    mock_client.get.side_effect = fake_get
    mock_cm = AsyncMock()
    mock_cm.__aenter__.return_value = mock_client
    mock_cm.__aexit__.return_value = None

    with (
        patch("backend.services.learning.search_service.YOUTUBE_API_KEY", "test-yt-key"),
        patch("backend.services.learning.search_service.get_json", return_value=None),
        patch("backend.services.learning.search_service.set_json", return_value=True),
        patch("backend.services.learning.search_service.httpx.AsyncClient", return_value=mock_cm),
    ):
        asyncio.run(resolve_playlist_thumbnails(items))

    assert items[0]["thumbnail"] == "https://i.ytimg.com/vi/bm0OyhwFDuY/mqdefault.jpg"
    assert items[1]["thumbnail"] == "https://i.ytimg.com/vi/yRpLlJmRo2w/hqdefault.jpg"
