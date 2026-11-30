import { NextResponse } from "next/server";
import { isCreditCheckValid } from "@/lib/credit/validity";
import { mapCreditCheck } from "@/lib/credit-check";
import { mapApplication, mapCondition, mapDocument, mapDrawSchedule, mapStatusEvent, mapUser } from "@/lib/data/mappers";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";
export const runtime = "nodejs";
type Params = { params: Promise<{ id: string }> };
export async function GET(_request: Request, { params }: Params) {
  if (!isSupabaseConfigured()) return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  const session = await getServerAppSession();
  if (!session) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { id } = await params;
  const supabase = await createClient();
  const { data: app, error } = await supabase.from("loan_applications").select("*").eq("id", id).maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!app) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const application = mapApplication(app as Record<string, unknown>);
  const [{ data: events }, { data: documents }, { data: conditions }, { data: draws }, { data: creditChecks }, { data: borrower }, { data: borrowerApps }] = await Promise.all([
    supabase.from("status_events").select("*").eq("application_id", id).order("created_at", { ascending: true }),
    supabase.from("documents").select("*").eq("application_id", id).order("created_at", { ascending: false }),
    supabase.from("conditions").select("*").eq("application_id", id).order("created_at", { ascending: true }),
    supabase.from("draw_schedules").select("*").eq("application_id", id).order("sort_order", { ascending: true }),
    supabase.from("credit_checks").select("*").eq("application_id", id).order("created_at", { ascending: false }),
    supabase.from("users").select("*").eq("id", application.borrower_id).maybeSingle(),
    supabase.from("loan_applications").select("id").eq("borrower_id", application.borrower_id),
  ]);

  const mappedChecks = (creditChecks ?? []).map((r) => mapCreditCheck(r as Record<string, unknown>));
  const otherAppIds = (borrowerApps ?? [])
    .map((a) => String((a as { id: string }).id))
    .filter((aid) => aid !== id);
  let reusableCheck = null;
  if (otherAppIds.length > 0) {
    const { data: otherChecks } = await supabase
      .from("credit_checks")
      .select("*")
      .in("application_id", otherAppIds)
      .eq("status", "completed")
      .order("completed_at", { ascending: false })
      .limit(20);
    for (const row of otherChecks ?? []) {
      const mapped = mapCreditCheck(row as Record<string, unknown>);
      if (isCreditCheckValid(mapped)) {
        reusableCheck = mapped;
        break;
      }
    }
  }

  return NextResponse.json({
    application,
    events: (events ?? []).map(r => mapStatusEvent(r as Record<string, unknown>)),
    documents: (documents ?? []).map(r => mapDocument(r as Record<string, unknown>)),
    conditions: (conditions ?? []).map(r => mapCondition(r as Record<string, unknown>)),
    draws: (draws ?? []).map(r => mapDrawSchedule(r as Record<string, unknown>)),
    creditChecks: mappedChecks,
    reusableCreditCheck: reusableCheck,
    borrower: borrower ? mapUser(borrower as Record<string, unknown>) : null,
  });
}
