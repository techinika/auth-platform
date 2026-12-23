import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

export const supabaseUrl = process.env.PROJECT_URL || process.env.SUPABASE_URL;
export const supabaseAnonKey =
  process.env.SUPABASE_PUBLISHABLE_KEY || process.env.ANON_KEY;
export const serviceKey =
  process.env.SUPABASE_SECRET_KEY ||
  process.env.SERVICE_ROLE_KEY ||
  process.env.SERVICE_KEY;

export const isSupabaseConfigured = Boolean(supabaseUrl && supabaseAnonKey);

export interface MockAuthor {
  id: string;
  auth_user_id: string | null;
  email: string | null;
  name: string;
  username: string | null;
  title: string | null;
  bio: string | null;
  external_link: string | null;
  x_handle: string | null;
  linkedin_handle: string | null;
  github_handle: string | null;
  location: string | null;
  image_url: string | null;
  image_ref: { id: string; url: string } | null;
  role: string;
  is_admin: boolean;
  active: boolean;
  lang: string;
  created_at: string | Date;
}

interface MockUser {
  id: string;
  email: string;
  password: string;
  created_at: string;
  user_metadata: Record<string, unknown>;
}

interface MockSession {
  access_token: string;
  refresh_token: string;
  userId: string;
}

interface MockAsset {
  id: string;
  created_at: string;
  updated_at: string;
  name: string;
  url: string;
  type: "image" | "video" | "doc";
  views: number;
  author_id: string | null;
}

interface MockStore {
  users: Map<string, MockUser>;
  authors: Map<string, MockAuthor>;
  assets: Map<string, MockAsset>;
  sessionsByAccess: Map<string, MockSession>;
  sessionsByRefresh: Map<string, MockSession>;
}

const globalForMock = globalThis as unknown as {
  __techinikaMockSupabase?: MockStore;
};

function getMockStore(): MockStore {
  if (!globalForMock.__techinikaMockSupabase) {
    globalForMock.__techinikaMockSupabase = {
      users: new Map<string, MockUser>(),
      authors: new Map<string, MockAuthor>(),
      assets: new Map<string, MockAsset>(),
      sessionsByAccess: new Map<string, MockSession>(),
      sessionsByRefresh: new Map<string, MockSession>(),
    };
  }
  return globalForMock.__techinikaMockSupabase;
}

const DEFAULT_PLACEHOLDER_AVATAR =
  "https://res.cloudinary.com/dr4j56nk5/image/upload/v1772794511/placeholder_1_s0h2fu.jpg";

function matchAuthor(author: MockAuthor, filters: Array<{ col: string; val: string }>, orExpr: string | null): boolean {
  for (const f of filters) {
    const val = (author as unknown as Record<string, unknown>)[f.col];
    if (String(val ?? "") !== f.val) return false;
  }
  if (orExpr) {
    const clauses = orExpr.split(",").map((s) => s.trim());
    const anyMatched = clauses.some((clause) => {
      const match = clause.match(/^([^.]+)\.eq\.(.+)$/);
      if (!match) return false;
      const [, col, val] = match;
      return String((author as unknown as Record<string, unknown>)[col] ?? "") === val;
    });
    if (!anyMatched) return false;
  }
  return true;
}

