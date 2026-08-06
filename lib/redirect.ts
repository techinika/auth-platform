function getTrustedHosts(): string[] {
  return [
    process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL,
    process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL,
    process.env.NEXT_PUBLIC_BASE_URL,
  ]
    .filter((u): u is string => Boolean(u))
    .map((url) => {
      try {
        return new URL(url).host;
      } catch {
        return null;
      }
    })
    .filter((h): h is string => Boolean(h));
}

export function getSafeRedirect(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;

  try {
    const base = process.env.NEXT_PUBLIC_BASE_URL || "http://localhost:3000";
    const url = new URL(trimmed, base);
    if (url.protocol !== "http:" && url.protocol !== "https:") return null;
    if (!getTrustedHosts().includes(url.host)) return null;
    return url.toString();
  } catch {
    return null;
  }
}
