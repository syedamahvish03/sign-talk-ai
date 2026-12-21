import assert from "node:assert/strict";
import test from "node:test";
import vm from "node:vm";
import { readFileSync } from "node:fs";

function loadMatcher(gestureLibrary) {
  const source = readFileSync("script.js", "utf8");
  const start = source.indexOf("function identify(landmarks) {");
  const end = source.indexOf("\nconst hands = new Hands", start);
  assert.ok(start >= 0 && end > start, "Could not locate the gesture matcher.");
  let parseCalls = 0;
  const nativeParse = JSON.parse;
  const context = vm.createContext({
    gestureLibrary,
    parsedGestureCache: new WeakMap(),
    JSON: { parse(value) { parseCalls++; return nativeParse(value); } },
    Math, Number, Array, String,
  });
  vm.runInContext(source.slice(start, end) + "\nthis.identify = identify;", context);
  return { identify: context.identify, getParseCalls: () => parseCalls };
}

function sampleLandmarks() {
  return Array.from({ length: 21 }, (_, index) => ({
    x: Number((index * 0.013).toFixed(4)),
    y: Number((index * index * 0.0007).toFixed(4)),
  }));
}

test("gesture samples are parsed once and reused across repeated camera-frame matches", () => {
  const sample = sampleLandmarks();
  const gesture = { gesture_name: "HELLO_v1", points_json: JSON.stringify(sample) };
  const matcher = loadMatcher([gesture]);
  const current = sample.map((point, index) => ({
    x: point.x + 0.4 + (index === 0 ? 0 : 0),
    y: point.y + 0.3,
  }));

  assert.equal(matcher.identify(current), "HELLO");
  assert.equal(matcher.identify(current), "HELLO");
  assert.equal(matcher.getParseCalls(), 1, "The same library sample should not be JSON-parsed for every video frame.");
});

test("malformed gesture samples are ignored and their failed parse is cached", () => {
  const gesture = { gesture_name: "BROKEN", points_json: "{not-json" };
  const matcher = loadMatcher([gesture]);
  const current = sampleLandmarks();
  assert.equal(matcher.identify(current), "Show Hand");
  assert.equal(matcher.identify(current), "Show Hand");
  assert.equal(matcher.getParseCalls(), 1);
});

test("gesture matcher rejects malformed landmark arrays instead of comparing partial samples", () => {
  const invalid = { gesture_name: "SHORT", points_json: JSON.stringify(sampleLandmarks().slice(0, 20)) };
  const matcher = loadMatcher([invalid]);
  assert.equal(matcher.identify(sampleLandmarks()), "Show Hand");
  assert.equal(matcher.getParseCalls(), 1);
});
