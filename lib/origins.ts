import { getAppByClientId, isOriginRegisteredByAnyApp } from "./apps-store";

export function isTechinikaHostname(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  return lower === "techinika.com" || lower.endsWith(".techinika.com");
}

export function getConfiguredOrigins(): string[] {
  const rawList = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_BASE_URL,
    process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL,
    process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL,
    ...(process.env.NEXT_PUBLIC_ALLOWED_ORIGINS || "").split(","),
  ];

  const origins: string[] = [];
  for (const item of rawList) {
    const trimmed = item?.trim();
    if (!trimmed) continue;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        origins.push(parsed.origin);
      }
    } catch {
      // Ignore malformed env entries
    }
  }
  return origins;
}

export function isTrustedOrigin(origin: string | null | undefined): boolean {
  if (!origin) return false;
  try {
    const parsed = new URL(origin);
    if (parsed.protocol === "https:" && isTechinikaHostname(parsed.hostname)) {
      return true;
    }
    if (getConfiguredOrigins().includes(parsed.origin)) {
      return true;
    }
    if (
      process.env.NODE_ENV !== "production" &&
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1")
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

export async function isTrustedOriginWithApps(
  origin: string | null | undefined,
  clientId?: string | null,
): Promise<boolean> {
  if (!origin) return false;
  if (isTrustedOrigin(origin)) return true;

  try {
    const parsedOrigin = new URL(origin).origin;
    if (clientId) {
      const app = await getAppByClientId(clientId);
      return Boolean(app && app.is_active && app.allowed_origins.includes(parsedOrigin));
    }
    return await isOriginRegisteredByAnyApp(parsedOrigin);
  } catch {
    return false;
  }
}

export function getCorsHeaders(
  req: Request,
  methods = "GET, OPTIONS",
): Record<string, string> {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Requested-With, X-Client-Id, X-Client-Secret",
    Vary: "Origin",
  };

  if (origin && isTrustedOrigin(origin)) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }

  return headers;
}

export async function getCorsHeadersAsync(
  req: Request,
  methods = "GET, OPTIONS",
  clientId?: string | null,
): Promise<Record<string, string>> {
  const origin = req.headers.get("origin");
  const headers: Record<string, string> = {
    "Access-Control-Allow-Methods": methods,
    "Access-Control-Allow-Headers":
      "Content-Type, Authorization, X-Requested-With, X-Client-Id, X-Client-Secret",
    Vary: "Origin",
  };

  if (origin && (await isTrustedOriginWithApps(origin, clientId))) {
    headers["Access-Control-Allow-Origin"] = origin;
    headers["Access-Control-Allow-Credentials"] = "true";
  }

  return headers;
}

function normalizeHostForProtocol(raw: string, protocol: string): string {
  const trimmed = raw.trim().toLowerCase();
  if (!trimmed) return "";
  try {
    return new URL(`${protocol}//${trimmed}`).host;
  } catch {
    return "";
  }
}

export function isTrustedMutationOrigin(req: Request): boolean {
  const origin = req.headers.get("origin");
  if (!origin) {
    return true;
  }
  if (isTrustedOrigin(origin)) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    const candidates = new Set<string>();

    const forwardedHost = req.headers.get("x-forwarded-host");
    if (forwardedHost) {
      const firstForwarded = forwardedHost.split(",")[0];
      const normalized = normalizeHostForProtocol(firstForwarded, parsed.protocol);
      if (normalized) candidates.add(normalized);
    }

    const host = req.headers.get("host");
    if (host) {
      const normalized = normalizeHostForProtocol(host, parsed.protocol);
      if (normalized) candidates.add(normalized);
    }

    try {
      const reqUrlHost = new URL(req.url).host.toLowerCase();
      if (reqUrlHost) candidates.add(reqUrlHost);
    } catch {
      // ignore malformed req.url
    }

    return candidates.has(parsed.host);
  } catch {
    return false;
  }
}

export function getCookieOptions(req: Request, maxAge: number) {
  const isProduction = process.env.NODE_ENV === "production";
  const forwardedProto = req.headers.get("x-forwarded-proto");
  const isHttps =
    isProduction || forwardedProto === "https" || req.url.startsWith("https://");

  const hostHeader = (
    req.headers.get("x-forwarded-host") || req.headers.get("host") || ""
  )
    .split(",")[0]
    .trim();
  const hostname = hostHeader.split(":")[0].toLowerCase();

  let domain: string | undefined;
  if (isProduction) {
    if (process.env.NEXT_PUBLIC_COOKIE_DOMAIN) {
      domain = process.env.NEXT_PUBLIC_COOKIE_DOMAIN;
    } else if (isTechinikaHostname(hostname)) {
      domain = ".techinika.com";
    }
  }

  return {
    httpOnly: true,
    secure: isHttps,
    domain,
    path: "/",
    maxAge,
    sameSite: (isHttps ? "none" : "lax") as "none" | "lax",
  };
}

export function getCanonicalBaseUrl(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_BASE_URL?.trim();
  if (configured) {
    try {
      const parsed = new URL(configured);
      if (parsed.protocol === "http:" || parsed.protocol === "https:") {
        return parsed.origin;
      }
    } catch {
      // ignore malformed env
    }
  }

  const forwardedHost = (
    req.headers.get("x-forwarded-host") ||
    req.headers.get("host") ||
    ""
  )
    .split(",")[0]
    .trim();
  const hostname = forwardedHost.split(":")[0].toLowerCase();
  const proto =
    req.headers.get("x-forwarded-proto") === "https" || req.url.startsWith("https://")
      ? "https"
      : "http";

  if (
    forwardedHost &&
    (isTechinikaHostname(hostname) ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname.endsWith(".run.app"))
  ) {
    return `${proto}://${forwardedHost}`;
  }

  return "https://auth.techinika.com";
}
