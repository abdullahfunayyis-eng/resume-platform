import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth/session";
import { createClient } from "@/lib/supabase/server";
import { allow } from "@/lib/rate-limit";
import { riyadhDate } from "@/lib/applications/schema";

export const runtime = "nodejs";

/** GET /api/account/export — everything the signed-in user has stored, as one JSON file (RLS: own rows only). */
export async function GET() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!allow("data-export", user.id, 5, 3_600_000)) return NextResponse.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "600" } });
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("export_my_data");
  if (error || !data) return NextResponse.json({ error: "export_failed" }, { status: 500 });
  await supabase.from("activity_logs").insert({ user_id: user.id, action: "account.data_exported", entity_type: "user" });
  const day = riyadhDate();
  return new NextResponse(JSON.stringify({ account: { id: user.id, email: user.email }, ...(data as object) }, null, 2), {
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Content-Disposition": `attachment; filename="my-resume-platform-data-${day}.json"`,
      "Cache-Control": "private, no-store",
    },
  });
}
