"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, setDoc, getDoc, updateDoc, collection, query, where, getDocs } = require("firebase/firestore");

(async () => {
  const testEnv = await initializeTestEnvironment({
    projectId: "demo-sign-talk-ai",
    firestore: { rules: fs.readFileSync("firestore.rules", "utf8") },
  });
  try {
    const owner = testEnv.authenticatedContext("owner-uid").firestore();
    const stranger = testEnv.authenticatedContext("stranger-uid").firestore();
    const anonymous = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(setDoc(doc(owner, "users/owner-uid"), { display_name: "Owner" }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1"), {
      owner_id: "owner-uid", title: "Private conversation", updated_at: new Date(),
    }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1"), {
      owner_id: "owner-uid", content: "Private message", sequence: 1,
    }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/personal_signs/sign-1"), {
      owner_id: "owner-uid", name: "My sign", is_active: true,
    }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid"), {
      preferences: { speech_enabled: true, speech_rate: 0.9 },
    }, { merge: true }));

    await assertSucceeds(getDoc(doc(owner, "users/owner-uid")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/conversations/conversation-1")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/personal_signs/sign-1")));
    const ownConversations = await assertSucceeds(getDocs(query(
      collection(owner, "users/owner-uid/conversations"), where("owner_id", "==", "owner-uid"),
    )));
    assert.equal(ownConversations.size, 1, "Owner conversation query should return the owner's record.");
    const ownMessages = await assertSucceeds(getDocs(query(
      collection(owner, "users/owner-uid/conversations/conversation-1/messages"), where("owner_id", "==", "owner-uid"),
    )));
    assert.equal(ownMessages.size, 1, "Owner message query should return the owner's record.");
    const ownSigns = await assertSucceeds(getDocs(query(
      collection(owner, "users/owner-uid/personal_signs"), where("owner_id", "==", "owner-uid"),
    )));
    assert.equal(ownSigns.size, 1, "Owner personal-sign query should return the owner's record.");
    await assertFails(getDoc(doc(stranger, "users/owner-uid")));
    await assertFails(getDoc(doc(stranger, "users/owner-uid/conversations/conversation-1")));
    await assertFails(getDoc(doc(stranger, "users/owner-uid/conversations/conversation-1/messages/message-1")));
    await assertFails(getDoc(doc(stranger, "users/owner-uid/personal_signs/sign-1")));
    await assertFails(getDocs(query(
      collection(stranger, "users/owner-uid/conversations"), where("owner_id", "==", "owner-uid"),
    )));
    await assertFails(getDoc(doc(anonymous, "users/owner-uid")));

    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1"), { owner_id: "stranger-uid" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1"), { owner_id: "stranger-uid" }));

    await testEnv.withSecurityRulesDisabled(async (context) => {
      const admin = context.firestore();
      await setDoc(doc(admin, "sign_library/published-1"), { name: "Published", is_published: true, language_code: "ISL" });
      await setDoc(doc(admin, "sign_library/unpublished-1"), { name: "Draft", is_published: false, language_code: "ISL" });
    });
    await assertSucceeds(getDoc(doc(anonymous, "sign_library/published-1")));
    await assertFails(getDoc(doc(anonymous, "sign_library/unpublished-1")));
    const publishedQuery = query(collection(anonymous, "sign_library"), where("is_published", "==", true));
    const result = await assertSucceeds(getDocs(publishedQuery));
    assert.equal(result.size, 1, "Only published sign-library entries should be visible.");
    await assertFails(getDocs(collection(anonymous, "sign_library")));

    console.log("Firebase Firestore rules tests passed: account isolation, message ownership, sign privacy, and published-only library access.");
  } finally {
    await testEnv.cleanup();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
