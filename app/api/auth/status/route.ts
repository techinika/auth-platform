import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

export async function GET(req: Request) {
  const access_token = req.headers.get("Authorization")?.replace("Bearer ", "");

  if (!access_token) {
    return NextResponse.json({ loggedIn: false });
  }

  const { data, error } = await supabase.auth.getUser(access_token);

  if (error || !data.user) {
    return NextResponse.json({ loggedIn: false });
  }

  return NextResponse.json({ loggedIn: true, user: data.user });
}
