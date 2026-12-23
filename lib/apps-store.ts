import crypto from "node:crypto";
import { isSupabaseConfigured, supabaseAdmin } from "@/supabase/supabase";
import { isAuthorAdmin, type AuthorRecord } from "./authors";

export const APP_SCOPES = [
  {
    id: "profile:basic",
    label: "Basic Identity",
    description: "User ID, full name, username, avatar URL, and primary role.",
  },
  {
    id: "profile:email",
    label: "Email Address",
    description: "Verified account email address.",
  },
  {
    id: "profile:bio",
    label: "Profile Details",
    description: "Headline title, bio, location, and language preference.",
  },
  {
    id: "profile:social",
    label: "Social & Portfolio Links",
    description: "Website link and X, GitHub, and LinkedIn handles.",
  },
  {
    id: "profile:admin",
    label: "Account Status & Admin Flags",
    description: "Account active status and organization admin permissions.",
  },
] as const;

export type AppScopeId = (typeof APP_SCOPES)[number]["id"];

export const VALID_SCOPE_IDS = new Set<string>(APP_SCOPES.map((s) => s.id));

export interface AuthAppRecord {
  id: string;
  name: string;
  description: string | null;
  app_url: string;
  client_id: string;
  client_secret_hash: string;
  client_secret_prefix: string;
  allowed_origins: string[];
  redirect_uris: string[];
  allowed_scopes: AppScopeId[];
  owner_id: string | null;
  is_active: boolean;
  is_system?: boolean;
  last_used_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface PublicAuthApp {
  id: string;
  name: string;
  description: string | null;
  app_url: string;
  client_id: string;
  client_secret_prefix: string;
  allowed_origins: string[];
  redirect_uris: string[];
  allowed_scopes: AppScopeId[];
  owner_id: string | null;
  is_active: boolean;
  is_system: boolean;
  requires_token: boolean;
  last_used_at: string | null;
  created_at: string;
  updated_at: string;
}

export function isTechinikaDomainApp(app: {
  app_url: string;
  allowed_origins: string[];
}): boolean {
  const urls = [app.app_url, ...(app.allowed_origins || [])].filter(Boolean);
  if (urls.length === 0) return false;
  return urls.every((raw) => {
    try {
      const host = new URL(raw).hostname.toLowerCase();
      return host === "techinika.com" || host.endsWith(".techinika.com");
    } catch {
      return false;
    }
  });
}

interface AuthCodeEntry {
  codeHash: string;
  userId: string;
  clientId: string;
  redirectUri: string | null;
  codeChallenge: string | null;
  codeChallengeMethod: string | null;
  expiresAt: number;
}

const globalAppsStore = globalThis as unknown as {
  __techinikaAppsMap?: Map<string, AuthAppRecord>;
  __techinikaAuthCodes?: Map<string, AuthCodeEntry>;
  __techinikaAppsDbDisabled?: boolean;
  __techinikaCodesDbDisabled?: boolean;
};

function hashSecret(secret: string): string {
  return crypto.createHash("sha256").update(secret).digest("hex");
}

function generateClientCredentials() {
  const clientId = `tka_app_${crypto.randomBytes(10).toString("hex")}`;
  const rawSecret = `tka_sec_${crypto.randomBytes(24).toString("hex")}`;
  return {
    clientId,
    rawSecret,
    secretHash: hashSecret(rawSecret),
    secretPrefix: rawSecret.slice(0, 14) + "...",
  };
}

function getMemoryAppsMap(): Map<string, AuthAppRecord> {
  if (!globalAppsStore.__techinikaAppsMap) {
    const now = new Date().toISOString();
    const map = new Map<string, AuthAppRecord>();

    const defaults: Array<Omit<AuthAppRecord, "client_secret_hash" | "client_secret_prefix">> = [
      {
        id: "11111111-1111-4111-8111-111111111101",
        name: "Techinika Platform",
        description: "Company management, public platform, and member services.",
        app_url: "https://techinika.com",
        client_id: "tka_app_techinika_web",
        allowed_origins: ["https://techinika.com", "https://www.techinika.com"],
        redirect_uris: ["https://techinika.com/companies/manage", "https://techinika.com"],
        allowed_scopes: ["profile:basic", "profile:email", "profile:bio"],
        owner_id: null,
        is_active: true,
        is_system: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111102",
        name: "Techinika Editorial",
        description: "Author publishing desk and editorial review workspace.",
        app_url: process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL || "https://editorial.techinika.com",
        client_id: "tka_app_editorial_cms",
        allowed_origins: [
          process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL || "https://editorial.techinika.com",
        ],
        redirect_uris: [
          process.env.NEXT_PUBLIC_AUTHOR_DASHBOARD_URL || "https://editorial.techinika.com",
        ],
        allowed_scopes: ["profile:basic", "profile:email", "profile:bio", "profile:social"],
        owner_id: null,
        is_active: true,
        is_system: true,
        created_at: now,
        updated_at: now,
      },
      {
        id: "11111111-1111-4111-8111-111111111103",
        name: "Organization Console",
        description: "Organization settings, team roles, and company directory.",
        app_url: process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL || "https://org.techinika.com",
        client_id: "tka_app_org_cms",
        allowed_origins: [
          process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL || "https://org.techinika.com",
        ],
        redirect_uris: [
          process.env.NEXT_PUBLIC_ORG_DASHBOARD_URL || "https://org.techinika.com",
        ],
        allowed_scopes: ["profile:basic", "profile:email", "profile:admin"],
        owner_id: null,
        is_active: true,
        is_system: true,
        created_at: now,
        updated_at: now,
      },
    ];

    for (const item of defaults) {
      map.set(item.id, {
        ...item,
        client_secret_hash: hashSecret(crypto.randomBytes(24).toString("hex")),
        client_secret_prefix: "tka_sec_system...",
      });
    }

    globalAppsStore.__techinikaAppsMap = map;
  }
  return globalAppsStore.__techinikaAppsMap;
}

function getCodesMap(): Map<string, AuthCodeEntry> {
  if (!globalAppsStore.__techinikaAuthCodes) {
    globalAppsStore.__techinikaAuthCodes = new Map<string, AuthCodeEntry>();
  }
  return globalAppsStore.__techinikaAuthCodes;
}

export interface PublicLauncherApp {
  id: string;
  name: string;
  description: string | null;
  app_url: string;
  allowed_scopes: AppScopeId[];
  is_active: boolean;
  is_system: boolean;
  requires_token: boolean;
}

export function toPublicApp(app: AuthAppRecord): PublicAuthApp {
  return {
    id: app.id,
    name: app.name,
    description: app.description,
    app_url: app.app_url,
    client_id: app.client_id,
    client_secret_prefix: app.client_secret_prefix,
    allowed_origins: app.allowed_origins || [],
    redirect_uris: app.redirect_uris || [],
    allowed_scopes: app.allowed_scopes || ["profile:basic"],
    owner_id: app.owner_id,
    is_active: app.is_active,
    is_system: Boolean(app.is_system),
    requires_token: !isTechinikaDomainApp(app),
    last_used_at: app.last_used_at || null,
    created_at: app.created_at,
    updated_at: app.updated_at,
  };
}

export function toPublicLauncherApp(app: AuthAppRecord): PublicLauncherApp {
  return {
    id: app.id,
    name: app.name,
    description: app.description,
    app_url: app.app_url,
    allowed_scopes: app.allowed_scopes || ["profile:basic"],
    is_active: app.is_active,
    is_system: Boolean(app.is_system),
    requires_token: !isTechinikaDomainApp(app),
  };
}

function isMissingTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("auth_apps"))
  );
}

