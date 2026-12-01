import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function element(value = "") {
  return { value, checked: false, disabled: false, textContent: "", dataset: {},
    listeners: {}, addEventListener(type, callback) { this.listeners[type] = callback; },
    dispatchEvent() {} };
}

test("settings save never writes account A's profile into account B after an account switch", async () => {
  const ids = ["account-settings-user", "sign-language-select", "display-name-setting",
    "save-account-settings", "account-settings-status", "speech-language",
    "speech-output-enabled", "speech-output-rate"];
  const elements = Object.fromEntries(ids.map((id) => [id, element()]));
  elements["sign-language-select"].value = "ISL";
  elements["speech-language"].value = "en-IN";
  elements["speech-output-rate"].value = "0.9";
  let activeUser = { id: "account-A", email: "a@example.test",
    user_metadata: { display_name: "Account A" }, sign_language: "ISL" };
  let releasePreferences;
  const pendingPreferences = new Promise((resolve) => { releasePreferences = resolve; });
  const calls = [];
  const backend = {
    getCurrentUser: () => activeUser,
    async getPreferences() { return {}; },
    async savePreferences(value) {
      calls.push({ method: "savePreferences", userId: activeUser.id, value });
      return pendingPreferences;
    },
    async updateProfile(value) {
      calls.push({ method: "updateProfile", userId: activeUser.id, value });
      return activeUser;
    },
  };
  const listeners = {};
  const window = {
    SIGNTALK_CONFIG: { authProvider: "firebase" }, SignTalkBackend: backend,
    addEventListener(type, callback) { listeners[type] = callback; },
    setSpeechOutputSettings() {},
  };
  const document = { getElementById: (id) => elements[id] || null };
  const context = vm.createContext({ window, document, Event, console, setImmediate });
  vm.runInContext(readFileSync("account-settings.js", "utf8"), context);
  await new Promise((resolve) => setImmediate(resolve));

  elements["display-name-setting"].value = "A private display name";
  elements["sign-language-select"].value = "ASL";
  elements["speech-language"].value = "en-US";
  const pendingSave = elements["save-account-settings"].listeners.click();
  assert.equal(calls.length, 1);
  assert.equal(calls[0].userId, "account-A");

  activeUser = { id: "account-B", email: "b@example.test",
    user_metadata: { display_name: "Account B" }, sign_language: "BSL" };
  await listeners["sign-talk-auth-change"]({ detail: { user: activeUser } });
  releasePreferences();
  await pendingSave;

  assert.equal(calls.filter((call) => call.method === "updateProfile").length, 0);
  assert.equal(elements["display-name-setting"].value, "Account B");
  assert.equal(elements["save-account-settings"].disabled, false);
});
