import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function node() {
  return {
    children: [], dataset: {}, textContent: "", className: "", isConnected: true,
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    replaceChildren(...items) { this.children = [...items]; },
    setAttribute() {},
    getContext() {
      return {
        clearRect() {}, beginPath() {}, moveTo() {}, lineTo() {}, stroke() {},
        arc() {}, fill() {},
      };
    },
  };
}

function landmarks() {
  return Array.from({ length: 21 }, (_, index) => ({
    x: (index % 5) / 10 - 0.2,
    y: Math.floor(index / 5) / 10 - 0.2,
  }));
}

test("speech sign cue cache never exposes account A personal signs to account B", async () => {
  const container = node();
  const listeners = {};
  const document = {
    getElementById(id) { return id === "speech-sign-cues-list" ? container : null; },
    createElement() { return node(); },
  };
  let activeUser = { id: "account-A", sign_language: "ISL" };
  let resolveAccountA;
  const accountAPersonal = new Promise((resolve) => { resolveAccountA = resolve; });
  const personalCalls = { "account-A": 0, "account-B": 0 };
  const sign = (name) => ({
    name, language_code: "ISL", is_active: true, landmarks: landmarks(),
    landmark_frames: [], is_published: false,
  });
  const backend = {
    getCurrentUser: () => activeUser,
    async listPublishedSigns() { return []; },
    listPersonalSigns() {
      const id = activeUser.id;
      personalCalls[id]++;
      return id === "account-A" ? accountAPersonal : Promise.resolve([sign("hello-b")]);
    },
  };
  const window = {
    SIGNTALK_CONFIG: { authProvider: "firebase" },
    SignTalkBackend: backend,
    addEventListener(type, callback) { (listeners[type] ||= []).push(callback); },
    setTimeout() {},
    getSignTalkSpeechTranscript() { return "hello-b"; },
  };
  vm.runInContext(readFileSync("sign-visualizer.js", "utf8"), vm.createContext({
    window, document, console,
  }));

  for (const callback of listeners["sign-talk-speech-result"] || []) callback();
  await new Promise((resolve) => setImmediate(resolve));

  activeUser = { id: "account-B", sign_language: "ISL" };
  for (const callback of listeners["sign-talk-auth-change"] || []) callback();
  await new Promise((resolve) => setImmediate(resolve));
  resolveAccountA([sign("hello-a")]);
  await new Promise((resolve) => setImmediate(resolve));
  await new Promise((resolve) => setImmediate(resolve));

  const cards = container.children.find((child) => child.className === "speech-sign-cue-grid");
  assert.ok(cards, "Account B should receive its own matching sign cue.");
  assert.equal(cards.children[0].children[0].textContent, "hello-b");
  assert.equal(cards.children[0].children[2].textContent, "Your static personal sign");
  assert.equal(personalCalls["account-A"], 1);
  assert.equal(personalCalls["account-B"], 1);

  for (const callback of listeners["sign-talk-speech-result"] || []) callback();
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(personalCalls["account-B"], 1, "The cache should be reused only for the same account and language.");
});