function isMissingCodesTableError(err: { code?: string; message?: string } | null): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(err.message?.includes("auth_codes"))
  );
}

export async function listAllApps(): Promise<AuthAppRecord[]> {
  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      return data as AuthAppRecord[];
    }
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    }
  }
  return Array.from(getMemoryAppsMap().values());
}

export async function getAppById(id: string): Promise<AuthAppRecord | null> {
  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .select("*")
      .eq("id", id)
      .maybeSingle();

    if (!error && data) return data as AuthAppRecord;
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    }
  }
  return getMemoryAppsMap().get(id) || null;
}

export async function getAppByClientId(clientId: string): Promise<AuthAppRecord | null> {
  if (!clientId) return null;
  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .select("*")
      .eq("client_id", clientId)
      .maybeSingle();

    if (!error && data) return data as AuthAppRecord;
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    }
  }
  return (
    Array.from(getMemoryAppsMap().values()).find((a) => a.client_id === clientId) ||
    null
  );
}

export async function createAppRecord(input: {
  name: string;
  description: string | null;
  app_url: string;
  allowed_origins: string[];
  redirect_uris: string[];
  allowed_scopes: AppScopeId[];
  owner_id: string;
}): Promise<{ app: AuthAppRecord; clientSecret: string }> {
  const creds = generateClientCredentials();
  const now = new Date().toISOString();
  const newRecord: AuthAppRecord = {
    id: crypto.randomUUID(),
    name: input.name,
    description: input.description,
    app_url: input.app_url,
    client_id: creds.clientId,
    client_secret_hash: creds.secretHash,
    client_secret_prefix: creds.secretPrefix,
    allowed_origins: input.allowed_origins,
    redirect_uris: input.redirect_uris,
    allowed_scopes: input.allowed_scopes,
    owner_id: input.owner_id,
    is_active: true,
    is_system: false,
    created_at: now,
    updated_at: now,
  };

  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .insert({
        id: newRecord.id,
        name: newRecord.name,
        description: newRecord.description,
        app_url: newRecord.app_url,
        client_id: newRecord.client_id,
        client_secret_hash: newRecord.client_secret_hash,
        client_secret_prefix: newRecord.client_secret_prefix,
        allowed_origins: newRecord.allowed_origins,
        redirect_uris: newRecord.redirect_uris,
        allowed_scopes: newRecord.allowed_scopes,
        owner_id: newRecord.owner_id,
        is_active: true,
      })
      .select("*")
      .single();

    if (!error && data) {
      return { app: data as AuthAppRecord, clientSecret: creds.rawSecret };
    }
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    } else if (error) {
      throw new Error(error.message);
    }
  }

  getMemoryAppsMap().set(newRecord.id, newRecord);
  return { app: newRecord, clientSecret: creds.rawSecret };
}

