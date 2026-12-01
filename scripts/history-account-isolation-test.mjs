import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function createElement() {
  return {
    dataset: {},
    disabled: false,
    textContent: "",
    children: [],
    listeners: {},
    replaceChildren(...children) { this.children = children; },
    appendChild(child) { this.children.push(child); },
    addEventListener(name, callback) { this.listeners[name] = callback; },
  };
}

function createHistoryHarness() {
  const elements = new Map();
  const windowListeners = {};
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, createElement());
      return elements.get(id);
    },
  };
  const window = {
    sentenceLog: [],
    currentUser: { id: "account-a" },
    addEventListener(name, callback) {
      (windowListeners[name] ||= []).push(callback);
    },
    dispatchEvent() {},
  };
  vm.runInContext(readFileSync("history.js", "utf8"), vm.createContext({
    window, document, console: { error() {}, log() {} },
    alert() {}, Blob, URL: { createObjectURL() { return ""; }, revokeObjectURL() {} },
  }));
  return { window, elements, windowListeners };
}

test("conversation transcript is cleared when the active account changes", () => {
  const harness = createHistoryHarness();
  const saveButton = harness.elements.get("save-session-button");
  harness.window.saveToHistoryFile("Private transcript A", "signer", "ISL");
  assert.equal(harness.window.sentenceLog.length, 1);
  assert.equal(saveButton.disabled, false);

  for (const listener of harness.windowListeners["sign-talk-auth-change"] || []) {
    listener({ detail: { user: { id: "account-b" } } });
  }

  assert.equal(harness.window.sentenceLog.length, 0);
  assert.equal(saveButton.dataset.savedCount, "0");
  assert.equal(saveButton.disabled, true);
  assert.equal(harness.elements.get("conversation-history").children.length, 0);
});

test("conversation transcript is cleared on sign-out", () => {
  const harness = createHistoryHarness();
  harness.window.saveToHistoryFile("Private transcript", "speaker", "en-IN");

  for (const listener of harness.windowListeners["sign-talk-auth-change"] || []) {
    listener({ detail: { user: null } });
  }

  assert.equal(harness.window.sentenceLog.length, 0);
  assert.equal(harness.elements.get("save-session-button").dataset.savedCount, "0");
});
