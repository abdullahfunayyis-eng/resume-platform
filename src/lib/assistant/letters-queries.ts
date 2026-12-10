import "server-only";
import { createClient } from "@/lib/supabase/server";

export type LetterListItem = { id: string; title: string; locale: "ar" | "en"; updated_at: string };
export type Letter = LetterListItem & { content: string; resume_id: string | null };

export async function listLetters(): Promise<LetterListItem[]> {
  const supabase = await createClient();
  const { data } = await supabase.from("cover_letters").select("id, title, locale, updated_at").order("updated_at", { ascending: false }).limit(100);
  return data ?? [];
}

export async function getLetter(id: string): Promise<Letter | null> {
  if (!/^[0-9a-f-]{36}$/i.test(id)) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("cover_letters").select("id, title, locale, updated_at, content, resume_id").eq("id", id).maybeSingle();
  return data ?? null;
}
