import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";

const firebaseConfig = JSON.parse(readFileSync("firebase.json", "utf8"));
const projectAliases = JSON.parse(readFileSync(".firebaserc", "utf8"));
const appSource = readFileSync("sign-talk-config.js", "utf8");

assert.equal(projectAliases.projects?.default, "signtalk-ai-d570c", "Default Firebase CLI alias must point to the reviewed Sign Talk AI project.");
assert.match(appSource, /projectId:\s*"signtalk-ai-d570c"/, "Browser Firebase config must target the same Firebase project.");
assert.equal(firebaseConfig.firestore?.rules, "firestore.rules", "Firebase CLI must deploy the reviewed Firestore rules file.");
assert.equal(firebaseConfig.firestore?.indexes, "firestore.indexes.json", "Firebase CLI must deploy the reviewed Firestore indexes file.");
assert.ok(existsSync(firebaseConfig.firestore.rules), "Configured Firestore rules file must exist.");
assert.ok(existsSync(firebaseConfig.firestore.indexes), "Configured Firestore indexes file must exist.");
assert.match(appSource, /includeLegacyGestures:\s*false/, "Fresh Firebase accounts must not load retired Supabase/Netlify Blob gesture data.");
assert.doesNotMatch(appSource, /private_key|BEGIN PRIVATE KEY|client_email\s*:/i, "Firebase browser config must not contain Admin SDK credentials.");
console.log("Firebase project configuration passed: CLI alias, browser project ID, Firestore rules/index paths, and no Admin credentials.");
