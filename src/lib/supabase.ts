import { createClient } from "@supabase/supabase-js";

/**
 * Supabase browser client for Paulo's Electronics admin.
 * Uses only the public anon/publishable key; organization access is enforced
 * by Supabase Auth and Row Level Security. Never add a service-role key here.
 */
const rawUrl = import.meta.env.VITE_SUPABASE_URL?.trim() ?? "";
const rawAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY?.trim() ?? "";

export const supabaseConfig = {
  url: rawUrl.replace(/\/$/, ""),
  anonKey: rawAnonKey,
  isConfigured: Boolean(rawUrl && rawAnonKey),
};

export const supabase = supabaseConfig.isConfigured
  ? createClient(supabaseConfig.url, supabaseConfig.anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
    })
  : null;

export type ConnectionState = "not-configured" | "checking" | "connected" | "error";

export async function testSupabaseConnection(): Promise<void> {
  if (!supabaseConfig.isConfigured) {
    throw new Error("Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to your .env.local file first.");
  }

  const response = await fetch(`${supabaseConfig.url}/auth/v1/health`, {
    method: "GET",
    headers: { apikey: supabaseConfig.anonKey },
  });

  if (!response.ok) {
    const body = await response.text().catch(() => "");
    throw new Error(`Supabase health check failed (${response.status}). ${body.slice(0, 180)}`);
  }
}
