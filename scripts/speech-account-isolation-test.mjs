import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function element() {
  return {
    dataset: {},
    disabled: false,
    textContent: "",
    value: "en-IN",
    listeners: {},
    addEventListener(name, callback) { this.listeners[name] = callback; },
  };
}

test("speech transcript is cleared and microphone stopped on account switch", () => {
  const elements = new Map();
  const document = {
    getElementById(id) {
      if (!elements.has(id)) elements.set(id, element());
      return elements.get(id);
    },
  };
  let stopped = false;
  const recognitions = [];
  class FakeRecognition {
    constructor() { recognitions.push(this); }
    start() { this.onstart?.(); }
    stop() { stopped = true; this.onend?.(); }
  }
  const windowListeners = {};
  const dispatched = [];
  class FakeCustomEvent {
    constructor(type, options = {}) { this.type = type; this.detail = options.detail; }
  }
  const window = {
    currentUser: { id: "account-a" },
    SpeechRecognition: FakeRecognition,
    addEventListener(name, callback) { (windowListeners[name] ||= []).push(callback); },
    dispatchEvent(event) { dispatched.push(event); },
  };
  vm.runInContext(readFileSync("speech-input.js", "utf8"), vm.createContext({
    window, document, CustomEvent: FakeCustomEvent,
    console: { error() {}, log() {} },
  }));

  const start = elements.get("speech-start-button");
  const transcript = elements.get("speech-transcript");
  const save = elements.get("speech-save-button");
  transcript.textContent = "Edited phrase for the signer";
  transcript.listeners.input();
  assert.equal(transcript.dataset.finalText, "Edited phrase for the signer");
  assert.equal(save.disabled, false, "Editing the transcript should enable saving.");
  assert.ok(dispatched.some((event) =>
    event.type === "sign-talk-speech-result" && event.detail.text === "Edited phrase for the signer"),
    "Edited text should refresh the matching sign cues.");
  transcript.dataset.finalText = "Private transcript A";
  transcript.textContent = "Private transcript A";
  save.dataset.savedText = "Private transcript A";
  start.listeners.click();

  window.currentUser = { id: "account-b" };
  for (const listener of windowListeners["sign-talk-auth-change"] || []) {
    listener({ detail: { user: window.currentUser } });
  }

  assert.equal(stopped, true);
  const oldRecognition = recognitions[0];
  oldRecognition.onresult?.({
    resultIndex: 0,
    results: [{ 0: { transcript: "late private result" }, isFinal: true }],
  });
  assert.equal(transcript.dataset.finalText, "");
  assert.equal(transcript.textContent, "");
  assert.equal(save.dataset.savedText, undefined);
  assert.match(elements.get("speech-status").textContent, /Account changed/);
  assert.ok(dispatched.some((event) => event.type === "sign-talk-speech-result" && event.detail.text === ""));
});
