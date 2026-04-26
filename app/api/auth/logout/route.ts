import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

const isProduction = process.env.NODE_ENV === "production";
const cookieDomain = isProduction ? ".techinika.com" : undefined;

export async function POST(req: Request) {
  try {
    const accessToken = req.headers
      .get("Authorization")
      ?.replace("Bearer ", "");

    if (!accessToken) {
      const cookieHeader = req.headers.get("cookie") || "";
      const match = cookieHeader.match(/sb-access-token=([^;]+)/);
      if (match) {
        const [, token] = match;
        await supabase.auth.signOut({ scope: "global" });
      }
    } else {
      await supabase.auth.signOut({ scope: "global" });
    }

    const res = NextResponse.json({ message: "Logged out successfully" });
    res.cookies.set("sb-access-token", "", {
      httpOnly: true,
      secure: true,
      domain: cookieDomain,
      maxAge: 0,
      sameSite: "lax",
    });
    res.cookies.set("sb-refresh-token", "", {
      httpOnly: true,
      secure: true,
      domain: cookieDomain,
      maxAge: 0,
      sameSite: "lax",
    });

    return res;
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "Failed to log out" }, { status: 500 });
  }
}
