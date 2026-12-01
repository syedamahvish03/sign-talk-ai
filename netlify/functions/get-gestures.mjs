import { getStore } from "@netlify/blobs";
import { verifySupabaseUser } from "./_shared/supabase-auth.mjs";

export default async function handler(req) {
  if (req.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const store = getStore("gesture-library");
    const shared = await store.get("gestures", { type: "json" });
    let gestures = Array.isArray(shared) ? shared : [];
    const authorization = req.headers.get("authorization");

    if (authorization) {
      const user = await verifySupabaseUser(req);
      if (!user) {
        return Response.json({ error: "Session is invalid. Please sign in again." }, { status: 401 });
      }
      const personal = await store.get(`users/${user.id}/gestures`, { type: "json" });
      if (Array.isArray(personal)) gestures = [...gestures, ...personal];
    }

    return new Response(JSON.stringify(gestures), {
      status: 200,
      headers: { "Content-Type": "application/json", "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error(error?.message === "Supabase function environment is not configured."
      ? "Gesture authentication environment is not configured."
      : "Legacy gesture library read failed.");
    return Response.json({ error: "Failed to load gesture library" }, { status: 500 });
  }
}
