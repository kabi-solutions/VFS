import { NextResponse } from "next/server";
import type { ApplicationPackage, BorrowerParty } from "@/lib/apply/package";
import { buildContactPrefill } from "@/lib/credit/contact-prefill";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

/**
 * Contact-only prefill for returning borrowers (session required).
 * Never returns financial package fields — name / email / phone only.
 */
export async function GET(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (session.user.role !== "borrower") {
    return NextResponse.json({
      contact: buildContactPrefill({
        profile: {
          full_name: session.user.full_name,
          email: session.user.email,
          phone: session.user.phone,
        },
      }),
    });
  }

  const { searchParams } = new URL(request.url);
  const priorId = searchParams.get("prior")?.trim() || null;
  const db = await createClient();

  let packageBorrower: Partial<BorrowerParty> | null = null;

  if (priorId) {
    const { data: prior } = await db
      .from("loan_applications")
      .select("id, borrower_id, package")
      .eq("id", priorId)
      .eq("borrower_id", session.user.id)
      .maybeSingle();
    if (prior) {
      const pkg = (prior as { package: ApplicationPackage | null }).package;
      packageBorrower = pkg?.borrower ?? null;
    }
  }

  if (!packageBorrower) {
    const { data: latest } = await db
      .from("loan_applications")
      .select("package")
      .eq("borrower_id", session.user.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const pkg = (latest as { package: ApplicationPackage | null } | null)?.package;
    packageBorrower = pkg?.borrower ?? null;
  }

  return NextResponse.json({
    contact: buildContactPrefill({
      profile: {
        full_name: session.user.full_name,
        email: session.user.email,
        phone: session.user.phone,
      },
      packageBorrower,
    }),
  });
}
