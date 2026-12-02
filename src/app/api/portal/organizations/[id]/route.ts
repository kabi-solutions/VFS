import { NextResponse } from "next/server";
import { mapOrganization } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

type PatchBody = {
  lender_portal_url?: string | null;
  lender_field_map?: unknown | null;
  website?: string | null;
  contact_email?: string | null;
};

/** Vault ops: update lender portal handoff URL / field map stub. */
export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (session.user.role !== "vault" && session.user.role !== "processor") {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { id } = await context.params;
  let body: PatchBody;
  try {
    body = (await request.json()) as PatchBody;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const patch: Record<string, unknown> = {};
  if ("lender_portal_url" in body) {
    const url = body.lender_portal_url;
    patch.lender_portal_url =
      url == null || String(url).trim() === "" ? null : String(url).trim();
  }
  if ("lender_field_map" in body) {
    patch.lender_field_map = body.lender_field_map ?? null;
  }
  if ("website" in body) {
    patch.website =
      body.website == null || String(body.website).trim() === ""
        ? null
        : String(body.website).trim();
  }
  if ("contact_email" in body) {
    patch.contact_email =
      body.contact_email == null || String(body.contact_email).trim() === ""
        ? null
        : String(body.contact_email).trim();
  }

  if (Object.keys(patch).length === 0) {
    return NextResponse.json({ error: "No fields to update" }, { status: 400 });
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("organizations")
    .update(patch)
    .eq("id", id)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Organization not found" }, { status: 404 });

  return NextResponse.json({
    organization: mapOrganization(data as Record<string, unknown>),
  });
}
