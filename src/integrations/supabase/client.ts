import { createClient } from '@supabase/supabase-js';
import type { Database } from './types';

const ENV_URL = import.meta.env.VITE_SUPABASE_URL as string | undefined;
const ENV_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string | undefined;

// True when the Supabase env vars are set. Without them the app still runs
// locally, but sign-in and cloud sync are unavailable.
export const isSupabaseConfigured = Boolean(ENV_URL && ENV_KEY);

if (!isSupabaseConfigured) {
  console.warn(
    '[supabase] VITE_SUPABASE_URL / VITE_SUPABASE_PUBLISHABLE_KEY missing in .env — ' +
      'running without sign-in and cloud sync. Restart the dev server after setting them.',
  );
}

// createClient throws on an empty URL/key, which would blank the whole app,
// so fall back to harmless placeholders when the env is not configured.
const SUPABASE_URL = ENV_URL || 'https://placeholder.supabase.co';
const SUPABASE_PUBLISHABLE_KEY = ENV_KEY || 'placeholder-key';

// Import the supabase client like this:
// import { supabase } from "@/integrations/supabase/client";

export const supabase = createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    storage: typeof window !== 'undefined' ? window.localStorage : undefined,
    persistSession: true,
    autoRefreshToken: true,
    // Pick up the session from email confirmation / reset links.
    detectSessionInUrl: true,
  },
});
