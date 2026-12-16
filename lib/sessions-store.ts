import crypto from "node:crypto";
import { isSupabaseConfigured, supabaseAdmin } from "@/supabase/supabase";

export type DeviceType = "desktop" | "mobile" | "tablet" | "unknown";

export interface UserSessionRecord {
  id: string;
  user_id: string;
  device_name: string;
  device_type: DeviceType;
  browser: string;
  os: string;
  ip_address: string | null;
  user_agent: string | null;
  client_app_name: string | null;
  created_at: string;
  last_active_at: string;
  revoked_at: string | null;
}

export interface PublicUserSession {
  id: string;
  device_name: string;
  device_type: DeviceType;
  browser: string;
  os: string;
  ip_address: string | null;
  client_app_name: string | null;
  created_at: string;
  last_active_at: string;
  is_current: boolean;
}

const globalSessionsStore = globalThis as unknown as {
  __techinikaSessionsMap?: Map<string, UserSessionRecord>;
  __techinikaSessionsDbDisabled?: boolean;
};

function getMemorySessionsMap(): Map<string, UserSessionRecord> {
  if (!globalSessionsStore.__techinikaSessionsMap) {
    globalSessionsStore.__techinikaSessionsMap = new Map<string, UserSessionRecord>();
  }
  return globalSessionsStore.__techinikaSessionsMap;
}

function isMissingSessionsTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("auth_sessions"))
  );
}

