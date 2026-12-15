/**
 * YouTube IFrame API script loader (global singleton)
 * Loads the YT IFrame API script once and notifies queued callbacks.
 */

// ── YouTube IFrame API types ─────────────────────────────────────────────────
export interface YTPlayer {
  playVideo(): void;
  pauseVideo(): void;
  seekTo(seconds: number, allowSeekAhead: boolean): void;
  getCurrentTime(): number;
  getDuration(): number;
  getPlayerState(): number;
  destroy(): void;
}

export interface YTPlayerOptions {
  videoId: string;
  width?: string | number;
  height?: string | number;
  playerVars?: Record<string, string | number>;
  events?: {
    onReady?: (event: { target: YTPlayer }) => void;
    onStateChange?: (event: { data: number; target: YTPlayer }) => void;
    onError?: (event: { data: number; target: YTPlayer }) => void;
  };
}

export const YTPlayerState = {
  UNSTARTED: -1,
  ENDED: 0,
  PLAYING: 1,
  PAUSED: 2,
  BUFFERING: 3,
  CUED: 5,
} as const;

export type YTPlayerStateValue = (typeof YTPlayerState)[keyof typeof YTPlayerState];

export interface YTNamespace {
  PlayerState: typeof YTPlayerState;
  Player: new (elementId: string, options: YTPlayerOptions) => YTPlayer;
}

export type YT = YTPlayer;

// Keep `import type { YT }` ergonomics for hooks expecting `YT.Player` / `YT.PlayerState`
export type { YTPlayer as YTPlayerType };

declare global {
  interface Window {
    YT: YTNamespace;
    onYouTubeIframeAPIReady: (() => void) | undefined;
    _ytApiLoading: boolean;
    _ytApiReady: boolean;
    _ytReadyCallbacks: Array<() => void>;
    _ytErrorCallbacks: Array<() => void>;
  }
}

// Player state numeric constants (safe across runtimes)
export const YT_ENDED = 0;
export const YT_PLAYING = 1;
export const YT_PAUSED = 2;
export const YT_BUFFERING = 3;

/**
 * Global singleton loader for the YouTube IFrame API.
 * Ensures the <script> tag is injected only once, queues multiple hook mounts
 * safely, and surfaces script load failures instead of silently stalling.
 */
export function loadYTApi(onReady: () => void, onError?: () => void): void {
  if (typeof window === "undefined") return;

  // Already fully loaded (even if initialized outside _ytApiReady flag)
  if (window.YT?.Player) {
    window._ytApiReady = true;
    onReady();
    return;
  }

  // Queue ready & error callbacks
  if (!window._ytReadyCallbacks) window._ytReadyCallbacks = [];
  window._ytReadyCallbacks.push(onReady);

  if (onError) {
    if (!window._ytErrorCallbacks) window._ytErrorCallbacks = [];
    window._ytErrorCallbacks.push(onError);
  }

  // Patch global callback safely across multiple consumers
  const prevReady = window.onYouTubeIframeAPIReady;
  if (!window.onYouTubeIframeAPIReady || !window._ytApiLoading) {
    window.onYouTubeIframeAPIReady = () => {
      if (typeof prevReady === "function" && prevReady !== window.onYouTubeIframeAPIReady) {
        try {
          prevReady();
        } catch {}
      }
      window._ytApiReady = true;
      window._ytApiLoading = false;
      const callbacks = window._ytReadyCallbacks ?? [];
      window._ytReadyCallbacks = [];
      window._ytErrorCallbacks = [];
      callbacks.forEach((cb) => cb());
    };
  }

  // Only inject script once per active attempt
  if (!window._ytApiLoading) {
    window._ytApiLoading = true;
    const tag = document.createElement("script");
    tag.src = "https://www.youtube.com/iframe_api";
    tag.async = true;
    tag.onerror = () => {
      window._ytApiLoading = false;
      try {
        tag.remove();
      } catch {}
      const errCallbacks = window._ytErrorCallbacks ?? [];
      window._ytReadyCallbacks = [];
      window._ytErrorCallbacks = [];
      errCallbacks.forEach((cb) => cb());
    };
    document.head.appendChild(tag);
  }
}
