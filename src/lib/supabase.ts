import { createClient } from "@supabase/supabase-js";

// Both values come from .env.local (see supabase/README.md). The anon key is
// meant to be public: row-level security in the database decides what each
// signed-in user can reach.
const url = import.meta.env.VITE_SUPABASE_URL;
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

export const cloudConfigured = !!(url && anonKey);

/** Read before the client starts, because it clears the link's details from the address bar as it signs in. */
export const openedFromPasswordReset = typeof location !== "undefined" && location.hash.includes("type=recovery");

export const supabase = cloudConfigured ? createClient(url!, anonKey!) : null;

const DEMO_FLAG = "acres-iq-demo";

/** Demo mode keeps everything in this browser, exactly like the app before it had a backend. */
export function demoMode(): boolean {
  if (!cloudConfigured) return true;
  try {
    return localStorage.getItem(DEMO_FLAG) === "1";
  } catch {
    return false;
  }
}

export function setDemoMode(on: boolean) {
  try {
    if (on) localStorage.setItem(DEMO_FLAG, "1");
    else localStorage.removeItem(DEMO_FLAG);
  } catch {
    /* storage unavailable */
  }
}
