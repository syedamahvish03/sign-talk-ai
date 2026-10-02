const SUPABASE_URL = "https://plticvoaxxogpnsxnwzy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_r-J2N6I7GGoWJvoibpYHpw_ysTiqynv";

if (!window.supabase) {
  throw new Error(
    "Supabase library failed to load. Check the Supabase CDN script in index.html."
  );
}

window.supabaseClient = window.supabase.createClient(
  SUPABASE_URL,
  SUPABASE_PUBLISHABLE_KEY
);