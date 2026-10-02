import { getStore } from "@netlify/blobs";

export default async () => {
  try {
    const store = getStore("gesture-library");

    const gestures = await store.get("gestures", {
      type: "json",
    });

    return new Response(JSON.stringify(gestures || []), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
      },
    });
  } catch (error) {
    console.error("GET GESTURES ERROR:", error);

    return new Response(
      JSON.stringify({
        error: "Failed to load gesture library",
        details: error.message,
      }),
      {
        status: 500,
        headers: {
          "Content-Type": "application/json",
        },
      },
    );
  }
};