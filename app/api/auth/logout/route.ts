import { NextResponse } from "next/server";
import { supabaseAdmin } from "@/supabase/supabase";

const isProduction = process.env.NODE_ENV === "production";
const cookieDomain = isProduction ? process.env.NEXT_PUBLIC_COOKIE_DOMAIN || undefined : undefined;

export async function POST(req: Request) {
  const accessToken =
    req.headers.get("Authorization")?.replace("Bearer ", "") ||
    req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

  if (accessToken) {
    try {
      await supabaseAdmin.auth.admin.signOut(accessToken);
    } catch (error) {
      console.error("Token revocation failed:", error);
    }
  }

  const res = NextResponse.json({ message: "Logged out successfully" });
  res.cookies.set("sb-access-token", "", {
    httpOnly: true,
    secure: isProduction,
    domain: cookieDomain,
    path: "/",
    maxAge: 0,
    sameSite: "lax",
  });
  res.cookies.set("sb-refresh-token", "", {
    httpOnly: true,
    secure: isProduction,
    domain: cookieDomain,
    path: "/",
    maxAge: 0,
    sameSite: "lax",
  });

  return res;
}