export async function updateAppRecord(
  id: string,
  updates: Partial<{
    name: string;
    description: string | null;
    app_url: string;
    allowed_origins: string[];
    redirect_uris: string[];
    allowed_scopes: AppScopeId[];
    is_active: boolean;
  }>,
): Promise<AuthAppRecord | null> {
  const now = new Date().toISOString();

  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .update({ ...updates, updated_at: now })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error && data) return data as AuthAppRecord;
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    } else if (error) {
      throw new Error(error.message);
    }
  }

  const map = getMemoryAppsMap();
  const existing = map.get(id);
  if (!existing) return null;
  const updated: AuthAppRecord = {
    ...existing,
    ...updates,
    updated_at: now,
  };
  map.set(id, updated);
  return updated;
}

export async function rotateAppSecretRecord(
  id: string,
): Promise<{ app: AuthAppRecord; clientSecret: string } | null> {
  const rawSecret = `tka_sec_${crypto.randomBytes(24).toString("hex")}`;
  const secretHash = hashSecret(rawSecret);
  const secretPrefix = rawSecret.slice(0, 14) + "...";
  const now = new Date().toISOString();

  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_apps")
      .update({
        client_secret_hash: secretHash,
        client_secret_prefix: secretPrefix,
        updated_at: now,
      })
      .eq("id", id)
      .select("*")
      .maybeSingle();

    if (!error && data) {
      return { app: data as AuthAppRecord, clientSecret: rawSecret };
    }
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    } else if (error) {
      throw new Error(error.message);
    }
  }

  const map = getMemoryAppsMap();
  const existing = map.get(id);
  if (!existing) return null;
  const updated: AuthAppRecord = {
    ...existing,
    client_secret_hash: secretHash,
    client_secret_prefix: secretPrefix,
    updated_at: now,
  };
  map.set(id, updated);
  return { app: updated, clientSecret: rawSecret };
}

