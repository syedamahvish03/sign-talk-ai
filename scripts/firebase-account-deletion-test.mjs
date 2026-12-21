import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const firebase = readFileSync("firebase-client.js", "utf8");
const settings = readFileSync("account-settings.js", "utf8");
const html = readFileSync("index.html", "utf8");

test("Firebase account deletion requires a verified email and current-password reauthentication before cleanup", () => {
  const deletion = firebase.slice(firebase.indexOf("async function deleteAccount"), firebase.indexOf("async function savePersonalSign"));
  assert.match(deletion, /user\.emailVerified/);
  assert.match(deletion, /reauthenticateWithCredential/);
  assert.ok(deletion.indexOf("reauthenticateWithCredential") < deletion.indexOf("deleteOwnedQuery"));
  assert.match(deletion, /auth\.currentUser\?\.uid !== uid/);
});

test("Firebase account deletion removes nested messages before conversations, then personal signs and profile, then Auth user", () => {
  const deletion = firebase.slice(firebase.indexOf("async function deleteAccount"), firebase.indexOf("async function savePersonalSign"));
  const messageCleanup = deletion.indexOf('collection("messages")');
  const conversationDelete = deletion.indexOf("conversation.ref.delete()");
  const signsCleanup = deletion.indexOf('collection("personal_signs")');
  const profileDelete = deletion.indexOf("userRef(uid).delete()");
  const authDelete = deletion.indexOf("user.delete()");
  assert.ok(messageCleanup >= 0 && messageCleanup < conversationDelete);
  assert.ok(conversationDelete < signsCleanup);
  assert.ok(signsCleanup < profileDelete);
  assert.ok(profileDelete < authDelete);
  assert.match(deletion, /batch\.delete\(doc\.ref\)/);
});

test("a Firestore cleanup failure keeps Firebase Authentication available for retry", () => {
  const deletion = firebase.slice(firebase.indexOf("async function deleteAccount"), firebase.indexOf("async function savePersonalSign"));
  assert.match(deletion, /Account deletion is incomplete/);
  assert.match(deletion, /sign-in account was kept/);
});

test("account deletion UI requires typed confirmation and current password and is Firebase-only", () => {
  assert.match(html, /id="delete-account-password"/);
  assert.match(html, /id="delete-account-confirmation"/);
  assert.match(html, /id="delete-account-button"/);
  assert.match(settings, /deleteAccountConfirmation\?\.value\.trim\(\) !== "DELETE"/);
  assert.match(settings, /deleteAccountPassword\?\.value/);
  assert.match(settings, /authProvider !== "firebase"/);
  assert.match(settings, /window\.confirm\(/);
});

test("account deletion is exposed through the Firebase adapter only", () => {
  assert.match(firebase, /savePreferences,deleteAccount/);
  assert.match(settings, /typeof window\.SignTalkBackend\.deleteAccount === "function"/);
});
