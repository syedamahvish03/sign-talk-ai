/// <reference path="../pb_data/types.d.ts" />
migrate((app) => {
  const users = new Collection({
    type: "auth",
    name: "app_users",
    fields: [
      { name: "display_name", type: "text", required: true, max: 120 },
      { name: "sign_language", type: "text", max: 12 },
    ],
    createRule: "", // Allow public account registration; authRule still requires verified email to sign in.
    listRule: "id = @request.auth.id",
    viewRule: "id = @request.auth.id",
    updateRule: "id = @request.auth.id",
    deleteRule: "id = @request.auth.id",
    manageRule: null,
    authRule: "verified = true",
    passwordAuth: { enabled: true, identityFields: ["email"] },
    otp: { enabled: true, duration: 300, length: 6 },
  });
  app.save(users);

  const preferences = new Collection({
    type: "base",
    name: "user_preferences",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, minSelect: 1, cascadeDelete: true },
      { name: "preferred_language", type: "text", max: 12 },
      { name: "speech_enabled", type: "bool" },
      { name: "speech_rate", type: "number" },
      { name: "theme", type: "select", values: ["system", "light", "dark"], maxSelect: 1 },
      { name: "settings", type: "json" },
    ],
    listRule: "@request.auth.id != '' && user = @request.auth.id",
    viewRule: "@request.auth.id != '' && user = @request.auth.id",
    createRule: "@request.auth.id != '' && user = @request.auth.id",
    updateRule: "@request.auth.id != '' && user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
    deleteRule: "@request.auth.id != '' && user = @request.auth.id",
    indexes: ["CREATE UNIQUE INDEX idx_user_preferences_user ON user_preferences (user)"],
  });
  app.save(preferences);

  const conversations = new Collection({
    type: "base",
    name: "conversations",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, minSelect: 1, cascadeDelete: true },
      { name: "title", type: "text", max: 180 },
      { name: "sign_language", type: "text", max: 12 },
      { name: "direction", type: "select", values: ["sign_to_text", "speech_to_text", "mixed"], maxSelect: 1 },
      { name: "started_at", type: "date" },
      { name: "ended_at", type: "date" },
      { name: "metadata", type: "json" },
    ],
    listRule: "@request.auth.id != '' && user = @request.auth.id",
    viewRule: "@request.auth.id != '' && user = @request.auth.id",
    createRule: "@request.auth.id != '' && user = @request.auth.id",
    updateRule: "@request.auth.id != '' && user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
    deleteRule: "@request.auth.id != '' && user = @request.auth.id",
    indexes: ["CREATE INDEX idx_conversations_user_started ON conversations (user, started_at DESC)"],
  });
  app.save(conversations);

  const messages = new Collection({
    type: "base",
    name: "conversation_messages",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, minSelect: 1, cascadeDelete: true },
      { name: "conversation", type: "relation", collectionId: conversations.id, maxSelect: 1, minSelect: 1, cascadeDelete: true },
      { name: "sender", type: "select", values: ["signer", "speaker", "system"], maxSelect: 1 },
      { name: "content", type: "text", required: true, max: 10000 },
      { name: "language", type: "text", max: 12 },
      { name: "sequence", type: "number" },
      { name: "metadata", type: "json" },
    ],
    listRule: "@request.auth.id != '' && user = @request.auth.id && conversation.user = @request.auth.id",
    viewRule: "@request.auth.id != '' && user = @request.auth.id && conversation.user = @request.auth.id",
    createRule: "@request.auth.id != '' && user = @request.auth.id && conversation.user = @request.auth.id",
    updateRule: "@request.auth.id != '' && user = @request.auth.id && conversation.user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id) && (@request.body.conversation:isset = false || @request.body.conversation = conversation)",
    deleteRule: "@request.auth.id != '' && user = @request.auth.id && conversation.user = @request.auth.id",
    indexes: ["CREATE INDEX idx_messages_conversation_sequence ON conversation_messages (conversation, sequence)"],
  });
  app.save(messages);

  const personalSigns = new Collection({
    type: "base",
    name: "personal_signs",
    fields: [
      { name: "user", type: "relation", collectionId: users.id, maxSelect: 1, minSelect: 1, cascadeDelete: true },
      { name: "name", type: "text", required: true, max: 120 },
      { name: "language_code", type: "text", required: true, max: 12 },
      { name: "description", type: "text", max: 1000 },
      { name: "landmarks", type: "json", required: true },
      { name: "landmark_frames", type: "json" },
      { name: "duration_ms", type: "number" },
      { name: "frame_rate", type: "number" },
      { name: "training_version", type: "number" },
      { name: "is_active", type: "bool" },
    ],
    listRule: "@request.auth.id != '' && user = @request.auth.id",
    viewRule: "@request.auth.id != '' && user = @request.auth.id",
    createRule: "@request.auth.id != '' && user = @request.auth.id",
    updateRule: "@request.auth.id != '' && user = @request.auth.id && (@request.body.user:isset = false || @request.body.user = @request.auth.id)",
    deleteRule: "@request.auth.id != '' && user = @request.auth.id",
    indexes: ["CREATE INDEX idx_personal_signs_user_language ON personal_signs (user, language_code)"],
  });
  app.save(personalSigns);

  const signLibrary = new Collection({
    type: "base",
    name: "sign_library",
    fields: [
      { name: "name", type: "text", required: true, max: 120 },
      { name: "language_code", type: "text", required: true, max: 12 },
      { name: "description", type: "text", max: 1000 },
      { name: "landmarks", type: "json", required: true },
      { name: "landmark_frames", type: "json" },
      { name: "duration_ms", type: "number" },
      { name: "frame_rate", type: "number" },
      { name: "category", type: "text", max: 80 },
      { name: "is_published", type: "bool" },
      { name: "source", type: "text", max: 200 },
    ],
    listRule: "is_published = true",
    viewRule: "is_published = true",
    createRule: null,
    updateRule: null,
    deleteRule: null,
    indexes: ["CREATE INDEX idx_sign_library_language_published ON sign_library (language_code, is_published)"],
  });
  app.save(signLibrary);
}, (app) => {
  for (const name of ["sign_library", "personal_signs", "conversation_messages", "conversations", "user_preferences", "app_users"]) {
    try {
      app.delete(app.findCollectionByNameOrId(name));
    } catch (_) {
      // Collection may not exist if an earlier migration was interrupted.
    }
  }
});
