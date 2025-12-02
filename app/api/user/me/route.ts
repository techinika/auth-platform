import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  try {
    const accessToken =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    if (!accessToken) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Get auth user
    const { data: userData, error: authError } = await supabase.auth.getUser(
      accessToken
    );

    if (authError || !userData?.user) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const userId = userData.user.id;

    const { data: author, error: authorError } = await supabase
      .from("authors")
      .select("*")
      .eq("id", userId)
      .single();

    if (authorError && authorError.code !== "PGRST116") {
      return NextResponse.json({ error: authorError.message }, { status: 400 });
    }

    return NextResponse.json({
      user: userData.user,
      author: author || null,
    });
  } catch (err) {
    console.error("me endpoint error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
