import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function createFirebaseHarness() {
  const profiles = new Map();
  let failNextProfileWrite = true;
  let verificationEmails = 0;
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
    async sendPasswordResetEmail() {},
    async confirmPasswordReset() {},
    async applyActionCode() {},
  };
  const db = {
    collection(name) {
      assert.equal(name, "users");
      return {
        doc(uid) {
          return {
            async get() {
              const value = profiles.get(uid);
              return { exists: Boolean(value), data: () => value };
            },
            async set(value) {
              if (failNextProfileWrite) {
                failNextProfileWrite = false;
                throw new Error("simulated temporary Firestore failure");
              }
              profiles.set(uid, { ...(profiles.get(uid) || {}), ...value });
            },
          };
        },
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
  return { api: window.SignTalkFirebase, profiles, getVerificationEmails: () => verificationEmails, user };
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
