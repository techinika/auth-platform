import { NextResponse } from "next/server";
import { isAllowedSelfServiceRole } from "@/lib/roles";
import { getCorsHeadersAsync, isTrustedMutationOrigin } from "@/lib/origins";
import { getAuthenticatedContext } from "@/lib/session";
import { updateAuthorByAuthUserId } from "@/lib/authors";

export async function OPTIONS(req: Request) {
  return new NextResponse(null, {
    status: 204,
    headers: await getCorsHeadersAsync(req, "POST, OPTIONS"),
  });
}

export async function POST(req: Request) {
  const corsHeaders = await getCorsHeadersAsync(req, "POST, OPTIONS");

  if (!isTrustedMutationOrigin(req)) {
    return NextResponse.json(
      { error: "Untrusted origin" },
      { status: 403, headers: corsHeaders },
    );
  }

  try {
    const { role } = await req.json();

    if (!role) {
      return NextResponse.json(
        { error: "Role is required" },
        { status: 400, headers: corsHeaders },
      );
    }

    if (!isAllowedSelfServiceRole(role)) {
      return NextResponse.json(
        { error: "Invalid role" },
        { status: 400, headers: corsHeaders },
      );
    }

    const ctx = await getAuthenticatedContext(req);
    if (!ctx) {
      return NextResponse.json(
        { error: "Not authenticated" },
        { status: 401, headers: corsHeaders },
      );
    }

    const { error: updateError } = await updateAuthorByAuthUserId(ctx.user.id, {
      role,
    });

    if (updateError) {
      return NextResponse.json(
        { error: updateError.message },
        { status: 400, headers: corsHeaders },
      );
    }

    return NextResponse.json(
      {
        message: "Role updated successfully",
        role,
      },
      { headers: corsHeaders },
    );
  } catch (err) {
    console.error("role update error:", err);
    return NextResponse.json(
      { error: "Server error" },
      { status: 500, headers: corsHeaders },
    );
  }
}
