import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function createFirebaseHarness() {
  const profiles = new Map();
  let failNextProfileWrite = true;
  let verificationEmails = 0;
  const passwordResetRequests = [];
  const passwordResetConfirmations = [];
  const user = {
    uid: "user-123",
    email: "person@example.com",
    emailVerified: false,
    displayName: "",
    async updateProfile({ displayName }) { this.displayName = displayName; },
    async sendEmailVerification() { verificationEmails++; },
    async reload() {},
    async getIdToken() { return "token"; },
  };
  const auth = {
    currentUser: null,
    async createUserWithEmailAndPassword() { this.currentUser = user; return { user }; },
    async signInWithEmailAndPassword() { user.emailVerified = true; this.currentUser = user; return { user }; },
    async signOut() { this.currentUser = null; },
    onAuthStateChanged(callback) { this.listener = callback; return () => {}; },
    async sendPasswordResetEmail(email, settings) { passwordResetRequests.push({ email, settings }); },
    async confirmPasswordReset(code, password) { passwordResetConfirmations.push({ code, password }); },
    async applyActionCode() {},
  };
  const batchWrites = [];
  let batchCommitCount = 0;
  let generatedId = 0;
  function makeRef(path, id) {
    return {
      id,
      path,
      collection(name) { return makeCollection(path + "/" + name); },
      async get() {
        const value = path.startsWith("users/") && path.split("/").length === 2
          ? profiles.get(id) : undefined;
        return { exists: Boolean(value), data: () => value };
      },
      async set(value) {
        if (path.startsWith("users/") && path.split("/").length === 2) {
          if (failNextProfileWrite) {
            failNextProfileWrite = false;
            throw new Error("simulated temporary Firestore failure");
          }
          profiles.set(id, { ...(profiles.get(id) || {}), ...value });
        }
      },
      async update() {},
    };
  }
  function makeCollection(path) {
    return {
      doc(id) {
        const docId = id || "generated-" + (++generatedId);
        return makeRef(path + "/" + docId, docId);
      },
    };
  }
  const db = {
    collection(name) { return makeCollection(name); },
    batch() {
      const pending = [];
      return {
        set(ref, value) { pending.push({ path: ref.path, value }); },
        async commit() { batchCommitCount++; batchWrites.push(...pending); },
      };
    },
  };
  const app = { auth: () => auth, firestore: () => db };
  const firebase = {
    apps: [],
    initializeApp() { this.apps.push(app); return app; },
    app: () => app,
    auth: () => auth,
    firestore: Object.assign(() => db, { FieldValue: { serverTimestamp: () => "SERVER_TIME" } }),
  };
  const window = {
    SIGNTALK_CONFIG: { firebaseConfig: { apiKey: "test", authDomain: "test.example", projectId: "test", appId: "test" } },
    firebase,
    location: { origin: "https://example.test" },
  };
  const context = vm.createContext({ window, console: { warn() {}, error() {} }, TextEncoder });
  vm.runInContext(readFileSync("firebase-client.js", "utf8"), context);
  return { api: window.SignTalkFirebase, profiles, getVerificationEmails: () => verificationEmails,
    getPasswordResetRequests: () => passwordResetRequests,
    getPasswordResetConfirmations: () => passwordResetConfirmations, user,
    batchWrites, getBatchCommitCount: () => batchCommitCount,
    failNextProfileSave() { failNextProfileWrite = true; },
    removeProfile(uid) { profiles.delete(uid); },
    async triggerAuthChange() { if (auth.listener) await auth.listener(user); },
  };
}

test("Firebase signup sends verification despite profile-write failure and repairs profile after verified sign-in", async () => {
  const harness = createFirebaseHarness();
  const signup = await harness.api.signUp({
    name: "Test Person",
    email: " PERSON@EXAMPLE.COM ",
    password: "safe-password-123",
    signLanguage: "ISL",
  });

  assert.equal(signup.verificationSent, true);
  assert.equal(signup.profileSaved, false);
  assert.equal(harness.getVerificationEmails(), 1);
  assert.equal(harness.profiles.has("user-123"), false);

  const signin = await harness.api.signIn("person@example.com", "safe-password-123");
  assert.equal(signin.user.id, "user-123");
  assert.equal(signin.user.name, "Test Person");
  assert.equal(signin.user.sign_language, "ISL");
  assert.equal(harness.profiles.get("user-123").display_name, "Test Person");
});


