import { getStore } from "@netlify/blobs";

const MAX_BODY_BYTES = 16 * 1024;
const MAX_GESTURE_NAME_LENGTH = 100;
const MAX_GESTURES = 1000;

export default async function handler(req) {
  try {
    if (req.method !== "POST") {
      return Response.json({ error: "Method not allowed" }, { status: 405 });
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
      return Response.json(
        { error: "Gesture name must be 1–100 characters" },
        { status: 400 }
      );
    }

    if (!Array.isArray(points) || points.length !== 21) {
      return Response.json(
        { error: "Gesture must contain exactly 21 points" },
        { status: 400 }
      );
    }

    for (const point of points) {
      if (
        !point ||
        typeof point.x !== "number" ||
        typeof point.y !== "number" ||
        !Number.isFinite(point.x) ||
        !Number.isFinite(point.y)
      ) {
        return Response.json(
          { error: "Invalid landmark data" },
          { status: 400 }
        );
      }
    }

    const store = getStore("gesture-library");
    let gestures = await store.get("gestures", { type: "json" });
    if (!Array.isArray(gestures)) gestures = [];

    const existingIndex = gestures.findIndex(
      (gesture) => gesture?.gesture_name === name
    );
    if (existingIndex < 0 && gestures.length >= MAX_GESTURES) {
      return Response.json(
        { error: "The shared gesture library has reached its limit" },
        { status: 409 }
      );
    }

    const newGesture = {
      gesture_name: name,
      points_json: JSON.stringify(points),
    };

    if (existingIndex >= 0) gestures[existingIndex] = newGesture;
    else gestures.push(newGesture);

    await store.setJSON("gestures", gestures);

    return Response.json({
      success: true,
      gesture: newGesture,
      total: gestures.length,
    });
  } catch {
    console.error("Legacy gesture save failed.");
    return Response.json(
      { error: "Failed to save gesture" },
      { status: 500 }
    );
  }
}