export async function deleteAppRecord(id: string): Promise<boolean> {
  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    const { error } = await supabaseAdmin.from("auth_apps").delete().eq("id", id);
    if (!error) return true;
    if (isMissingTableError(error)) {
      globalAppsStore.__techinikaAppsDbDisabled = true;
    } else {
      throw new Error(error.message);
    }
  }

  return getMemoryAppsMap().delete(id);
}

export function verifyAppSecret(app: AuthAppRecord, candidateSecret: string): boolean {
  if (!candidateSecret || !app.client_secret_hash) return false;
  const candidateHash = hashSecret(candidateSecret);
  const a = Buffer.from(app.client_secret_hash, "utf8");
  const b = Buffer.from(candidateHash, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function touchAppLastUsed(appId: string): Promise<void> {
  const now = new Date().toISOString();
  if (isSupabaseConfigured && !globalAppsStore.__techinikaAppsDbDisabled) {
    await supabaseAdmin
      .from("auth_apps")
      .update({ last_used_at: now })
      .eq("id", appId)
      .then(() => {}, () => {});
  }
  const mem = getMemoryAppsMap().get(appId);
  if (mem) mem.last_used_at = now;
}

export async function issueAuthCode(opts: {
  userId: string;
  clientId: string;
  redirectUri?: string | null;
  codeChallenge?: string | null;
  codeChallengeMethod?: string | null;
}): Promise<string> {
  const code = `tkc_${crypto.randomBytes(20).toString("hex")}`;
  const codeHash = hashSecret(code);
  const expiresAtMs = Date.now() + 60_000;
  const expiresAtIso = new Date(expiresAtMs).toISOString();

  if (isSupabaseConfigured && !globalAppsStore.__techinikaCodesDbDisabled) {
    const { error } = await supabaseAdmin.from("auth_codes").insert({
      code_hash: codeHash,
      user_id: opts.userId,
      client_id: opts.clientId,
      redirect_uri: opts.redirectUri || null,
      code_challenge: opts.codeChallenge || null,
      code_challenge_method: opts.codeChallengeMethod || null,
      expires_at: expiresAtIso,
    });
    if (!error) return code;
    if (isMissingCodesTableError(error)) {
      globalAppsStore.__techinikaCodesDbDisabled = true;
    }
  }

  const map = getCodesMap();
  const now = Date.now();
  for (const [k, entry] of map.entries()) {
    if (entry.expiresAt <= now) map.delete(k);
  }
  map.set(codeHash, {
    codeHash,
    userId: opts.userId,
    clientId: opts.clientId,
    redirectUri: opts.redirectUri || null,
    codeChallenge: opts.codeChallenge || null,
    codeChallengeMethod: opts.codeChallengeMethod || null,
    expiresAt: expiresAtMs,
  });
  return code;
}

function verifyPkce(
  codeChallenge: string | null,
  method: string | null,
  codeVerifier: string | null | undefined,
): boolean {
  if (!codeChallenge) return true;
  if (!codeVerifier) return false;
  if (method === "S256") {
    const digest = crypto
      .createHash("sha256")
      .update(codeVerifier)
      .digest("base64url");
    return digest === codeChallenge;
  }
  if (!method || method === "plain") {
    return codeVerifier === codeChallenge;
  }
  return false;
}

export async function consumeAuthCode(opts: {
  code: string;
  clientId: string;
  redirectUri?: string | null;
  codeVerifier?: string | null;
}): Promise<{ userId: string } | null> {
  const codeHash = hashSecret(opts.code);
  const nowIso = new Date().toISOString();

  if (isSupabaseConfigured && !globalAppsStore.__techinikaCodesDbDisabled) {
    const { data, error } = await supabaseAdmin
      .from("auth_codes")
      .update({ consumed_at: nowIso })
      .eq("code_hash", codeHash)
      .eq("client_id", opts.clientId)
      .is("consumed_at", null)
      .select("*")
      .maybeSingle();

    if (!error) {
      if (!data) return null;
      const row = data as {
        user_id: string;
        redirect_uri: string | null;
        code_challenge: string | null;
        code_challenge_method: string | null;
        expires_at: string;
      };
      if (Date.parse(row.expires_at) <= Date.now()) return null;
      if (row.redirect_uri && opts.redirectUri && row.redirect_uri !== opts.redirectUri) {
        return null;
      }
      if (!verifyPkce(row.code_challenge, row.code_challenge_method, opts.codeVerifier)) {
        return null;
      }
      return { userId: row.user_id };
    }
    if (isMissingCodesTableError(error)) {
      globalAppsStore.__techinikaCodesDbDisabled = true;
    }
  }

  const map = getCodesMap();
  const entry = map.get(codeHash);
  if (!entry) return null;
  map.delete(codeHash);
  if (entry.expiresAt <= Date.now() || entry.clientId !== opts.clientId) {
    return null;
  }
  if (entry.redirectUri && opts.redirectUri && entry.redirectUri !== opts.redirectUri) {
    return null;
  }
  if (!verifyPkce(entry.codeChallenge, entry.codeChallengeMethod, opts.codeVerifier)) {
    return null;
  }
  return { userId: entry.userId };
}

export function filterAuthorByScopes(
  author: AuthorRecord | null,
  fallbackEmail: string | null | undefined,
  userId: string,
  scopes: string[],
): Record<string, unknown> {
  const allowed = new Set(scopes);
  const payload: Record<string, unknown> = {
    id: author?.auth_user_id || author?.id || userId,
    author_id: author?.id || null,
  };

  if (allowed.has("profile:basic")) {
    payload.name = author?.name || null;
    payload.username = author?.username || null;
    payload.image_url = author?.image_ref?.url || author?.image_url || null;
    payload.role = author?.role || "reader";
  }

  if (allowed.has("profile:email")) {
    payload.email = author?.email || fallbackEmail || null;
  }

  if (allowed.has("profile:bio")) {
    payload.title = author?.title || null;
    payload.bio = author?.bio || null;
    payload.location = author?.location || null;
    payload.lang = author?.lang || "en";
  }

  if (allowed.has("profile:social")) {
    payload.external_link = author?.external_link || null;
    payload.x_handle = author?.x_handle || null;
    payload.github_handle = author?.github_handle || null;
    payload.linkedin_handle = author?.linkedin_handle || null;
  }

  if (allowed.has("profile:admin")) {
    payload.is_admin = isAuthorAdmin(author);
    payload.active = author?.active ?? true;
  }

  return payload;
}

export function isRedirectAllowedForApp(rawUrl: string, app: AuthAppRecord): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    if (!app.is_active) return false;
    if (app.allowed_origins.includes(parsed.origin)) return true;
    return app.redirect_uris.some((uri) => {
      try {
        const allowed = new URL(uri);
        return (
          allowed.origin === parsed.origin &&
          (parsed.pathname === allowed.pathname ||
            parsed.pathname.startsWith(allowed.pathname.replace(/\/+$/, "") + "/"))
        );
      } catch {
        return false;
      }
    });
  } catch {
    return false;
  }
}

export async function isOriginRegisteredByAnyApp(origin: string): Promise<boolean> {
  try {
    const parsedOrigin = new URL(origin).origin;
    const apps = await listAllApps();
    return apps.some(
      (app) => app.is_active && app.allowed_origins.includes(parsedOrigin),
    );
  } catch {
    return false;
  }
}

export async function isRedirectRegisteredByAnyApp(rawUrl: string): Promise<boolean> {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return false;
    const apps = await listAllApps();
    return apps.some((app) => isRedirectAllowedForApp(rawUrl, app));
  } catch {
    return false;
  }
}
