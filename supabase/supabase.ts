import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import crypto from "node:crypto";

export const supabaseUrl = process.env.PROJECT_URL;
export const supabaseAnonKey = process.env.ANON_KEY;
export const serviceKey = process.env.SERVICE_KEY;

const isConfigured = Boolean(supabaseUrl && supabaseAnonKey);

interface MockUser {
  id: string;
  email: string;
  password: string;
  created_at: string;
  user_metadata: Record<string, unknown>;
}

interface MockAuthor {
  id: string;
  name: string;
  username: string;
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

interface MockSession {
  access_token: string;
  refresh_token: string;
  userId: string;
}

interface MockStore {
  users: Map<string, MockUser>;
  authors: Map<string, MockAuthor>;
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
      sessionsByAccess: new Map<string, MockSession>(),
      sessionsByRefresh: new Map<string, MockSession>(),
    };
  }
  return globalForMock.__techinikaMockSupabase;
}

function createMockSupabaseClient(): SupabaseClient {
  if (typeof globalThis !== "undefined") {
    console.warn(
      "[AI Studio] Supabase env vars (PROJECT_URL, ANON_KEY) not set — using in-memory auth & profile mock.",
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
      return {
        async insert(payload: Partial<MockAuthor> & { id: string }) {
          if (table !== "authors") {
            return { data: null, error: null };
          }
          const author: MockAuthor = {
            id: payload.id,
            name: payload.name || "",
            username: payload.username || "",
            title: payload.title ?? null,
            bio: payload.bio ?? null,
            external_link: payload.external_link ?? null,
            x_handle: payload.x_handle ?? null,
            linkedin_handle: payload.linkedin_handle ?? null,
            github_handle: payload.github_handle ?? null,
            location: payload.location ?? null,
            image_url: payload.image_url ?? null,
            image_ref: null,
            role: payload.role || "undecided",
            is_admin: Boolean(payload.is_admin),
            active: payload.active ?? true,
            lang: payload.lang || "english",
            created_at: payload.created_at || new Date().toISOString(),
          };
          store.authors.set(author.id, author);
          return { data: author, error: null };
        },

        select() {
          return {
            eq(column: string, value: string) {
              return {
                async single() {
                  if (table !== "authors" || column !== "id") {
                    return { data: null, error: { code: "PGRST116", message: "Not found" } };
                  }
                  const author = store.authors.get(value) || null;
                  if (!author) {
                    return { data: null, error: { code: "PGRST116", message: "Not found" } };
                  }
                  return { data: author, error: null };
                },
              };
            },
          };
        },

        update(fields: Partial<MockAuthor>) {
          return {
            async eq(column: string, value: string) {
              if (table !== "authors" || column !== "id") {
                return { data: null, error: null };
              }
              const existing = store.authors.get(value);
              if (!existing) {
                return { data: null, error: { message: "Author not found" } };
              }
              store.authors.set(value, { ...existing, ...fields });
              return { data: store.authors.get(value), error: null };
            },
          };
        },
      };
    },
  };

  return mockClient as unknown as SupabaseClient;
}

export function createAuthClient(): SupabaseClient {
  if (isConfigured) {
    return createClient(supabaseUrl!, supabaseAnonKey!);
  }
  return createMockSupabaseClient();
}

const supabase: SupabaseClient = isConfigured
  ? createClient(supabaseUrl!, supabaseAnonKey!)
  : createMockSupabaseClient();

export const supabaseAdmin: SupabaseClient = isConfigured
  ? createClient(supabaseUrl!, serviceKey || supabaseAnonKey!)
  : supabase;

export default supabase;
