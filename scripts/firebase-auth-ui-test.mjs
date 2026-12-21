import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function createElement(id) {
  const listeners = new Map();
  return {
    id, value: "", textContent: "", style: { display: "" }, hidden: false,
    disabled: false, attributes: {}, dataset: {}, classList: { add() {}, remove() {} },
    querySelector() { return { disabled: false }; },
    addEventListener(type, callback) { listeners.set(type, callback); },
    async emit(type, event = {}) {
      const callback = listeners.get(type);
      if (callback) await callback({ preventDefault() {}, ...event });
    },
    setAttribute(name, value) { this.attributes[name] = value; },
    reset() { this.value = ""; },
    focus() {},
  };
}

function createAuthHarness(search = "") {
  const ids = [
    "signup-form", "login-form", "logout-button", "auth-screen", "auth-message",
    "login-view", "signup-view", "password-reset-view", "password-reset-request-form",
    "password-reset-confirm-form", "confirm-email-action", "show-signup", "show-login",
    "show-reset", "show-resend-verification", "resend-verification-form",
    "show-login-from-reset", "signup-name", "signup-email", "signup-password",
    "signup-confirm-password", "login-email", "login-password",
    "resend-verification-email", "reset-request-email", "reset-token",
    "reset-new-password", "reset-confirm-password",
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, createElement(id)]));
  elements["resend-verification-form"].hidden = true;
  const calls = [];
  let authChange;
  const firebase = {
    async signUp(payload) { calls.push(["signUp", payload]); return { verificationSent: true, profileSaved: true, user: {} }; },
    async signIn(email, password) { calls.push(["signIn", email, password]); return { user: { id: "u1" } }; },
    async signOut() { calls.push(["signOut"]); },
    async requestPasswordReset(email) { calls.push(["requestPasswordReset", email]); },
    async confirmPasswordReset(code, password, confirmation) { calls.push(["confirmPasswordReset", code, password, confirmation]); },
    async confirmEmailVerification(code) { calls.push(["confirmEmailVerification", code]); },
    async resendVerification(email) { calls.push(["resendVerification", email]); },
    onAuthChange(callback) { authChange = callback; },
  };
  const dispatched = [];
  const window = {
    SIGNTALK_CONFIG: { authProvider: "firebase" },
    SignTalkFirebase: firebase,
    location: { origin: "https://sign-talk.example", href: "https://sign-talk.example/" + search, search },
    history: { replaceState(_state, _title, url) { window.location.href = url; window.location.search = new URL(url, window.location.origin).search; } },
    dispatchEvent(event) { dispatched.push(event); },
  };
  const document = {
    title: "Sign Talk AI",
    body: { classList: { add() {}, remove() {} } },
    getElementById(id) { return elements[id] || null; },
  };
  class CustomEvent { constructor(type, init) { this.type = type; this.detail = init?.detail; } }
  const context = vm.createContext({ window, document, URL, URLSearchParams, CustomEvent, console: { info() {}, error() {}, warn() {} } });
  vm.runInContext(readFileSync("auth.js", "utf8"), context);
  return { elements, calls, dispatched, firebase, getAuthChange: () => authChange };
}

test("Firebase signup validates matching passwords and submits normalized account details", async () => {
  const h = createAuthHarness();
  h.elements["signup-name"].value = " Test User ";
  h.elements["signup-email"].value = " TEST@EXAMPLE.COM ";
  h.elements["signup-password"].value = "strong-password";
  h.elements["signup-confirm-password"].value = "different-password";
  await h.elements["signup-form"].emit("submit");
  assert.equal(h.calls.length, 0);
  assert.match(h.elements["auth-message"].textContent, /Passwords do not match/);

  h.elements["signup-confirm-password"].value = "strong-password";
  await h.elements["signup-form"].emit("submit");
  assert.equal(h.calls[0][0], "signUp");
  assert.equal(h.calls[0][1].name, "Test User");
  assert.equal(h.calls[0][1].email, "TEST@EXAMPLE.COM");
  assert.match(h.elements["auth-message"].textContent, /verification link has been sent/);
  assert.equal(h.elements["login-email"].value, "TEST@EXAMPLE.COM");
});

