#!/usr/bin/env node
"use strict";

let raw = "";
process.stdin.setEncoding("utf8");
process.stdin.on("data", (chunk) => { raw += chunk; });
process.stdin.on("end", () => {
  const payload = JSON.parse(raw);
  const collections = new Map((payload.items || []).map((item) => [item.name, item]));

  function requireCollection(name, fields) {
    const collection = collections.get(name);
    if (!collection) throw new Error(`Missing collection: ${name}`);
    const available = new Set((collection.fields || []).map((field) => field.name));
    for (const field of fields) {
      if (!available.has(field)) throw new Error(`${name} is missing field: ${field}`);
    }
    return collection;
  }

  function requireOwnerRules(collection, name) {
    for (const key of ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"]) {
      const rule = collection[key];
      if (typeof rule !== "string" || !rule.includes("@request.auth.id") || !rule.includes("user")) {
        throw new Error(`${name} has an unsafe or missing ${key}`);
      }
    }
  }

  const users = requireCollection("app_users", ["display_name", "sign_language"]);
  if (users.type !== "auth" || users.createRule !== "" || users.authRule !== "verified = true") {
    throw new Error("app_users auth/registration/verification configuration is incorrect");
  }
  for (const key of ["listRule", "viewRule", "updateRule", "deleteRule"]) {
    if (users[key] !== "id = @request.auth.id") {
      throw new Error(`app_users has an unsafe ${key}`);
    }
  }

  const preferences = requireCollection("user_preferences", ["user", "preferred_language", "speech_enabled", "speech_rate", "theme", "settings"]);
  const conversations = requireCollection("conversations", ["user", "title", "sign_language", "direction", "started_at", "ended_at", "metadata"]);
  const messages = requireCollection("conversation_messages", ["user", "conversation", "sender", "content", "language", "sequence", "metadata"]);
  const personalSigns = requireCollection("personal_signs", ["user", "name", "language_code", "description", "landmarks", "landmark_frames", "duration_ms", "frame_rate", "training_version", "is_active"]);
  requireOwnerRules(preferences, "user_preferences");
  requireOwnerRules(conversations, "conversations");
  requireOwnerRules(personalSigns, "personal_signs");

  for (const [name, collection] of [
    ["user_preferences", preferences],
    ["conversations", conversations],
    ["personal_signs", personalSigns],
  ]) {
    const rule = collection.updateRule || "";
    if (!rule.includes("@request.body.user:isset") ||
        !rule.includes("@request.body.user = @request.auth.id")) {
      throw new Error(`${name} updateRule must prevent ownership reassignment.`);
    }
  }

  for (const key of ["listRule", "viewRule", "createRule", "updateRule", "deleteRule"]) {
    const rule = messages[key];
    if (typeof rule !== "string" || !rule.includes("@request.auth.id") || !rule.includes("conversation.user")) {
      throw new Error(`conversation_messages has an unsafe or missing ${key}`);
    }
  }

  const messageUpdateRule = messages.updateRule || "";
  if (!messageUpdateRule.includes("@request.body.user:isset") ||
      !messageUpdateRule.includes("@request.body.user = @request.auth.id") ||
      !messageUpdateRule.includes("@request.body.conversation:isset") ||
      !messageUpdateRule.includes("@request.body.conversation = conversation")) {
    throw new Error("conversation_messages updateRule must prevent owner or parent reassignment");
  }

  const library = requireCollection("sign_library", ["name", "language_code", "description", "landmarks", "landmark_frames", "duration_ms", "frame_rate", "category", "is_published", "source"]);
  if (library.listRule !== "is_published = true" || library.viewRule !== "is_published = true") {
    throw new Error("sign_library must expose only published entries");
  }
  for (const key of ["createRule", "updateRule", "deleteRule"]) {
    if (library[key] !== null) throw new Error(`sign_library ${key} must remain locked to superusers`);
  }

  console.log("PocketBase schema and access-rule assertions passed for all six collections.");
});
