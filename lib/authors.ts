import { supabaseAdmin } from "@/supabase/supabase";

export interface AuthorRecord {
  id: string;
  auth_user_id: string | null;
  created_at: string;
  lang: string;
  name: string;
  bio: string | null;
  image_url: string | null;
  image_ref: { id: string; url: string } | null;
  external_link: string | null;
  is_admin: boolean | null;
  title: string | null;
  username: string | null;
  location: string | null;
  x_handle: string | null;
  github_handle: string | null;
  linkedin_handle: string | null;
  role: string;
  active: boolean | null;
  email: string | null;
}

export async function findAuthorByAuthUserId(
  authUserId: string,
): Promise<{ author: AuthorRecord | null; error: { message: string; code?: string } | null }> {
  const { data, error } = await supabaseAdmin
    .from("authors")
    .select("*, image_ref(id, url)")
    .or(`auth_user_id.eq.${authUserId},id.eq.${authUserId}`)
    .maybeSingle();

  if (error) {
    return { author: null, error };
  }

  return { author: (data as AuthorRecord | null) || null, error: null };
}

export async function updateAuthorByAuthUserId(
  authUserId: string,
  fields: Record<string, unknown>,
): Promise<{ author: AuthorRecord | null; error: { message: string; code?: string } | null }> {
  const existing = await findAuthorByAuthUserId(authUserId);
  if (existing.error) {
    return { author: null, error: existing.error };
  }
  if (!existing.author) {
    return { author: null, error: { message: "Profile record not found" } };
  }

  const { error: updateError } = await supabaseAdmin
    .from("authors")
    .update(fields)
    .eq("id", existing.author.id);

  if (updateError) {
    return { author: null, error: updateError };
  }

  return findAuthorByAuthUserId(authUserId);
}
