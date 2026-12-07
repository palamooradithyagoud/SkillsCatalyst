import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Validates that a URL uses an explicit http:// or https:// protocol.
 * Returns null for javascript:, data:, vbscript:, control-char smuggling, or invalid URLs.
 */
export function getSafeHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) return null;
  const cleaned = rawUrl.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return null;
  try {
    const parsed = new URL(cleaned);
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Normalizes a candidate's profile/project link (e.g. "github.com/user") safely.
 * Rejects dangerous protocols such as javascript:, data:, or vbscript:.
 */
export function getSafeExternalHref(rawUrl: string | null | undefined): string {
  if (!rawUrl) return "#";
  const cleaned = rawUrl.replace(/[\u0000-\u001f\u007f]/g, "").trim();
  if (!cleaned) return "#";

  const direct = getSafeHttpUrl(cleaned);
  if (direct) return direct;

  // Reject any explicit non-http(s) scheme (e.g. "javascript:...", "data:...", "vbscript:...")
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(cleaned) || cleaned.startsWith("//")) {
    return "#";
  }

  return getSafeHttpUrl(`https://${cleaned}`) ?? "#";
}
