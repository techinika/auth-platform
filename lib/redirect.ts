import { getConfiguredOrigins, isTechinikaHostname } from "./origins";

export function getSafeRedirect(
  raw: string | null | undefined,
  extraAllowedOrigins: string[] = [],
): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  if (trimmed.startsWith("/")) {
    if (trimmed.startsWith("//")) return null;
    const base =
      typeof window !== "undefined"
        ? window.location.origin
        : process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    try {
      const url = new URL(trimmed, base);
      return url.pathname + url.search + url.hash;
    } catch {
      return null;
    }
  }

  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }

    if (url.protocol === "https:" && isTechinikaHostname(url.hostname)) {
      return url.toString();
    }

    if (getConfiguredOrigins().includes(url.origin)) {
      return url.toString();
    }

    if (extraAllowedOrigins.includes(url.origin)) {
      return url.toString();
    }

    if (typeof window !== "undefined" && url.origin === window.location.origin) {
      return url.toString();
    }

    if (
      process.env.NODE_ENV !== "production" &&
      url.protocol === "http:" &&
      (url.hostname === "localhost" || url.hostname === "127.0.0.1")
    ) {
      return url.toString();
    }

    return null;
  } catch {
    return null;
  }
}

export function getRedirectDisplayLabel(
  raw: string | null | undefined,
  extraAllowedOrigins: string[] = [],
): string | null {
  const safe = getSafeRedirect(raw, extraAllowedOrigins);
  if (!safe) return null;
  if (safe.startsWith("/")) return safe;
  try {
    const url = new URL(safe);
    const path = url.pathname === "/" ? "" : url.pathname;
    return `${url.hostname}${path}`;
  } catch {
    return null;
  }
}

export function sanitizeExternalUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}
