import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { access_token, newPassword } = await req.json();

  const { data, error } = await supabase.auth.updateUser({
    password: newPassword,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 400 });
  }

  return NextResponse.json({ message: "Password updated successfully" });
}
