import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function element(value = "") {
  const listeners = {};
  return {
    value, disabled: false, textContent: "", dataset: {}, children: [],
    addEventListener(type, callback) { (listeners[type] ||= []).push(callback); },
    dispatch(type, event = {}) { for (const callback of listeners[type] || []) callback(event); },
    replaceChildren(...items) { this.children = [...items]; },
    append(...items) { this.children.push(...items); },
    appendChild(item) { this.children.push(item); return item; },
    setAttribute() {},
  };
}

test("stale sign-library request cannot unlock controls while the latest request is pending", async () => {
  const search = element();
  const refresh = element();
  const list = element();
  const status = element();
  const language = element("ISL");
  const nodes = {
    "sign-library-search": search,
    "refresh-sign-library": refresh,
    "sign-library-list": list,
    "sign-library-status": status,
    "sign-language-select": language,
  };
  const listeners = {};
  let activeUser = { id: "account-A", sign_language: "ISL" };
  let resolveA;
  let resolveB;
  let calls = 0;
  const requestA = new Promise((resolve) => { resolveA = resolve; });
  const requestB = new Promise((resolve) => { resolveB = resolve; });
  const backend = {
    getCurrentUser: () => activeUser,
    listPublishedSigns() {
      calls++;
      return calls === 1 ? requestA : requestB;
    },
  };
  const document = {
    getElementById(id) { return nodes[id] || null; },
    createElement() { return element(); },
  };
  const window = {
    SIGNTALK_CONFIG: { authProvider: "firebase" },
    SignTalkBackend: backend,
    addEventListener(type, callback) { (listeners[type] ||= []).push(callback); },
  };
  vm.runInContext(readFileSync("sign-library-browser.js", "utf8"), vm.createContext({
    window, document, console,
  }));

  assert.equal(refresh.disabled, true);
  activeUser = { id: "account-B", sign_language: "ISL" };
  for (const callback of listeners["sign-talk-auth-change"] || []) callback();
  assert.equal(calls, 2);
  assert.equal(refresh.disabled, true);

  resolveA([{ id: "old", name: "old account result", language_code: "ISL" }]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(refresh.disabled, true, "A stale request must not unlock controls owned by the latest request.");

  resolveB([{ id: "current", name: "hello", description: "A reviewed sign", category: "ISL" }]);
  await new Promise((resolve) => setImmediate(resolve));
  assert.equal(refresh.disabled, false);
  assert.equal(search.disabled, false);
  assert.equal(list.children[0].children[0].textContent, "hello");
  assert.equal(status.textContent, "Showing 1 of 1 published sign(s).");
});
