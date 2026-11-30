#!/usr/bin/env node
"use strict";

const { randomUUID } = require("node:crypto");

const baseUrl = (process.env.PB_TEST_URL || "http://127.0.0.1:8090").replace(/\/$/, "");
const adminToken = process.env.PB_ADMIN_TOKEN;
if (!adminToken) throw new Error("PB_ADMIN_TOKEN is required for access-control tests.");

const password = `Ci-test-${randomUUID()}-A9!`;
const suffix = randomUUID().replace(/-/g, "").slice(0, 12);
const landmarks = Array.from({ length: 21 }, (_, i) => ({ x: i / 21, y: (21 - i) / 21 }));

async function api(path, { token, method = "GET", body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(token ? { Authorization: token } : {}),
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const text = await response.text();
  let data = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  return { status: response.status, ok: response.ok, data };
}

function expect(condition, message) {
  if (!condition) throw new Error(message);
}

async function createUser(label) {
  const email = `${label}-${suffix}@example.invalid`;
  const created = await api("/api/collections/app_users/records", {
    token: adminToken,
    method: "POST",
    body: {
      email,
      password,
      passwordConfirm: password,
      verified: true,
      display_name: label,
      sign_language: "ISL",
    },
  });
  expect(created.ok, `Could not create test user ${label}: ${JSON.stringify(created.data)}`);
  const auth = await api("/api/collections/app_users/auth-with-password", {
    method: "POST",
    body: { identity: email, password },
  });
  expect(auth.ok && auth.data?.token, `Could not authenticate test user ${label}`);
  return { id: created.data.id, token: auth.data.token };
}

async function createAs(collection, user, body) {
  const result = await api(`/api/collections/${collection}/records`, {
    token: user.token,
    method: "POST",
    body,
  });
  expect(result.ok, `Expected owner create in ${collection}: ${JSON.stringify(result.data)}`);
  return result.data;
}

async function expectDenied(result, label) {
  expect(!result.ok, `Security failure: non-owner was allowed to ${label} (HTTP ${result.status})`);
}

const owner = await createUser("owner");
const other = await createUser("other");

const conversation = await createAs("conversations", owner, {
  user: owner.id,
  title: "Owner-only conversation",
  sign_language: "ISL",
  direction: "mixed",
  started_at: new Date().toISOString(),
});

await expectDenied(
  await api(`/api/collections/conversations/records/${conversation.id}`, { token: other.token }),
  "read another user's conversation",
);
await expectDenied(
  await api(`/api/collections/conversations/records/${conversation.id}`, {
    token: other.token, method: "PATCH", body: { title: "Hijacked" },
  }),
  "update another user's conversation",
);
await expectDenied(
  await api(`/api/collections/conversations/records/${conversation.id}`, {
    token: other.token, method: "DELETE",
  }),
  "delete another user's conversation",
);

const message = await createAs("conversation_messages", owner, {
  user: owner.id,
  conversation: conversation.id,
  sender: "signer",
  content: "Private message",
  language: "ISL",
  sequence: 1,
});
await expectDenied(
  await api(`/api/collections/conversation_messages/records/${message.id}`, { token: other.token }),
  "read another user's conversation message",
);
await expectDenied(
  await api("/api/collections/conversation_messages/records", {
    token: other.token,
    method: "POST",
    body: {
      user: other.id, conversation: conversation.id, sender: "speaker",
      content: "Cross-account injection", language: "ISL", sequence: 2,
    },
  }),
  "attach a message to another user's conversation",
);

const personalSign = await createAs("personal_signs", owner, {
  user: owner.id,
  name: "Private test sign",
  language_code: "ISL",
  description: "CI isolation test",
  landmarks,
  is_active: true,
});
await expectDenied(
  await api(`/api/collections/personal_signs/records/${personalSign.id}`, { token: other.token }),
  "read another user's personal sign",
);
await expectDenied(
  await api(`/api/collections/personal_signs/records/${personalSign.id}`, {
    token: other.token, method: "PATCH", body: { name: "Stolen sign" },
  }),
  "modify another user's personal sign",
);

const preference = await createAs("user_preferences", owner, {
  user: owner.id, preferred_language: "ISL", speech_enabled: true, speech_rate: 1, theme: "system",
});
await expectDenied(
  await api(`/api/collections/user_preferences/records/${preference.id}`, { token: other.token }),
  "read another user's preferences",
);

await expectDenied(
  await api(`/api/collections/app_users/records/${owner.id}`, {
    token: other.token, method: "PATCH", body: { display_name: "Changed by another account" },
  }),
  "modify another user's profile",
);

const published = await api("/api/collections/sign_library/records?page=1&perPage=100");
expect(published.ok, "Public sign-library listing should be readable.");
expect(
  (published.data.items || []).every((item) => item.is_published === true),
  "Public sign-library listing exposed an unpublished record.",
);

console.log("Two-account isolation passed: conversations, messages, personal signs, preferences, and profiles.");
console.log("Public sign-library visibility is restricted to published records.");
