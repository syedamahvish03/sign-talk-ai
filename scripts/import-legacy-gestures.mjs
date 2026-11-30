#!/usr/bin/env node
import assert from "node:assert/strict";

const legacyUrl = process.env.LEGACY_GESTURES_URL;
const pocketbaseUrl = (process.env.POCKETBASE_URL || "").replace(/\/$/, "");
const adminToken = process.env.PB_ADMIN_TOKEN;
const languageCode = (process.env.PB_IMPORT_LANGUAGE || "ISL").toUpperCase();
const publishImported = process.env.PB_IMPORT_PUBLISH === "true";

assert.ok(legacyUrl, "LEGACY_GESTURES_URL is required.");
assert.ok(/^https:\/\//i.test(pocketbaseUrl), "POCKETBASE_URL must be an HTTPS URL.");
assert.ok(adminToken, "PB_ADMIN_TOKEN is required at runtime; never store it in the repository.");

async function request(url, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: adminToken,
      ...(options.body ? { "Content-Type": "application/json" } : {}),
    },
  });
  const body = await response.text();
  let data = null;
  try { data = body ? JSON.parse(body) : null; } catch { data = body; }
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} from ${url}: ${JSON.stringify(data)}`);
  }
  return data;
}

function readLandmarks(gesture) {
  let landmarks = gesture.points_json;
  if (typeof landmarks === "string") {
    try { landmarks = JSON.parse(landmarks); }
    catch { return null; }
  }
  if (!Array.isArray(landmarks) || landmarks.length !== 21) return null;
  if (landmarks.some((point) => !point ||
      !Number.isFinite(point.x) || !Number.isFinite(point.y))) return null;
  return landmarks;
}

const response = await fetch(legacyUrl);
if (!response.ok) throw new Error(`Legacy gesture endpoint returned HTTP ${response.status}.`);
const legacy = await response.json();
assert.ok(Array.isArray(legacy), "Legacy gesture endpoint did not return an array.");

const existingNames = new Set();
let page = 1;
while (true) {
  const result = await request(
    `${pocketbaseUrl}/api/collections/sign_library/records?page=${page}&perPage=500`,
  );
  for (const record of result.items || []) {
    existingNames.add(`${record.language_code}::${record.name}`);
  }
  if (page >= (result.totalPages || 1)) break;
  page++;
}

let imported = 0;
let skipped = 0;
let invalid = 0;
for (const gesture of legacy) {
  const name = String(gesture.gesture_name || "").trim().slice(0, 120);
  const landmarks = readLandmarks(gesture);
  if (!name || !landmarks) {
    invalid++;
    continue;
  }

  const key = `${languageCode}::${name}`;
  if (existingNames.has(key)) {
    skipped++;
    continue;
  }

  await request(`${pocketbaseUrl}/api/collections/sign_library/records`, {
    method: "POST",
    body: JSON.stringify({
      name,
      language_code: languageCode,
      description: "Imported from the legacy shared gesture library. Review before publishing.",
      landmarks,
      category: "Legacy import - review required",
      is_published: publishImported,
      source: "legacy-netlify-blobs",
    }),
  });
  existingNames.add(key);
  imported++;
}

console.log(JSON.stringify({
  totalLegacyRecords: legacy.length,
  imported,
  skippedExisting: skipped,
  skippedInvalid: invalid,
  published: publishImported,
  ownership: "No personal owner assigned; imported as shared sign-library review records.",
}, null, 2));
