import { getStore } from "@netlify/blobs";

export default async function handler(req) {
  try {
    if (req.method !== "POST") {
      return Response.json(
        { error: "Method not allowed" },
        { status: 405 }
      );
    }

    const body = await req.json();

    const name = String(body.name || "").trim();
    const points = body.points;

    if (!name) {
      return Response.json(
        { error: "Gesture name is required" },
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

    let gestures = await store.get("gestures", {
      type: "json",
    });

    if (!Array.isArray(gestures)) {
      gestures = [];
    }

    const newGesture = {
      gesture_name: name,
      points_json: JSON.stringify(points),
    };

    // Remove the same exact gesture version before replacing it.
    gestures = gestures.filter(
      (gesture) => gesture.gesture_name !== name
    );

    gestures.push(newGesture);

    await store.setJSON("gestures", gestures);

    return Response.json({
      success: true,
      gesture: newGesture,
      total: gestures.length,
    });
  } catch (error) {
    console.error("update-gesture error:", error);

    return Response.json(
      {
        error: "Failed to save gesture",
        details: error.message,
      },
      { status: 500 }
    );
  }
}