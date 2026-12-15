import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  extractVideoId,
  isUsablePlaylistThumbnail,
  resolvePlaylistThumbnailUrl,
} from "../lib/learning/searchValidation";

describe("Learning YouTube Player CSP & Thumbnail Accuracy Suite", () => {
  it("allows YouTube IFrame API domains in next.config.ts script-src CSP", () => {
    const cfgPath = path.resolve(__dirname, "../next.config.ts");
    const cfg = fs.readFileSync(cfgPath, "utf-8");

    assert.ok(cfg.includes("https://www.youtube.com"), "CSP script-src/frame-src must allow youtube.com");
    assert.ok(
      cfg.includes("https://www.youtube-nocookie.com"),
      "CSP script-src/frame-src must allow youtube-nocookie.com"
    );
    assert.ok(cfg.includes("https://s.ytimg.com"), "CSP script-src must allow s.ytimg.com");

    const scriptSrcLine = cfg.split("\n").find((l) => l.includes("script-src")) || "";
    assert.ok(
      scriptSrcLine.includes("https://www.youtube.com") &&
        scriptSrcLine.includes("https://s.ytimg.com"),
      "script-src specifically must permit YouTube IFrame API scripts"
    );
  });

  it("extracts only genuine 11-char video IDs and rejects playlist IDs", () => {
    assert.strictEqual(
      extractVideoId("https://www.youtube.com/watch?v=55NvZjUZIO8"),
      "55NvZjUZIO8"
    );
    assert.strictEqual(extractVideoId("https://youtu.be/K5KVEU3aaeQ?t=12"), "K5KVEU3aaeQ");
    assert.strictEqual(
      extractVideoId("https://www.youtube.com/playlist?list=PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5"),
      null
    );
    assert.strictEqual(extractVideoId("PLsyeobzWxl7omDoEYrrf3oXvXxa6MPgek"), null);
  });

  it("rejects no_thumbnail, /vi/PL... 404s, and mismatched rfscVS0vtbw placeholder thumbnails", () => {
    assert.strictEqual(
      isUsablePlaylistThumbnail(
        "https://img.youtube.com/vi/rfscVS0vtbw/hqdefault.jpg",
        "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5"
      ),
      false
    );
    assert.strictEqual(
      isUsablePlaylistThumbnail(
        "https://i.ytimg.com/vi/PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5/hqdefault.jpg",
        "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5"
      ),
      false
    );
    assert.strictEqual(
      isUsablePlaylistThumbnail("https://i.ytimg.com/img/no_thumbnail.jpg", "PLEiEAq2VkUU"),
      false
    );
    assert.strictEqual(
      isUsablePlaylistThumbnail(
        "https://i.ytimg.com/vi/bm0OyhwFDuY/mqdefault.jpg",
        "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5"
      ),
      true
    );
    assert.strictEqual(
      isUsablePlaylistThumbnail(
        "https://i.ytimg.com/vi/rfscVS0vtbw/mqdefault.jpg",
        "rfscVS0vtbw"
      ),
      true
    );
  });

  it("never constructs broken /vi/<playlistId>/ URLs when resolving thumbnails", () => {
    const brokenPlaylistThumb = resolvePlaylistThumbnailUrl(
      {
        id: "PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5",
        playlist_url: "https://www.youtube.com/playlist?list=PLsyeobzWxl7pe_IiTfNyr55kwJPWbgxB5",
        thumbnail: "https://img.youtube.com/vi/rfscVS0vtbw/hqdefault.jpg",
      },
      true
    );
    assert.strictEqual(brokenPlaylistThumb, null);

    const videoFallback = resolvePlaylistThumbnailUrl(
      {
        id: "55NvZjUZIO8",
        playlist_url: "https://www.youtube.com/watch?v=55NvZjUZIO8",
        thumbnail: "",
      },
      false
    );
    assert.strictEqual(videoFallback, "https://i.ytimg.com/vi/55NvZjUZIO8/mqdefault.jpg");
  });

  it("ensures youtubeLoader handles errors and VideoPlayerContainer provides iframe fallback", () => {
    const loaderSrc = fs.readFileSync(
      path.resolve(__dirname, "../lib/player/youtubeLoader.ts"),
      "utf-8"
    );
    const hookSrc = fs.readFileSync(
      path.resolve(__dirname, "../hooks/useYouTubePlayer.ts"),
      "utf-8"
    );
    const containerSrc = fs.readFileSync(
      path.resolve(__dirname, "../components/learning/VideoPlayerContainer.tsx"),
      "utf-8"
    );

    assert.ok(loaderSrc.includes("tag.onerror"), "youtubeLoader must reset state on script error");
    assert.ok(hookSrc.includes("origin"), "useYouTubePlayer must pass window.location.origin");
    assert.ok(hookSrc.includes("onFallback"), "useYouTubePlayer must support fallback signaling");
    assert.ok(
      hookSrc.includes("markReady") && hookSrc.includes("Always dismiss loading state"),
      "useYouTubePlayer must clear loading overlay in both onReady and onStateChange"
    );
    assert.ok(
      containerSrc.includes("youtube.com/embed/") && containerSrc.includes("onFallback"),
      "VideoPlayerContainer must fall back cleanly to embed iframe when IFrame API stalls"
    );
  });
});