test("Firebase sign-in activates the application only after the adapter accepts the account", async () => {
  const h = createAuthHarness();
  h.elements["login-email"].value = "person@example.com";
  h.elements["login-password"].value = "strong-password";
  await h.elements["login-form"].emit("submit");
  assert.deepEqual(h.calls[0], ["signIn", "person@example.com", "strong-password"]);
  assert.equal(h.elements["auth-screen"].style.display, "none");
});

test("password reset request sends the entered email to the Firebase adapter", async () => {
  const h = createAuthHarness();
  h.elements["reset-request-email"].value = "person@example.com";
  await h.elements["password-reset-request-form"].emit("submit");
  assert.deepEqual(h.calls[0], ["requestPasswordReset", "person@example.com"]);
  assert.match(h.elements["auth-message"].textContent, /password-reset link has been sent/);
});

test("Firebase reset action code is routed into the confirmation form and submitted", async () => {
  const h = createAuthHarness("?mode=resetPassword&oobCode=reset-code-123");
  assert.equal(h.elements["reset-token"].value, "reset-code-123");
  assert.equal(h.elements["password-reset-confirm-form"].style.display, "flex");
  h.elements["reset-new-password"].value = "new-strong-password";
  h.elements["reset-confirm-password"].value = "new-strong-password";
  await h.elements["password-reset-confirm-form"].emit("submit");
  assert.deepEqual(h.calls[0], ["confirmPasswordReset", "reset-code-123", "new-strong-password", "new-strong-password"]);
  assert.match(h.elements["auth-message"].textContent, /Password updated/);
});

test("Firebase verification action code requires an explicit confirmation click", async () => {
  const h = createAuthHarness("?mode=verifyEmail&oobCode=verify-code-456");
  assert.equal(h.elements["confirm-email-action"].hidden, false);
  assert.equal(h.calls.length, 0);
  await h.elements["confirm-email-action"].emit("click");
  assert.deepEqual(h.calls[0], ["confirmEmailVerification", "verify-code-456"]);
  assert.match(h.elements["auth-message"].textContent, /Email verified/);
});

test("verification resend sends only the email submitted in the resend form", async () => {
  const h = createAuthHarness();
  h.elements["resend-verification-email"].value = "person@example.com";
  await h.elements["resend-verification-form"].emit("submit");
  assert.deepEqual(h.calls[0], ["resendVerification", "person@example.com"]);
  assert.match(h.elements["auth-message"].textContent, /new link has been sent/);
});


test("Firebase too-many-requests is explained without retrying or exposing a raw stack", async () => {
  const h = createAuthHarness();
  h.firebase.signIn = async () => {
    const error = new Error("raw firebase message");
    error.code = "auth/too-many-requests";
    throw error;
  };
  h.elements["login-email"].value = "person@example.com";
  h.elements["login-password"].value = "wrong-or-unknown";
  await h.elements["login-form"].emit("submit");
  assert.match(h.elements["auth-message"].textContent, /temporarily limited sign-in requests/);
  assert.match(h.elements["auth-message"].textContent, /stop retrying/);
});

test("verification resend panel starts collapsed and opens accessibly", async () => {
  const h = createAuthHarness();
  assert.equal(h.elements["resend-verification-form"].hidden, true);
  await h.elements["show-resend-verification"].emit("click");
  assert.equal(h.elements["resend-verification-form"].hidden, false);
  assert.equal(h.elements["show-resend-verification"].attributes["aria-expanded"], "true");
});


test("Firebase verification action link is applied automatically and returns the user to login", async () => {
  const h = createAuthHarness("?mode=verifyEmail&oobCode=verify-code-auto");
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(h.calls[0], ["confirmEmailVerification", "verify-code-auto"]);
  assert.match(h.elements["auth-message"].textContent, /verified successfully/);
  assert.equal(h.elements["confirm-email-action"].hidden, true);
});
