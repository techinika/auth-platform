import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  try {
    const token =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    if (!token) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        role: null,
      });
    }

    const { data: userData, error: authError } = await supabase.auth.getUser(
      token
    );

    if (authError || !userData?.user) {
      return NextResponse.json({
        authenticated: false,
        user: null,
        role: null,
      });
    }

    const userId = userData.user.id;

    const { data: author, error: authorError } = await supabase
      .from("authors")
      .select("role")
      .eq("id", userId)
      .single();

    const role = author?.role || "undecided";

    return NextResponse.json({
      authenticated: true,
      user: userData.user,
      role,
    });
  } catch (err) {
    console.error("Status endpoint error:", err);
    return NextResponse.json(
      { authenticated: false, user: null, role: null },
      { status: 500 }
    );
  }
}
