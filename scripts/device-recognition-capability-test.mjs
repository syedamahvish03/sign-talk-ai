import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";

const script = readFileSync("script.js", "utf8");
const speech = readFileSync("speech-input.js", "utf8");
const html = readFileSync("index.html", "utf8");

const matcherStart = script.indexOf("function identify(landmarks) {");
const matcherEnd = script.indexOf("\nconst hands = new Hands", matcherStart);
assert.ok(matcherStart >= 0 && matcherEnd > matcherStart, "Gesture matcher boundaries must exist.");
const matcher = script.slice(matcherStart, matcherEnd);

test("live recognizer uses validated static 21-point templates and does not claim temporal matching", () => {
  assert.match(matcher, /gesture\.points_json/);
  assert.match(matcher, /parsed\.length === 21/);
  assert.doesNotMatch(matcher, /landmark_frames|landmarkFrames/, "Temporal frames are not yet part of live matching.");
});

test("camera startup is gated on an authenticated user and stream is stopped on sign-out", () => {
  assert.match(script, /async function startAuthenticatedCamera\(\)\s*\{\s*if \(cameraStarted \|\| !window\.currentUser \|\| !cameraModeEnabled\) return;/);
  assert.match(script, /if \(!window\.currentUser \|\| !cameraModeEnabled\)\s*\{/,
    "A pending camera start must be cancelled if the user signs out or switches to a non-camera workspace.");
  assert.match(script, /function stopAuthenticatedCamera\(\)/);
  assert.match(script, /if \(nextUser && cameraModeEnabled\) await startAuthenticatedCamera\(\)/,
    "Camera startup after authentication must also respect the active workspace.");
  assert.match(script, /const nextOwnerId = nextUser\?\.id \|\| nextUser\?\.uid \|\| null;/,
    "The auth-change handler must resolve the next account owner, including null on sign-out.");
  assert.match(script, /const ownerChanged = gestureSessionOwnerId !== nextOwnerId;/,
    "Signing out must be detected as an account-owner change.");
  assert.match(script, /if \(ownerChanged\)\s*\{[\s\S]*?stopAuthenticatedCamera\(\)/,
    "An account-owner change, including sign-out, must stop the active camera stream.");
});

test("microphone capture starts only after the explicit Start listening click", () => {
  assert.match(speech, /startButton\.addEventListener\("click"/);
  assert.match(speech, /recognition\.start\(\)/);
  assert.match(speech, /"not-allowed"/);
  assert.match(speech, /"audio-capture"/);
});

test("camera and microphone media are not exposed as upload controls in the page", () => {
  assert.doesNotMatch(html, /<input[^>]+type=["']file["'][^>]+accept=["'][^"']*video|<input[^>]+type=["']file["'][^>]+accept=["'][^"']*audio/i);
});
