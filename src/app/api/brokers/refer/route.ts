import { NextResponse } from "next/server";
import { notifyBrokerReferral } from "@/lib/notify";
import { createAdminClient } from "@/lib/supabase/admin";
import { hasServiceRole, isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

export async function POST(request: Request) {
  if (!isSupabaseConfigured() || !hasServiceRole()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const body = (await request.json()) as {
    firmName?: string;
    contactName?: string;
    email?: string;
    phone?: string;
    markets?: string;
    borrowerName?: string;
    propertyAddress?: string;
    estimatedLoanAmount?: string;
    notes?: string;
  };
  const firmName = body.firmName?.trim();
  const contactName = body.contactName?.trim();
  const email = body.email?.trim().toLowerCase();
  if (!firmName || !contactName || !email) {
    return NextResponse.json({ error: "Firm, contact, and email are required." }, { status: 400 });
  }

  const amountRaw = body.estimatedLoanAmount?.replace(/[$,\s]/g, "") ?? "";
  const amount = amountRaw ? Number(amountRaw) : null;

  const admin = createAdminClient();
  const { data: referral, error } = await admin
    .from("broker_referrals")
    .insert({
      firm_name: firmName,
      contact_name: contactName,
      email,
      phone: body.phone?.trim() || null,
      markets: body.markets?.trim() || null,
      borrower_name: body.borrowerName?.trim() || null,
      property_address: body.propertyAddress?.trim() || null,
      estimated_loan_amount: Number.isFinite(amount as number) ? amount : null,
      notes: body.notes?.trim() || null,
      status: "pending_review",
    })
    .select("*")
    .single();
  if (error || !referral) {
    return NextResponse.json({ error: error?.message || "Failed to save referral" }, { status: 500 });
  }

  try {
    await notifyBrokerReferral({
      firmName,
      contactName,
      email,
      referralId: String((referral as { id: string }).id),
    });
  } catch {
    /* best-effort */
  }

  await admin.from("audit_events").insert({
    actor_id: null,
    actor_role: null,
    loan_id: null,
    action: "broker_referral.submit",
    before_state: null,
    after_state: {
      referral_id: (referral as { id: string }).id,
      firm_name: firmName,
      email,
    },
  });

  return NextResponse.json({ referral }, { status: 201 });
}
