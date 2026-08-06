import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";
import { isAllowedSelfServiceRole } from "@/lib/roles";

export async function POST(req: Request) {
  try {
    const { role } = await req.json();

    if (!role) {
      return NextResponse.json({ error: "Role is required" }, { status: 400 });
    }

    if (!isAllowedSelfServiceRole(role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400 },
      );
    }

    const accessToken =
      req.headers.get("Authorization")?.replace("Bearer ", "") ||
      req.headers.get("cookie")?.match(/sb-access-token=([^;]+)/)?.[1];

    if (!accessToken) {
      return NextResponse.json({ error: "Not authenticated" }, { status: 401 });
    }

    // Authenticate user
    const { data: userData, error: authError } = await supabase.auth.getUser(
      accessToken
    );

    if (authError || !userData?.user) {
      return NextResponse.json({ error: "Invalid token" }, { status: 401 });
    }

    const userId = userData.user.id;

    const { error: updateError } = await supabase
      .from("authors")
      .update({ role })
      .eq("id", userId);

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 400 });
    }

    return NextResponse.json({
      message: "Role updated successfully",
      role,
    });
  } catch (err) {
    console.error("role update error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
