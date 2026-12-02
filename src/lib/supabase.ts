import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient | null = null;

export function getSupabase(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  if (!client) client = createClient(url, key);
  return client;
}

export async function rpc<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const supabase = getSupabase();
  if (!supabase) {
    throw new Error("Supabase is not configured. Set the environment variables and restart.");
  }
  const { data, error } = await supabase.rpc(fn, args);
  if (error) {
    const message = error.message || "Request failed";
    throw new Error(message.replace(/^.*ERROR:\s*/, ""));
  }
  return data as T;
}
