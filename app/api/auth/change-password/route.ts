import { createClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { supabaseUrl, supabaseAnonKey } from "@/supabase/supabase";

export async function POST(req: Request) {
  const { access_token, refresh_token, newPassword } = await req.json();

  if (!access_token || !refresh_token) {
    return NextResponse.json(
      { error: "Missing reset tokens" },
      { status: 400 }
    );
  }

  const supabase = createClient(supabaseUrl!, supabaseAnonKey!);

  const { error: sessionError } = await supabase.auth.setSession({
    access_token,
    refresh_token,
  });

  if (sessionError) {
    return NextResponse.json({ error: sessionError.message }, { status: 400 });
  }

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({
    message: "Password updated successfully",
  });
}
