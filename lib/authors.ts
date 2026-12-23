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

const UUID_REGEX =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isAuthorAdmin(author: AuthorRecord | null | undefined): boolean {
  if (!author) return false;
  return (
    Boolean(author.is_admin) ||
    author.role?.trim().toLowerCase() === "admin"
  );
}

function escapeIlikePattern(value: string): string {
  return value.replace(/[\\%_]/g, "\\$&");
}

async function resolveImageRef(
  rawImageRef: unknown,
): Promise<{ id: string; url: string } | null> {
  if (!rawImageRef) return null;
  if (
    typeof rawImageRef === "object" &&
    rawImageRef !== null &&
    "id" in rawImageRef &&
    "url" in rawImageRef &&
    typeof (rawImageRef as { id?: unknown }).id === "string" &&
    typeof (rawImageRef as { url?: unknown }).url === "string"
  ) {
    return {
      id: (rawImageRef as { id: string }).id,
      url: (rawImageRef as { url: string }).url,
    };
  }
  if (typeof rawImageRef === "string" && UUID_REGEX.test(rawImageRef)) {
    const { data, error } = await supabaseAdmin
      .from("assets")
      .select("id, url")
      .eq("id", rawImageRef)
      .maybeSingle();
    if (!error && data && typeof data.id === "string" && typeof data.url === "string") {
      return { id: data.id, url: data.url };
    }
  }
  return null;
}

async function hydrateAuthor(
  raw: Record<string, unknown>,
): Promise<AuthorRecord> {
  const imageRef = await resolveImageRef(raw.image_ref);
  return {
    ...(raw as unknown as AuthorRecord),
    image_ref: imageRef,
  };
}

export async function findAuthorByAuthUserId(
  authUserId: string,
  fallbackEmail?: string | null,
): Promise<{
  author: AuthorRecord | null;
  error: { message: string; code?: string } | null;
}> {
  const normalizedId = authUserId?.trim();
  let lastError: { message: string; code?: string } | null = null;

  if (normalizedId && UUID_REGEX.test(normalizedId)) {
    // 1. Primary lookup by explicit auth_user_id link
    const byAuthId = await supabaseAdmin
      .from("authors")
      .select("*")
      .eq("auth_user_id", normalizedId)
      .maybeSingle();

    if (byAuthId.error) {
      lastError = byAuthId.error;
      console.error("Author lookup by auth_user_id failed:", byAuthId.error.message);
    } else if (byAuthId.data) {
      return {
        author: await hydrateAuthor(byAuthId.data as Record<string, unknown>),
        error: null,
      };
    }

    // 2. Fallback lookup where legacy authors.id matches auth.users.id
    const byId = await supabaseAdmin
      .from("authors")
      .select("*")
      .eq("id", normalizedId)
      .maybeSingle();

    if (byId.error) {
      lastError = byId.error;
      console.error("Author lookup by id failed:", byId.error.message);
    } else if (byId.data) {
      return {
        author: await hydrateAuthor(byId.data as Record<string, unknown>),
        error: null,
      };
    }
  }

  // 3. Fallback lookup by verified email for legacy author rows created without auth_user_id
  const normalizedEmail = fallbackEmail?.trim().toLowerCase();
  if (normalizedEmail) {
    const byEmail = await supabaseAdmin
      .from("authors")
      .select("*")
      .ilike("email", escapeIlikePattern(normalizedEmail))
      .maybeSingle();

    if (byEmail.error) {
      lastError = byEmail.error;
      console.error("Author lookup by email failed:", byEmail.error.message);
    } else if (byEmail.data) {
      const rawRow = byEmail.data as Record<string, unknown>;
      // Safely link unlinked legacy row to auth_user_id on first verified match
      if (!rawRow.auth_user_id && normalizedId && UUID_REGEX.test(normalizedId)) {
        const { error: linkError } = await supabaseAdmin
          .from("authors")
          .update({ auth_user_id: normalizedId })
          .eq("id", String(rawRow.id));
        if (!linkError) {
          rawRow.auth_user_id = normalizedId;
        }
      }
      return {
        author: await hydrateAuthor(rawRow),
        error: null,
      };
    }
  }

  return { author: null, error: lastError };
}

export async function updateAuthorByAuthUserId(
  authUserId: string,
  fields: Record<string, unknown>,
  fallbackEmail?: string | null,
): Promise<{
  author: AuthorRecord | null;
  error: { message: string; code?: string } | null;
}> {
  const existing = await findAuthorByAuthUserId(authUserId, fallbackEmail);
  if (existing.error && !existing.author) {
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

  return findAuthorByAuthUserId(authUserId, fallbackEmail);
}
