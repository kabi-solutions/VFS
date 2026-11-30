import { NextResponse } from "next/server";
import { getServerAppSession } from "@/lib/data/session-server";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/supabase/env";

export const runtime = "nodejs";

export type PortalNotification = {
  id: string;
  user_id: string;
  application_id: string | null;
  kind: string;
  title: string;
  body: string;
  href: string | null;
  read_at: string | null;
  created_at: string;
};

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const db = await createClient();
  const { data, error } = await db
    .from("notifications")
    .select("*")
    .eq("user_id", session.user.id)
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const notifications = (data ?? []) as PortalNotification[];
  return NextResponse.json({
    notifications,
    unreadCount: notifications.filter((n) => !n.read_at).length,
  });
}

export async function PATCH(request: Request) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured" }, { status: 503 });
  }
  const session = await getServerAppSession();
  if (!session) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as {
    id?: string;
    markAllRead?: boolean;
  };
  const db = await createClient();
  const now = new Date().toISOString();

  if (body.markAllRead) {
    const { error } = await db
      .from("notifications")
      .update({ read_at: now })
      .eq("user_id", session.user.id)
      .is("read_at", null);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (!body.id) {
    return NextResponse.json({ error: "id or markAllRead required" }, { status: 400 });
  }

  const { data, error } = await db
    .from("notifications")
    .update({ read_at: now })
    .eq("id", body.id)
    .eq("user_id", session.user.id)
    .select("*")
    .maybeSingle();

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ notification: data });
}
