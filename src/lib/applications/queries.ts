import "server-only";
import { createClient } from "@/lib/supabase/server";
import { ACTIVE, type ApplicationStatus } from "./schema";

export type Application = {
  id: string; company: string; job_title: string; job_url: string | null; location: string | null;
  status: ApplicationStatus; applied_on: string | null; follow_up_on: string | null; next_step: string | null; notes: string | null;
  resume_id: string | null; cover_letter_id: string | null; analysis_id: string | null; job_description_id: string | null;
  status_changed_at: string; created_at: string; updated_at: string;
};
const COLS = "id, company, job_title, job_url, location, status, applied_on, follow_up_on, next_step, notes, resume_id, cover_letter_id, analysis_id, job_description_id, status_changed_at, created_at, updated_at";

export async function listApplications(): Promise<Application[]> {
  const { data } = await (await createClient()).from("job_applications").select(COLS).order("updated_at", { ascending: false }).limit(300);
  return (data ?? []) as Application[];
}

export async function getApplication(id: string): Promise<(Application & { history: { status: ApplicationStatus; created_at: string }[] }) | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const [{ data }, { data: history }] = await Promise.all([
    supabase.from("job_applications").select(COLS).eq("id", id).maybeSingle(),
    supabase.from("job_application_events").select("status, created_at").eq("application_id", id).order("created_at", { ascending: true }),
  ]);
  return data ? { ...(data as Application), history: (history ?? []) as { status: ApplicationStatus; created_at: string }[] } : null;
}

/** Active applications whose follow-up date is overdue or within `days`. */
export async function dueFollowUps(days = 3): Promise<Application[]> {
  const until = new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
  const { data } = await (await createClient())
    .from("job_applications")
    .select(COLS)
    .in("status", ACTIVE)
    .not("follow_up_on", "is", null)
    .lte("follow_up_on", until)
    .order("follow_up_on", { ascending: true })
    .limit(5);
  return (data ?? []) as Application[];
}