export function extractClientIp(req: Request): string | null {
  const raw =
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-real-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0] ||
    "";
  const cleaned = raw.trim();
  if (!cleaned || cleaned === "unknown") return null;
  // Mask last octet for IPv4 or trailing segments for IPv6 privacy while keeping location signal
  if (cleaned.includes(".")) {
    const parts = cleaned.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.0`;
    }
  }
  return cleaned.slice(0, 64);
}

export function parseDeviceInfo(userAgentRaw: string | null): {
  device_name: string;
  device_type: DeviceType;
  browser: string;
  os: string;
  user_agent: string | null;
} {
  const ua = (userAgentRaw || "").trim();
  if (!ua) {
    return {
      device_name: "Unknown Device",
      device_type: "unknown",
      browser: "Unknown",
      os: "Unknown",
      user_agent: null,
    };
  }

  let browser = "Browser";
  if (/Edg\//i.test(ua)) browser = "Edge";
  else if (/OPR\/|Opera/i.test(ua)) browser = "Opera";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Chrome\//i.test(ua) && !/Chromium/i.test(ua)) browser = "Chrome";
  else if (/Safari\//i.test(ua) && !/Chrome\//i.test(ua)) browser = "Safari";
  else if (/curl\//i.test(ua)) browser = "cURL";
  else if (/node|undici/i.test(ua)) browser = "API Client";

  let os = "Unknown OS";
  let device_type: DeviceType = "desktop";

  if (/iPhone/i.test(ua)) {
    os = "iOS (iPhone)";
    device_type = "mobile";
  } else if (/iPad/i.test(ua)) {
    os = "iPadOS";
    device_type = "tablet";
  } else if (/Android/i.test(ua)) {
    os = "Android";
    device_type = /Mobile/i.test(ua) ? "mobile" : "tablet";
  } else if (/Mac OS X|Macintosh/i.test(ua)) {
    os = "macOS";
    device_type = "desktop";
  } else if (/Windows/i.test(ua)) {
    os = "Windows";
    device_type = "desktop";
  } else if (/Linux/i.test(ua)) {
    os = "Linux";
    device_type = "desktop";
  } else {
    device_type = "unknown";
  }

  return {
    device_name: `${browser} on ${os}`,
    device_type,
    browser,
    os,
    user_agent: ua.slice(0, 300),
  };
}

export function toPublicSession(
  s: UserSessionRecord,
  currentSessionId: string | null,
): PublicUserSession {
  return {
    id: s.id,
    device_name: s.device_name,
    device_type: s.device_type,
    browser: s.browser,
    os: s.os,
    ip_address: s.ip_address,
    client_app_name: s.client_app_name,
    created_at: s.created_at,
    last_active_at: s.last_active_at,
    is_current: Boolean(currentSessionId && s.id === currentSessionId),
  };
}

export async function createUserSession(opts: {
  userId: string;
  req: Request;
  clientAppName?: string | null;
}): Promise<UserSessionRecord> {
  const now = new Date().toISOString();
  const parsed = parseDeviceInfo(opts.req.headers.get("user-agent"));
  const ip = extractClientIp(opts.req);

  const record: UserSessionRecord = {
    id: crypto.randomUUID(),
    user_id: opts.userId,
    device_name: parsed.device_name,
    device_type: parsed.device_type,
    browser: parsed.browser,
    os: parsed.os,
    ip_address: ip,
    user_agent: parsed.user_agent,
    client_app_name: opts.clientAppName || "Techinika Auth",
    created_at: now,
    last_active_at: now,
    revoked_at: null,
  };

  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_sessions")
      .insert(record)
      .select("*")
      .single();

    if (!error && data) {
      return data as UserSessionRecord;
    }
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  getMemorySessionsMap().set(record.id, record);
  return record;
}

export async function getSessionById(
  sessionId: string,
): Promise<UserSessionRecord | null> {
  if (!sessionId) return null;

  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_sessions")
      .select("*")
      .eq("id", sessionId)
      .maybeSingle();

    if (!error) return (data as UserSessionRecord | null) || null;
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  return getMemorySessionsMap().get(sessionId) || null;
}

export async function touchUserSession(session: UserSessionRecord): Promise<void> {
  const lastMs = Date.parse(session.last_active_at || "");
  if (Number.isFinite(lastMs) && Date.now() - lastMs < 60_000) {
    return;
  }

  const now = new Date().toISOString();

  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    const { error } = await supabaseAdmin
      .from("auth_sessions")
      .update({ last_active_at: now })
      .eq("id", session.id)
      .is("revoked_at", null);

    if (!error) return;
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  const mem = getMemorySessionsMap().get(session.id);
  if (mem && !mem.revoked_at) {
    mem.last_active_at = now;
  }
}

export async function listActiveUserSessions(
  userId: string,
): Promise<UserSessionRecord[]> {
  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_sessions")
      .select("*")
      .eq("user_id", userId)
      .is("revoked_at", null)
      .order("last_active_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return data as UserSessionRecord[];
    }
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  return Array.from(getMemorySessionsMap().values())
    .filter((s) => s.user_id === userId && !s.revoked_at)
    .sort((a, b) => b.last_active_at.localeCompare(a.last_active_at));
}

export async function revokeUserSession(
  sessionId: string,
  userId: string,
): Promise<boolean> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_sessions")
      .update({ revoked_at: now })
      .eq("id", sessionId)
      .eq("user_id", userId)
      .select("id");

    if (!error) {
      return Array.isArray(data) && data.length > 0;
    }
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  const existing = getMemorySessionsMap().get(sessionId);
  if (!existing || existing.user_id !== userId) return false;
  existing.revoked_at = now;
  return true;
}

export async function revokeOtherUserSessions(
  userId: string,
  keepSessionId: string | null,
): Promise<number> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && !globalSessionsStore.__techinikaSessionsDbDisabled) {
    let query = supabaseAdmin
      .from("auth_sessions")
      .update({ revoked_at: now })
      .eq("user_id", userId)
      .is("revoked_at", null);

    if (keepSessionId) {
      query = query.neq("id", keepSessionId);
    }

    const { data, error } = await query.select("id");
    if (!error && Array.isArray(data)) {
      return data.length;
    }
    if (isMissingSessionsTableError(error)) {
      globalSessionsStore.__techinikaSessionsDbDisabled = true;
    }
  }

  let count = 0;
  for (const session of getMemorySessionsMap().values()) {
    if (
      session.user_id === userId &&
      !session.revoked_at &&
      (!keepSessionId || session.id !== keepSessionId)
    ) {
      session.revoked_at = now;
      count += 1;
    }
  }
  return count;
}

export async function revokeAllUserSessions(userId: string): Promise<void> {
  await revokeOtherUserSessions(userId, null);
}
