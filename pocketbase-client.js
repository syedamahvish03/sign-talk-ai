/* PocketBase adapter for Sign Talk AI.
 * It is loaded with the frontend, but does not initialize a network client
 * until sign-talk-config.js selects PocketBase and supplies its HTTPS URL.
 */
(() => {
  "use strict";

  const COLLECTIONS = Object.freeze({
    users: "app_users",
    conversations: "conversations",
    messages: "conversation_messages",
    personalSigns: "personal_signs",
    signLibrary: "sign_library",
    preferences: "user_preferences",
  });

  let pbInstance = null;

  function getClient() {
    if (pbInstance) return pbInstance;

    const PocketBaseSDK = window.PocketBase;
    const baseUrl = window.SIGNTALK_CONFIG?.pocketbaseUrl;

    if (typeof PocketBaseSDK !== "function") {
      throw new Error("PocketBase SDK has not been loaded.");
    }
    if (!baseUrl) {
      throw new Error("PocketBase URL is not configured.");
    }

    let parsedUrl;
    try { parsedUrl = new URL(baseUrl); }
    catch (_) { throw new Error("PocketBase URL is invalid."); }
    const localHost = ["localhost", "127.0.0.1", "::1", "[::1]"].includes(parsedUrl.hostname);
    const secureUrl = parsedUrl.protocol === "https:" ||
      (parsedUrl.protocol === "http:" && localHost);
    if (!secureUrl) {
      throw new Error("PocketBase must use HTTPS, except for localhost development.");
    }

    pbInstance = new PocketBaseSDK(parsedUrl.origin);
    pbInstance.autoCancellation(false);
    return pbInstance;
  }

  function requireUser() {
    const pb = getClient();
    const user = pb.authStore.record;
    if (!pb.authStore.isValid || !user?.id) {
      throw new Error("Please sign in to continue.");
    }
    return user;
  }

  function safeRecordId(value, label = "record") {
    if (typeof value !== "string" || !/^[a-zA-Z0-9]{15}$/.test(value)) {
      throw new Error(`Invalid ${label} identifier.`);
    }
    return value;
  }

  function toAppUser(record) {
    if (!record) return null;
    return {
      id: record.id,
      email: record.email,
      user_metadata: { display_name: record.display_name || "" },
      sign_language: record.sign_language || "ISL",
      verified: Boolean(record.verified),
    };
  }

  async function signUp({ name, email, password, signLanguage = "ISL" }) {
    const pb = getClient();
    const cleanName = String(name || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanName || !cleanEmail || !password) {
      throw new Error("Name, email, and password are required.");
    }

    const record = await pb.collection(COLLECTIONS.users).create({
      email: cleanEmail,
      password,
      passwordConfirm: password,
      display_name: cleanName,
      sign_language: signLanguage,
    });

    try {
      await pb.collection(COLLECTIONS.users).requestVerification(cleanEmail);
      return { user: toAppUser(record), verificationSent: true };
    } catch (error) {
      console.warn("PocketBase verification email could not be sent.");
      return { user: toAppUser(record), verificationSent: false };
    }
  }

  async function signIn(email, password) {
    const pb = getClient();
    const result = await pb.collection(COLLECTIONS.users).authWithPassword(
      String(email || "").trim().toLowerCase(),
      password,
    );
    return { user: toAppUser(result.record), token: result.token };
  }

  function signOut() {
    getClient().authStore.clear();
  }

  function onAuthChange(callback) {
    if (typeof callback !== "function") {
      throw new TypeError("Auth change callback must be a function.");
    }
    const pb = getClient();
    return pb.authStore.onChange((_token, record) => {
      callback(pb.authStore.isValid ? toAppUser(record) : null);
    }, true);
  }

  async function requestEmailOTP(email) {
    const result = await getClient().collection(COLLECTIONS.users).requestOTP(
      String(email || "").trim().toLowerCase(),
    );
    return { otpId: result.otpId };
  }

  async function signInWithEmailOTP(otpId, otp) {
    const result = await getClient().collection(COLLECTIONS.users).authWithOTP(
      otpId,
      otp,
    );
    return { user: toAppUser(result.record), token: result.token };
  }

  async function createConversation({ title = "New conversation", signLanguage = "ISL", direction = "mixed" } = {}) {
    const user = requireUser();
    return getClient().collection(COLLECTIONS.conversations).create({
      user: user.id,
      title,
      sign_language: signLanguage,
      direction,
      started_at: new Date().toISOString(),
    });
  }

  async function listConversations() {
    requireUser();
    return getClient().collection(COLLECTIONS.conversations).getFullList({
      sort: "-started_at",
    });
  }

  async function saveMessage({ conversationId, content, sender, language = "ISL", sequence = 0 }) {
    const user = requireUser();
    const parentId = safeRecordId(conversationId, "conversation");
    const text = String(content || "").trim();
    if (!text) throw new Error("Message content cannot be empty.");
    if (text.length > 10000) throw new Error("Message is too long.");
    if (!["signer", "speaker", "system"].includes(sender)) {
      throw new Error("Invalid message sender.");
    }

    return getClient().collection(COLLECTIONS.messages).create({
      user: user.id,
      conversation: parentId,
      content: text,
      sender,
      language,
      sequence: Number.isFinite(sequence) ? sequence : 0,
    });
  }

  async function listMessages(conversationId) {
    requireUser();
    const parentId = safeRecordId(conversationId, "conversation");
    return getClient().collection(COLLECTIONS.messages).getFullList({
      filter: `conversation = "${parentId}"`,
      sort: "sequence,created",
    });
  }

  async function savePersonalSign({ name, languageCode = "ISL", description = "", landmarks, landmarkFrames, durationMs, frameRate, trainingVersion = 1 }) {
    const user = requireUser();
    const cleanName = String(name || "").trim();
    const cleanLanguage = String(languageCode || "").trim().toUpperCase();
    if (!cleanName || cleanName.length > 120) {
      throw new Error("Sign name must be 1–120 characters.");
    }
    if (!/^[A-Z0-9_-]{2,12}$/.test(cleanLanguage)) {
      throw new Error("Invalid sign-language code.");
    }
    if (!Array.isArray(landmarks) || landmarks.length !== 21) {
      throw new Error("A personal sign must contain exactly 21 hand landmarks.");
    }
    for (const point of landmarks) {
      if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < -1 || point.x > 1 || point.y < -1 || point.y > 1) {
        throw new Error("Every landmark must contain finite x and y coordinates.");
      }
    }

    let cleanFrames;
    if (landmarkFrames !== undefined) {
      if (!Array.isArray(landmarkFrames) || landmarkFrames.length < 2 || landmarkFrames.length > 60 ||
          landmarkFrames.some((frame) => !Array.isArray(frame) || frame.length !== 21 ||
            frame.some((point) => !point || !Number.isFinite(point.x) || !Number.isFinite(point.y) || point.x < -1 || point.x > 1 || point.y < -1 || point.y > 1)))) {
        throw new Error("A movement sign must contain 2–60 valid frames of 21 landmarks.");
      }
      cleanFrames = landmarkFrames;
    }
    const cleanDuration = durationMs === undefined ? undefined : Number(durationMs);
    const cleanRate = frameRate === undefined ? undefined : Number(frameRate);
    const cleanVersion = Number(trainingVersion);
    if (cleanDuration !== undefined && (!Number.isFinite(cleanDuration) || cleanDuration < 100 || cleanDuration > 30000)) {
      throw new Error("Sign duration must be between 100 and 30000 milliseconds.");
    }
    if (cleanRate !== undefined && (!Number.isFinite(cleanRate) || cleanRate < 1 || cleanRate > 60)) {
      throw new Error("Sign frame rate must be between 1 and 60.");
    }
    if (!Number.isInteger(cleanVersion) || cleanVersion < 1) {
      throw new Error("Training version must be a positive integer.");
    }

    return getClient().collection(COLLECTIONS.personalSigns).create({
      user: user.id,
      name: cleanName,
      language_code: cleanLanguage,
      description: String(description || "").trim(),
      landmarks,
      ...(cleanFrames ? { landmark_frames: cleanFrames } : {}),
      ...(cleanDuration !== undefined ? { duration_ms: cleanDuration } : {}),
      ...(cleanRate !== undefined ? { frame_rate: cleanRate } : {}),
      training_version: cleanVersion,
      is_active: true,
    });
  }

  async function listPersonalSigns() {
    requireUser();
    return getClient().collection(COLLECTIONS.personalSigns).getFullList({
      sort: "name",
    });
  }

  async function listPublishedSigns(languageCode = "ISL") {
    return getClient().collection(COLLECTIONS.signLibrary).getFullList({
      filter: `language_code = "${String(languageCode).replace(/[^a-zA-Z0-9_-]/g, "")}" && is_published = true`,
      sort: "name",
    });
  }


  async function resendVerification(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) throw new Error("Email address is required.");
    return getClient().collection(COLLECTIONS.users).requestVerification(cleanEmail);
  }

  async function requestPasswordReset(email) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    if (!cleanEmail) throw new Error("Email address is required.");
    return getClient().collection(COLLECTIONS.users).requestPasswordReset(cleanEmail);
  }

  async function confirmPasswordReset(token, password, passwordConfirm) {
    if (!token || !password || password !== passwordConfirm) {
      throw new Error("A valid reset token and matching passwords are required.");
    }
    if (String(password).length < 8) {
      throw new Error("Password must contain at least 8 characters.");
    }
    return getClient().collection(COLLECTIONS.users).confirmPasswordReset(
      String(token), String(password), String(passwordConfirm),
    );
  }

  async function confirmEmailVerification(token) {
    if (!token) throw new Error("Verification token is required.");
    return getClient().collection(COLLECTIONS.users).confirmVerification(String(token));
  }

  async function updateProfile({ displayName, signLanguage } = {}) {
    const user = requireUser();
    const changes = {};
    if (displayName !== undefined) {
      const value = String(displayName).trim();
      if (!value || value.length > 120) throw new Error("Display name must be 1–120 characters.");
      changes.display_name = value;
    }
    if (signLanguage !== undefined) {
      const value = String(signLanguage).trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,12}$/.test(value)) throw new Error("Invalid sign-language code.");
      changes.sign_language = value;
    }
    if (!Object.keys(changes).length) return toAppUser(user);
    const pb = getClient();
    const record = await pb.collection(COLLECTIONS.users).update(user.id, changes);
    pb.authStore.save(pb.authStore.token, record);
    return toAppUser(record);
  }

  async function getPreferences() {
    const user = requireUser();
    try {
      return await getClient().collection(COLLECTIONS.preferences).getFirstListItem(
        `user = "${user.id}"`,
      );
    } catch (error) {
      if (error?.status === 404 || error?.response?.code === 404) return null;
      throw error;
    }
  }

  async function savePreferences({
    preferredLanguage, speechEnabled, speechRate, theme, settings,
  } = {}) {
    const user = requireUser();
    const changes = {};
    if (preferredLanguage !== undefined) {
      const raw = String(preferredLanguage).trim();
      const match = raw.match(/^([a-z]{2,3})(?:-([a-z0-9]{2,8}))?$/i);
      if (!match) throw new Error("Invalid preferred language code.");
      const value = match[1].toLowerCase() + (match[2] ? `-${match[2].toUpperCase()}` : "");
      changes.preferred_language = value;
    }
    if (speechEnabled !== undefined) changes.speech_enabled = Boolean(speechEnabled);
    if (speechRate !== undefined) {
      const value = Number(speechRate);
      if (!Number.isFinite(value) || value < 0.5 || value > 2) {
        throw new Error("Speech rate must be between 0.5 and 2.");
      }
      changes.speech_rate = value;
    }
    if (theme !== undefined) {
      if (!["system", "light", "dark"].includes(theme)) throw new Error("Invalid theme.");
      changes.theme = theme;
    }
    if (settings !== undefined) {
      if (!settings || typeof settings !== "object" || Array.isArray(settings)) {
        throw new Error("Settings must be a plain object.");
      }
      changes.settings = settings;
    }
    const collection = getClient().collection(COLLECTIONS.preferences);
    const existing = await getPreferences();
    if (!existing) return collection.create({ user: user.id, ...changes });
    if (!Object.keys(changes).length) return existing;
    return collection.update(existing.id, changes);
  }

  async function updateConversation(conversationId, { title, endedAt, metadata } = {}) {
    requireUser();
    const id = safeRecordId(conversationId, "conversation");
    const changes = {};
    if (title !== undefined) {
      const value = String(title).trim();
      if (!value || value.length > 180) throw new Error("Conversation title must be 1–180 characters.");
      changes.title = value;
    }
    if (endedAt !== undefined) changes.ended_at = endedAt;
    if (metadata !== undefined) {
      if (!metadata || typeof metadata !== "object" || Array.isArray(metadata)) {
        throw new Error("Conversation metadata must be an object.");
      }
      changes.metadata = metadata;
    }
    if (!Object.keys(changes).length) throw new Error("No conversation changes supplied.");
    return getClient().collection(COLLECTIONS.conversations).update(id, changes);
  }

  async function finishConversation(conversationId) {
    return updateConversation(conversationId, { endedAt: new Date().toISOString() });
  }

  async function deleteConversation(conversationId) {
    requireUser();
    const id = safeRecordId(conversationId, "conversation");
    return getClient().collection(COLLECTIONS.conversations).delete(id);
  }

  async function updatePersonalSign(signId, { name, languageCode, description, landmarks, isActive } = {}) {
    requireUser();
    const id = safeRecordId(signId, "personal sign");
    const changes = {};
    if (name !== undefined) {
      const value = String(name).trim();
      if (!value || value.length > 120) throw new Error("Sign name must be 1–120 characters.");
      changes.name = value;
    }
    if (languageCode !== undefined) {
      const value = String(languageCode).trim().toUpperCase();
      if (!/^[A-Z0-9_-]{2,12}$/.test(value)) throw new Error("Invalid sign-language code.");
      changes.language_code = value;
    }
    if (description !== undefined) changes.description = String(description).trim().slice(0, 1000);
    if (landmarks !== undefined) {
      if (!Array.isArray(landmarks) || landmarks.length !== 21 ||
          landmarks.some((p) => !p || !Number.isFinite(p.x) || !Number.isFinite(p.y))) {
        throw new Error("A personal sign must contain exactly 21 valid x/y landmarks.");
      }
      changes.landmarks = landmarks;
    }
    if (isActive !== undefined) changes.is_active = Boolean(isActive);
    if (!Object.keys(changes).length) throw new Error("No personal-sign changes supplied.");
    return getClient().collection(COLLECTIONS.personalSigns).update(id, changes);
  }

  async function deletePersonalSign(signId) {
    requireUser();
    const id = safeRecordId(signId, "personal sign");
    return getClient().collection(COLLECTIONS.personalSigns).delete(id);
  }

  window.SignTalkPocketBase = Object.freeze({
    getClient,
    getCurrentUser: () => {
      const pb = getClient();
      return pb.authStore.isValid ? toAppUser(pb.authStore.record) : null;
    },
    onAuthChange,
    signUp,
    signIn,
    signOut,
    requestEmailOTP,
    signInWithEmailOTP,
    requestPasswordReset,
    resendVerification,
    confirmPasswordReset,
    confirmEmailVerification,
    updateProfile,
    getPreferences,
    savePreferences,
    createConversation,
    listConversations,
    updateConversation,
    finishConversation,
    deleteConversation,
    saveMessage,
    listMessages,
    savePersonalSign,
    listPersonalSigns,
    updatePersonalSign,
    deletePersonalSign,
    listPublishedSigns,
  });
})();
