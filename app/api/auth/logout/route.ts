import { NextResponse } from "next/server";
import supabase, { supabaseAdmin } from "@/supabase/supabase";
import {
  getCookieOptions,
  getCorsHeaders,
  isTrustedMutationOrigin,
} from "@/lib/origins";
import { revokeUserSession } from "@/lib/sessions-store";

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: getCorsHeaders(req, "POST, OPTIONS"),
  });
}

export async function POST(req: Request) {
  const corsHeaders = getCorsHeaders(req, "POST, OPTIONS");

  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json(
      { error: "Untrusted origin" },
      { status: 403, headers: corsHeaders },
    );
  }

  const accessToken =
    req.headers.get("Authorization")?.replace("Bearer ", "") ||
    req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];
  const sessionId =
    req.headers.get("cookie")?.match(/tk-session-id=([^;]+)/)?.[1] || "";

  if (accessToken) {
    try {
      const { data } = await supabase.auth.getUser(accessToken);
      if (data?.user?.id && sessionId) {
        await revokeUserSession(sessionId, data.user.id);
      }
      await supabaseAdmin.auth.admin.signOut(accessToken);
    } catch (error) {
      console.error("Token revocation failed:", error);
    }
  }

  const res = NextResponse.json(
    { message: "Logged out successfully" },
    { headers: corsHeaders },
  );
  const clearOpts = getCookieOptions(req, 0);
  res.cookies.set("sb-access-token", "", clearOpts);
  res.cookies.set("sb-refresh-token", "", clearOpts);
  res.cookies.set("tk-session-id", "", clearOpts);

  return res;
}