test("Firebase accepts wrist-relative landmark coordinates produced by gesture training", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");

  const relativeLandmarks = Array.from({ length: 21 }, (_, index) => ({
    x: index === 0 ? 0 : -0.35,
    y: index === 0 ? 0 : 0.42,
  }));
  await assert.doesNotReject(harness.api.savePersonalSign({
    name: "Relative movement",
    languageCode: "ISL",
    landmarks: relativeLandmarks,
  }));
  await assert.rejects(harness.api.savePersonalSign({
    name: "Invalid movement",
    languageCode: "ISL",
    landmarks: relativeLandmarks.map((point, index) => index === 1 ? { x: -1.01, y: 0.2 } : point),
  }), /wrist-relative landmarks/);
});

test("Firebase updatePersonalSign accepts normalized wrist-relative coordinates and rejects values outside -1 to 1", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");

  const validLandmarks = Array.from({ length: 21 }, (_, index) => ({
    x: index === 0 ? 0 : -0.35,
    y: index === 0 ? 0 : 0.42,
  }));
  await assert.doesNotReject(harness.api.updatePersonalSign("sign-1", {
    landmarks: validLandmarks,
  }));
  await assert.rejects(harness.api.updatePersonalSign("sign-1", {
    landmarks: validLandmarks.map((point, index) =>
      index === 1 ? { x: -1.01, y: 0.2 } : point),
  }), /wrist-relative landmarks with x\/y coordinates from -1 to 1/);
});

test("Firebase saves conversation and all messages in one owner-scoped batch", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");

  const saved = await harness.api.saveConversation({
    title: "Test conversation",
    signLanguage: "ISL",
    direction: "mixed",
    messages: [
      { content: "Hello", sender: "signer", language: "ISL" },
      { content: "Hi there", sender: "speaker", language: "en-IN" },
    ],
  });

  assert.ok(saved.id);
  assert.equal(harness.getBatchCommitCount(), 1);
  assert.equal(harness.batchWrites.length, 3);
  assert.ok(harness.batchWrites.every((write) => write.path.startsWith("users/user-123/conversations/")));
  assert.equal(harness.batchWrites[0].value.ended_at, "SERVER_TIME");
  assert.deepEqual(harness.batchWrites.slice(1).map((write) => write.value.sequence), [1, 2]);
  assert.deepEqual(harness.batchWrites.slice(1).map((write) => write.value.sender), ["signer", "speaker"]);
});

test("Firebase rejects oversized atomic conversations before writing", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");
  await assert.rejects(
    harness.api.saveConversation({
      messages: Array.from({ length: 500 }, () => ({ content: "Hello", sender: "signer", language: "ISL" })),
    }),
    /1–499 messages/
  );
  assert.equal(harness.getBatchCommitCount(), 0);
});


test("Firebase does not expose an authenticated session when the verified profile cannot be loaded", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");
  harness.removeProfile("user-123");
  harness.failNextProfileSave();

  const emittedUsers = [];
  harness.api.onAuthChange((user) => emittedUsers.push(user));
  await harness.triggerAuthChange();

  assert.deepEqual(emittedUsers, [null]);
  assert.equal(harness.api.getCurrentUser(), null);
});


test("Firebase rejects conversations whose serialized batch payload exceeds the safe request budget", async () => {
  const harness = createFirebaseHarness();
  await harness.api.signUp({
    name: "Test Person",
    email: "person@example.com",
    password: "safe-password-123",
    signLanguage: "ISL",
  });
  await harness.api.signIn("person@example.com", "safe-password-123");
  await assert.rejects(
    harness.api.saveConversation({
      messages: Array.from({ length: 499 }, () => ({
        content: "😀".repeat(6000),
        sender: "signer",
        language: "ISL",
      })),
    }),
    /too large for one safe database write/
  );
  assert.equal(harness.getBatchCommitCount(), 0);
});

test("Firebase password recovery sends a reset link to the normalized email and applies the action code", async () => {
  const harness = createFirebaseHarness();

  await harness.api.requestPasswordReset(" PERSON@EXAMPLE.COM ");
  const resetRequests = harness.getPasswordResetRequests();
  assert.equal(resetRequests.length, 1);
  assert.equal(resetRequests[0].email, "person@example.com");
  assert.equal(resetRequests[0].settings.url, "https://example.test");

  await harness.api.confirmPasswordReset("firebase-action-code", "New-safe-password-123", "New-safe-password-123");
  const resetConfirmations = harness.getPasswordResetConfirmations();
  assert.equal(resetConfirmations.length, 1);
  assert.equal(resetConfirmations[0].code, "firebase-action-code");
  assert.equal(resetConfirmations[0].password, "New-safe-password-123");

  await assert.rejects(
    harness.api.confirmPasswordReset("firebase-action-code", "first-password", "different-password"),
    /Passwords do not match/
  );
});
