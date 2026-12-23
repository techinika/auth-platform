import supabase from "@/supabase/supabase";
import { findAuthorByAuthUserId, type AuthorRecord } from "./authors";
import {
  createUserSession,
  getSessionById,
  touchUserSession,
} from "./sessions-store";

export interface AuthenticatedContext {
  user: {
    id: string;
    email?: string;
    created_at?: string;
    email_confirmed_at?: string | null;
  };
  author: AuthorRecord | null;
  accessToken: string;
  sessionId: string | null;
  newSessionId: string | null;
  refreshedSession: { access_token: string; refresh_token: string } | null;
}

export async function getAuthenticatedContext(
  req: Request,
): Promise<AuthenticatedContext | null> {
  const accessToken =
    req.headers.get("Authorization")?.replace("Bearer ", "") ||
    req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1] ||
    "";

  const refreshToken =
    req.headers.get("cookie")?.match(/sb-refresh-token=([^;]+)/)?.[1] || "";

  const cookieSessionId =
    req.headers.get("cookie")?.match(/tk-session-id=([^;]+)/)?.[1] || "";

  if (!accessToken && !refreshToken) {
    return null;
  }

  let activeAccessToken = accessToken;
  let refreshedSession: { access_token: string; refresh_token: string } | null = null;

  const { data: initialData, error } = accessToken
    ? await supabase.auth.getUser(accessToken)
    : { data: { user: null }, error: { message: "No access token" } };

  let user = initialData?.user || null;

  if ((error || !user) && refreshToken) {
    const { data: refreshData, error: refreshError } =
      await supabase.auth.refreshSession({ refresh_token: refreshToken });
    if (!refreshError && refreshData.session) {
      activeAccessToken = refreshData.session.access_token;
      refreshedSession = {
        access_token: refreshData.session.access_token,
        refresh_token: refreshData.session.refresh_token,
      };
      const { data: refreshedUser } = await supabase.auth.getUser(activeAccessToken);
      user = refreshedUser?.user || null;
    }
  }

  if (!user) {
    return null;
  }

  const verifiedEmail =
    (user as { email_confirmed_at?: string | null }).email_confirmed_at &&
    user.email
      ? user.email
      : null;

  const { author, error: authorError } = await findAuthorByAuthUserId(
    user.id,
    verifiedEmail,
  );
  if (authorError) {
    console.error("Failed to resolve author profile:", authorError.message);
  }
  if (author && author.active === false) {
    return null;
  }

  let activeSessionId: string | null = null;
  let newSessionId: string | null = null;

  if (cookieSessionId) {
    const existingSession = await getSessionById(cookieSessionId);
    if (existingSession) {
      if (existingSession.revoked_at || existingSession.user_id !== user.id) {
        return null;
      }
      activeSessionId = existingSession.id;
      await touchUserSession(existingSession);
    } else {
      const created = await createUserSession({ userId: user.id, req });
      activeSessionId = created.id;
      newSessionId = created.id;
    }
  } else {
    const created = await createUserSession({ userId: user.id, req });
    activeSessionId = created.id;
    newSessionId = created.id;
  }

  return {
    user: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
      email_confirmed_at:
        (user as { email_confirmed_at?: string | null }).email_confirmed_at ?? null,
    },
    author,
    accessToken: activeAccessToken,
    sessionId: activeSessionId,
    newSessionId,
    refreshedSession,
  };
}
