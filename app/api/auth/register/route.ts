import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { supabaseAdmin } from "@/supabase/supabase";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    const {
      email,
      password,
      name,
      username,
      title,
      bio,
      externalLink,
      xHandle,
      linkedinLink,
      githubHandle,
      location,
      profilePicture,
      role,
    } = body;

    const { data: signUpData, error: signUpError } =
      await supabaseAdmin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });

    if (signUpError) {
      return NextResponse.json({ error: signUpError.message }, { status: 400 });
    }

    const userId = signUpData.user.id;

    const { error: insertError } = await supabaseAdmin.from("authors").insert({
      id: userId,
      name,
      username,
      title,
      bio,
      external_link: externalLink,
      x_handle: xHandle,
      linkedin_handle: linkedinLink,
      github_handle: githubHandle,
      location,
      image_url: profilePicture,
      role,
      is_admin: false,
      lang: "english",
      created_at: new Date(),
    });

    if (insertError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      return NextResponse.json({ error: insertError.message }, { status: 400 });
    }

    return NextResponse.json({ success: true, userId }, { status: 200 });
  } catch (err) {
    console.error("Registration error:", err);
    return NextResponse.json({ error: "Server error" }, { status: 500 });
  }
}