function createMockSupabaseClient(): SupabaseClient {
  if (typeof globalThis !== "undefined") {
    console.warn(
      "[AI Studio] Supabase PROJECT_URL / ANON_KEY not set — using in-memory auth & authors mock.",
    );
  }

  let currentSessionUserId: string | null = null;

  const toPublicUser = (u: MockUser) => ({
    id: u.id,
    email: u.email,
    created_at: u.created_at,
    user_metadata: u.user_metadata,
    app_metadata: {},
    aud: "authenticated",
    role: "authenticated",
  });

  const issueSession = (userId: string): MockSession => {
    const store = getMockStore();
    const session: MockSession = {
      access_token: `mock-access-${crypto.randomUUID()}`,
      refresh_token: `mock-refresh-${crypto.randomUUID()}`,
      userId,
    };
    store.sessionsByAccess.set(session.access_token, session);
    store.sessionsByRefresh.set(session.refresh_token, session);
    return session;
  };

  const mockClient = {
    auth: {
      async signInWithPassword({
        email,
        password,
      }: {
        email: string;
        password: string;
      }) {
        const store = getMockStore();
        const normalizedEmail = String(email || "").trim().toLowerCase();
        const found = Array.from(store.users.values()).find(
          (u) => u.email.toLowerCase() === normalizedEmail,
        );
        if (!found || found.password !== password) {
          return {
            data: { user: null, session: null },
            error: { message: "Invalid login credentials" },
          };
        }
        const session = issueSession(found.id);
        return {
          data: {
            user: toPublicUser(found),
            session: {
              access_token: session.access_token,
              refresh_token: session.refresh_token,
              user: toPublicUser(found),
            },
          },
          error: null,
        };
      },

      async getUser(token?: string) {
        if (!token) {
          return {
            data: { user: null },
            error: { message: "Missing access token" },
          };
        }
        const store = getMockStore();
        const session = store.sessionsByAccess.get(token);
        if (!session) {
          return {
            data: { user: null },
            error: { message: "Invalid or expired token" },
          };
        }
        const user = store.users.get(session.userId);
        if (!user) {
          return {
            data: { user: null },
            error: { message: "User not found" },
          };
        }
        return { data: { user: toPublicUser(user) }, error: null };
      },

      async refreshSession({ refresh_token }: { refresh_token: string }) {
        const store = getMockStore();
        const existing = store.sessionsByRefresh.get(refresh_token);
        if (!existing) {
          return {
            data: { session: null, user: null },
            error: { message: "Invalid refresh token" },
          };
        }
        const user = store.users.get(existing.userId);
        if (!user) {
          return {
            data: { session: null, user: null },
            error: { message: "User not found" },
          };
        }
        const nextSession = issueSession(user.id);
        return {
          data: {
            user: toPublicUser(user),
            session: {
              access_token: nextSession.access_token,
              refresh_token: nextSession.refresh_token,
              user: toPublicUser(user),
            },
          },
          error: null,
        };
      },

      async setSession({
        access_token,
        refresh_token,
      }: {
        access_token: string;
        refresh_token: string;
      }) {
        const store = getMockStore();
        const session =
          store.sessionsByAccess.get(access_token) ||
          store.sessionsByRefresh.get(refresh_token);
        if (!session) {
          return {
            data: { session: null, user: null },
            error: { message: "Invalid reset session" },
          };
        }
        currentSessionUserId = session.userId;
        return { data: { session, user: null }, error: null };
      },

      async updateUser({ password }: { password?: string }) {
        if (!currentSessionUserId) {
          return {
            data: { user: null },
            error: { message: "Auth session missing" },
          };
        }
        const store = getMockStore();
        const user = store.users.get(currentSessionUserId);
        if (!user) {
          return {
            data: { user: null },
            error: { message: "User not found" },
          };
        }
        if (password) {
          user.password = password;
        }
        return { data: { user: toPublicUser(user) }, error: null };
      },

      admin: {
        async createUser({
          email,
          password,
        }: {
          email: string;
          password: string;
          email_confirm?: boolean;
        }) {
          const store = getMockStore();
          const normalizedEmail = String(email || "").trim().toLowerCase();
          if (!normalizedEmail || !password) {
            return {
              data: { user: null },
              error: { message: "Email and password are required" },
            };
          }
          const exists = Array.from(store.users.values()).some(
            (u) => u.email.toLowerCase() === normalizedEmail,
          );
          if (exists) {
            return {
              data: { user: null },
              error: { message: "User already registered" },
            };
          }
          const id = crypto.randomUUID();
          const user: MockUser = {
            id,
            email: normalizedEmail,
            password,
            created_at: new Date().toISOString(),
            user_metadata: {},
          };
          store.users.set(id, user);
          return { data: { user: toPublicUser(user) }, error: null };
        },

        async deleteUser(userId: string) {
          const store = getMockStore();
          store.users.delete(userId);
          store.authors.delete(userId);
          return { data: { user: null }, error: null };
        },

        async signOut(accessToken: string) {
          const store = getMockStore();
          const session = store.sessionsByAccess.get(accessToken);
          if (session) {
            store.sessionsByAccess.delete(session.access_token);
            store.sessionsByRefresh.delete(session.refresh_token);
          }
          return { error: null };
        },

        async generateLink({
          email,
          options,
        }: {
          type: string;
          email: string;
          options?: { redirectTo?: string };
        }) {
          const store = getMockStore();
          const normalizedEmail = String(email || "").trim().toLowerCase();
          const found = Array.from(store.users.values()).find(
            (u) => u.email.toLowerCase() === normalizedEmail,
          );
          if (!found) {
            return {
              data: { properties: null },
              error: { message: "User not found" },
            };
          }
          const session = issueSession(found.id);
          const redirectTo =
            options?.redirectTo || "http://localhost:3000/change-password";
          const actionLink = `${redirectTo}#access_token=${session.access_token}&refresh_token=${session.refresh_token}&type=recovery`;
          return {
            data: {
              user: toPublicUser(found),
              properties: {
                action_link: actionLink,
              },
            },
            error: null,
          };
        },
      },
    },

    from(table: string) {
      const store = getMockStore();
      if (table === "assets") {
        return {
          insert(payload: Partial<MockAsset>) {
            const name = String(payload.name || "");
            const exists = Array.from(store.assets.values()).some(
              (a) => a.name === name,
            );
            if (exists) {
              return {
                select: () => ({
                  single: async () => ({
                    data: null,
                    error: { code: "23505", message: "Asset name already exists" },
                  }),
                }),
              };
            }
            const now = new Date().toISOString();
            const asset: MockAsset = {
              id: payload.id || crypto.randomUUID(),
              created_at: now,
              updated_at: now,
              name,
              url: String(payload.url || ""),
              type: (payload.type as MockAsset["type"]) || "image",
              views: typeof payload.views === "number" ? payload.views : 0,
              author_id: payload.author_id ?? null,
            };
            store.assets.set(asset.id, asset);
            return {
              select: () => ({
                single: async () => ({ data: asset, error: null }),
              }),
            };
          },
          select() {
            const filters: Array<{ col: string; val: string }> = [];
            const builder = {
              eq(col: string, val: string) {
                filters.push({ col, val });
                return builder;
              },
              async maybeSingle() {
                const found =
                  Array.from(store.assets.values()).find((a) =>
                    filters.every(
                      (f) => String((a as unknown as Record<string, unknown>)[f.col] ?? "") === f.val,
                    ),
                  ) || null;
                return { data: found, error: null };
              },
            };
            return builder;
          },
        };
      }

      if (table !== "authors") {
        return {
          select() {
            return {
              order() {
                return Promise.resolve({ data: null, error: { code: "42P01", message: "Table not in mock" } });
              },
              eq() {
                return {
                  maybeSingle: async () => ({ data: null, error: { code: "42P01", message: "Table not in mock" } }),
                  single: async () => ({ data: null, error: { code: "42P01", message: "Table not in mock" } }),
                };
              },
            };
          },
          insert: async () => ({ data: null, error: { code: "42P01", message: "Table not in mock" } }),
          update: () => ({ eq: async () => ({ data: null, error: { code: "42P01", message: "Table not in mock" } }) }),
          delete: () => ({ eq: async () => ({ data: null, error: { code: "42P01", message: "Table not in mock" } }) }),
        };
      }

      return {
        async insert(payload: Partial<MockAuthor>) {
          const id = payload.id || crypto.randomUUID();
          const lang = payload.lang || "en";
          const existingList = Array.from(store.authors.values());
          if (
            payload.username &&
            existingList.some((a) => a.username === payload.username)
          ) {
            return {
              data: null,
              error: { code: "23505", message: "Username already taken" },
            };
          }
          if (
            payload.email &&
            existingList.some(
              (a) => a.email?.toLowerCase() === payload.email?.toLowerCase(),
            )
          ) {
            return {
              data: null,
              error: { code: "23505", message: "Email already registered" },
            };
          }
          if (
            payload.name &&
            existingList.some((a) => a.name === payload.name && a.lang === lang)
          ) {
            return {
              data: null,
              error: {
                code: "23505",
                message: "An account with this name already exists for this language",
              },
            };
          }

          const author: MockAuthor = {
            id,
            auth_user_id: payload.auth_user_id ?? id,
            email: payload.email ?? null,
            name: payload.name || "",
            username: payload.username ?? null,
            title: payload.title ?? null,
            bio: payload.bio ?? null,
            external_link: payload.external_link ?? null,
            x_handle: payload.x_handle ?? null,
            linkedin_handle: payload.linkedin_handle ?? null,
            github_handle: payload.github_handle ?? null,
            location: payload.location ?? null,
            image_url: payload.image_url || DEFAULT_PLACEHOLDER_AVATAR,
            image_ref: null,
            role: payload.role || "reader",
            is_admin:
              existingList.length === 0 ? true : Boolean(payload.is_admin),
            active: payload.active ?? true,
            lang,
            created_at: payload.created_at || new Date().toISOString(),
          };
          store.authors.set(author.id, author);
          return { data: author, error: null };
        },

        select() {
          const filters: Array<{ col: string; val: string; ilike?: boolean }> = [];
          let orExpr: string | null = null;
          const matchesFilters = (a: MockAuthor) => {
            const eqFilters = filters.filter((f) => !f.ilike);
            if (!matchAuthor(a, eqFilters, orExpr)) return false;
            for (const f of filters.filter((x) => x.ilike)) {
              const raw = String((a as unknown as Record<string, unknown>)[f.col] ?? "");
              const needle = f.val.replace(/\\([%_\\])/g, "$1").toLowerCase();
              if (raw.toLowerCase() !== needle) return false;
            }
            return true;
          };
          const builder = {
            eq(column: string, value: string) {
              filters.push({ col: column, val: value });
              return builder;
            },
            ilike(column: string, value: string) {
              filters.push({ col: column, val: value, ilike: true });
              return builder;
            },
            or(expr: string) {
              orExpr = expr;
              return builder;
            },
            async single() {
              const found = Array.from(store.authors.values()).find(matchesFilters);
              if (!found) {
                return {
                  data: null,
                  error: { code: "PGRST116", message: "Not found" },
                };
              }
              const refId =
                typeof found.image_ref === "string"
                  ? found.image_ref
                  : found.image_ref?.id;
              const asset = refId ? store.assets.get(refId) : null;
              return {
                data: {
                  ...found,
                  image_ref: asset ? { id: asset.id, url: asset.url } : null,
                },
                error: null,
              };
            },
            async maybeSingle() {
              const found =
                Array.from(store.authors.values()).find(matchesFilters) || null;
              if (!found) return { data: null, error: null };
              const refId =
                typeof found.image_ref === "string"
                  ? found.image_ref
                  : found.image_ref?.id;
              const asset = refId ? store.assets.get(refId) : null;
              return {
                data: {
                  ...found,
                  image_ref: asset ? { id: asset.id, url: asset.url } : null,
                },
                error: null,
              };
            },
          };
          return builder;
        },

        update(fields: Partial<MockAuthor>) {
          const filters: Array<{ col: string; val: string }> = [];
          let orExpr: string | null = null;
          const builder = {
            eq(column: string, value: string) {
              filters.push({ col: column, val: value });
              return builder;
            },
            or(expr: string) {
              orExpr = expr;
              return builder;
            },
            then<TResult1 = unknown, TResult2 = never>(
              onfulfilled?: ((value: { data: MockAuthor | null; error: { message: string } | null }) => TResult1 | PromiseLike<TResult1>) | null,
              onrejected?: ((reason: unknown) => TResult2 | PromiseLike<TResult2>) | null,
            ) {
              const found = Array.from(store.authors.values()).find((a) =>
                matchAuthor(a, filters, orExpr),
              );
              const result = found
                ? (() => {
                    const updated = { ...found, ...fields };
                    store.authors.set(found.id, updated);
                    return { data: updated, error: null };
                  })()
                : { data: null, error: { message: "Author not found" } };
              return Promise.resolve(result).then(onfulfilled, onrejected);
            },
          };
          return builder;
        },
      };
    },
  };

  return mockClient as unknown as SupabaseClient;
}

export function createAuthClient(): SupabaseClient {
  if (isSupabaseConfigured) {
    return createClient(supabaseUrl!, supabaseAnonKey!);
  }
  return createMockSupabaseClient();
}

const supabase: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : createMockSupabaseClient();

export const supabaseAdmin: SupabaseClient = isSupabaseConfigured
  ? createClient(supabaseUrl!, serviceKey || supabaseAnonKey!)
  : supabase;

export default supabase;
