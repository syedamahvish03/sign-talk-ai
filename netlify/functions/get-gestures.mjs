import { getStore } from "@netlify/blobs";

export default async (req) => {
  if (req.method !== "GET") {
    return Response.json({ error: "Method not allowed" }, { status: 405 });
  }

  try {
    const store = getStore("gesture-library");
    const gestures = await store.get("gestures", { type: "json" });

    return new Response(JSON.stringify(Array.isArray(gestures) ? gestures : []), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch {
    console.error("Legacy gesture library read failed.");
    return Response.json(
      { error: "Failed to load gesture library" },
      { status: 500 }
    );
  }
};
