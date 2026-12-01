import { getStore } from "@netlify/blobs";
import { verifySupabaseUser } from "./_shared/supabase-auth.mjs";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_GESTURE_NAME_LENGTH = 100;
const MAX_GESTURES_PER_USER = 200;

export default async function handler(req) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
    }

    const user = await verifySupabaseUser(req);
    if (!user) {
      return Response.json({ error: "Sign in to save personal gestures" }, { status: 401 });
    }

    const contentLength = Number(req.headers.get("content-length") || 0);
    if (contentLength > MAX_BODY_BYTES) {
      return Response.json({ error: "Request is too large" }, { status: 413 });
    }

    const rawBody = await req.text();
    if (new TextEncoder().encode(rawBody).byteLength > MAX_BODY_BYTES) {
      return Response.json({ error: "Request is too large" }, { status: 413 });
    }

    let body;
    try {
      body = JSON.parse(rawBody);
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }

    const name = typeof body?.name === "string" ? body.name.trim() : "";
    const points = body?.points;

    if (!name || name.length > MAX_GESTURE_NAME_LENGTH) {
      return Response.json({ error: "Gesture name must be 1–100 characters" }, { status: 400 });
    }

    if (!Array.isArray(points) || points.length !== 21 || points.some((point) =>
      !point || typeof point.x !== "number" || typeof point.y !== "number" ||
      !Number.isFinite(point.x) || !Number.isFinite(point.y)
    )) {
      return Response.json({ error: "Gesture must contain exactly 21 valid points" }, { status: 400 });
    }

    const store = getStore("gesture-library");
    const key = `users/${user.id}/gestures`;
    let gestures = await store.get(key, { type: "json" });
    if (!Array.isArray(gestures)) gestures = [];

    const existingIndex = gestures.findIndex((gesture) => gesture?.gesture_name === name);
    if (existingIndex < 0 && gestures.length >= MAX_GESTURES_PER_USER) {
      return Response.json({ error: "Your personal gesture library has reached its limit" }, { status: 409 });
    }

    const newGesture = {
      gesture_name: name,
      points_json: JSON.stringify(points),
    };
    if (existingIndex >= 0) gestures[existingIndex] = newGesture;
    else gestures.push(newGesture);

    await store.setJSON(key, gestures);
    return Response.json({ success: true, gesture: newGesture, total: gestures.length });
  } catch (error) {
    console.error(error?.message === "Supabase function environment is not configured."
      ? "Gesture authentication environment is not configured."
      : "Personal gesture save failed.");
    return Response.json(
      { error: "Personal gesture saving is temporarily unavailable" },
      { status: 500 }
    );
  }
}
