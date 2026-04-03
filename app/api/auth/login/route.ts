import supabase from "@/supabase/supabase";
import { NextResponse } from "next/server";

export async function POST(req: Request) {
  const { email, password } = await req.json();

  const { data, error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 401 });
  }

  const response = NextResponse.json({ user: data.user });
  if (data.session) {
    response.cookies.set("sb-access-token", data.session.access_token, {
      httpOnly: true,
      secure: true,
      domain: ".techinika.com",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
      sameSite: "none",
    });
  }

  return response;
}
