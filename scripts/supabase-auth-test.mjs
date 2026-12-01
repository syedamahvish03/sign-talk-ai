import assert from "node:assert/strict";
import { test as nodeTest } from "node:test";

const originalFetch = globalThis.fetch;
const originalUrl = process.env.SUPABASE_URL;
const originalKey = process.env.SUPABASE_PUBLISHABLE_KEY;

nodeTest("missing bearer token is rejected without a network request", async () => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  let called = false;
  globalThis.fetch = async () => { called = true; throw new Error("unexpected request"); };
  const { verifySupabaseUser } = await import("../netlify/functions/_shared/supabase-auth.mjs?missing-token");
  assert.equal(await verifySupabaseUser(new Request("https://app.example.test")), null);
  assert.equal(called, false);
});

nodeTest("valid bearer token resolves only the server-verified user identity", async () => {
  process.env.SUPABASE_URL = "https://example.supabase.co/";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  let requestedUrl = "";
  let requestedHeaders;
  globalThis.fetch = async (url, options) => {
    requestedUrl = url;
    requestedHeaders = options.headers;
    return new Response(JSON.stringify({ id: "verified-user-123", email: "person@example.test" }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  };
  const { verifySupabaseUser } = await import("../netlify/functions/_shared/supabase-auth.mjs?valid-token");
  const user = await verifySupabaseUser(new Request("https://app.example.test", {
    headers: { Authorization: "Bearer signed-access-token" },
  }));
  assert.equal(requestedUrl, "https://example.supabase.co/auth/v1/user");
  assert.equal(requestedHeaders.apikey, "sb_publishable_test");
  assert.equal(requestedHeaders.Authorization, "Bearer signed-access-token");
  assert.equal(user.id, "verified-user-123");
});

nodeTest("invalid bearer token is rejected", async () => {
  process.env.SUPABASE_URL = "https://example.supabase.co";
  process.env.SUPABASE_PUBLISHABLE_KEY = "sb_publishable_test";
  globalThis.fetch = async () => new Response("{}", { status: 401 });
  const { verifySupabaseUser } = await import("../netlify/functions/_shared/supabase-auth.mjs?invalid-token");
  const user = await verifySupabaseUser(new Request("https://app.example.test", {
    headers: { Authorization: "Bearer invalid-token" },
  }));
  assert.equal(user, null);
});

nodeTest("configured server credentials are required when a bearer token is supplied", async () => {
  delete process.env.SUPABASE_URL;
  delete process.env.SUPABASE_PUBLISHABLE_KEY;
  const { verifySupabaseUser } = await import("../netlify/functions/_shared/supabase-auth.mjs?missing-env");
  await assert.rejects(
    verifySupabaseUser(new Request("https://app.example.test", {
      headers: { Authorization: "Bearer token" },
    })),
    /environment is not configured/
  );
});

process.on("exit", () => {
  globalThis.fetch = originalFetch;
  if (originalUrl === undefined) delete process.env.SUPABASE_URL;
  else process.env.SUPABASE_URL = originalUrl;
  if (originalKey === undefined) delete process.env.SUPABASE_PUBLISHABLE_KEY;
  else process.env.SUPABASE_PUBLISHABLE_KEY = originalKey;
});
