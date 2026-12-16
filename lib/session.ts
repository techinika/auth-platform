import supabase from "@/supabase/supabase";
import { findAuthorByAuthUserId, type AuthorRecord } from "./authors";

export interface AuthenticatedContext {
  user: {
    id: string;
    email?: string;
    created_at?: string;
  };
  author: AuthorRecord | null;
  accessToken: string;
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

  const { author } = await findAuthorByAuthUserId(user.id);

  return {
    user: {
      id: user.id,
      email: user.email,
      created_at: user.created_at,
    },
    author,
    accessToken: activeAccessToken,
    refreshedSession,
  };
}
