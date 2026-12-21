"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs");
const { initializeTestEnvironment, assertSucceeds, assertFails } = require("@firebase/rules-unit-testing");
const { doc, setDoc, getDoc, updateDoc, deleteDoc, collection, query, where, getDocs, writeBatch } = require("firebase/firestore");

(async () => {
  const testEnv = await initializeTestEnvironment({
    projectId: "demo-sign-talk-ai",
    firestore: { rules: fs.readFileSync("firestore.rules", "utf8") },
  });
  try {
    const owner = testEnv.authenticatedContext("owner-uid", { email_verified: true }).firestore();
    const stranger = testEnv.authenticatedContext("stranger-uid", { email_verified: true }).firestore();
    const unverified = testEnv.authenticatedContext("unverified-uid", { email_verified: false }).firestore();
    const unverifiedExtra = testEnv.authenticatedContext("unverified-extra-uid", { email_verified: false }).firestore();
    const unverifiedMissingDate = testEnv.authenticatedContext("unverified-missing-date-uid", { email_verified: false }).firestore();
    const unverifiedStringDate = testEnv.authenticatedContext("unverified-string-date-uid", { email_verified: false }).firestore();
    const anonymous = testEnv.unauthenticatedContext().firestore();

    await assertSucceeds(setDoc(doc(unverified, "users/unverified-uid"), {
      display_name: "New account", sign_language: "ISL", created_at: new Date(),
    }));
    await assertSucceeds(getDoc(doc(unverified, "users/unverified-uid")));
    await assertSucceeds(updateDoc(doc(unverified, "users/unverified-uid"), { display_name: "Updated without email verification" }));
    await assertSucceeds(setDoc(doc(unverified, "users/unverified-uid/conversations/conversation-1"), {
      owner_id: "unverified-uid", title: "Available without verification", sign_language: "ISL",
      direction: "mixed", started_at: new Date(), updated_at: new Date(),
      ended_at: null, metadata: {},
    }));
    await assertSucceeds(deleteDoc(doc(unverified, "users/unverified-uid")));
    await assertFails(setDoc(doc(unverifiedExtra, "users/unverified-extra-uid"), {
      display_name: "Unverified account", sign_language: "ISL", created_at: new Date(),
      preferences: { speech_enabled: true },
    }));
    await assertFails(setDoc(doc(unverifiedMissingDate, "users/unverified-missing-date-uid"), {
      display_name: "Missing timestamp", sign_language: "ISL",
    }));
    await assertFails(setDoc(doc(unverifiedStringDate, "users/unverified-string-date-uid"), {
      display_name: "String timestamp", sign_language: "ISL", created_at: "not-a-timestamp",
    }));
    
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid"), {
      display_name: "Owner", sign_language: "ISL", created_at: new Date(),
    }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1"), {
      owner_id: "owner-uid", title: "Private conversation", sign_language: "ISL",
      direction: "mixed", started_at: new Date(), updated_at: new Date(),
      ended_at: null, metadata: {},
    }));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1"), {
      owner_id: "owner-uid", content: "Private message", sender: "signer",
      language: "ISL", sequence: 1, created_at: new Date(),
    }));

    const atomicBatch = writeBatch(owner);
    atomicBatch.set(doc(owner, "users/owner-uid/conversations/conversation-atomic"), {
      owner_id: "owner-uid", title: "Atomic conversation", sign_language: "ISL",
      direction: "mixed", started_at: new Date(), updated_at: new Date(),
      ended_at: new Date(), metadata: {},
    });
    for (let sequence = 1; sequence <= 25; sequence++) {
      atomicBatch.set(doc(owner, `users/owner-uid/conversations/conversation-atomic/messages/message-${sequence}`), {
        owner_id: "owner-uid", content: "Created with its parent", sender: "signer",
        language: "ISL", sequence, created_at: new Date(),
      });
    }
    await assertSucceeds(atomicBatch.commit());
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/conversations/conversation-atomic/messages/message-1")));
    const validLandmarks = Array.from({ length: 21 }, () => ({ x: 0.5, y: 0.5 }));
    const validPersonalSign = {
      owner_id: "owner-uid", name: "My sign", language_code: "ISL", description: "",
      landmarks: validLandmarks, landmark_frames: [], duration_ms: 0, frame_rate: 0,
      training_version: 1, is_active: true, created_at: new Date(), updated_at: new Date(),
    };
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid/personal_signs/sign-1"), validPersonalSign));
    await assertSucceeds(setDoc(doc(owner, "users/owner-uid"), {
      preferences: { speech_enabled: true, speech_rate: 0.9 },
    }, { merge: true }));
    await assertSucceeds(updateDoc(doc(owner, "users/owner-uid"), {
      display_name: "Updated Owner", sign_language: "ASL",
      preferences: { preferred_language: "en-US", speech_enabled: false, speech_rate: 1.25 },
    }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), { sign_language: "UNIVERSAL" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), { display_name: "" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), { created_at: new Date("2000-01-01T00:00:00Z") }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), { role: "admin" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), {
      preferences: { speech_rate: 9 },
    }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), {
      preferences: { speech_enabled: "yes" },
    }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid"), {
      preferences: { is_admin: true },
    }));

    await assertSucceeds(getDoc(doc(owner, "users/owner-uid")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/conversations/conversation-1")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1")));
    await assertSucceeds(getDoc(doc(owner, "users/owner-uid/personal_signs/sign-1")));
    const ownConversations = await assertSucceeds(getDocs(query(
      collection(owner, "users/owner-uid/conversations"), where("owner_id", "==", "owner-uid"),
    )));
    assert.equal(ownConversations.size, 2, "Owner conversation query should return both the standalone and atomic owner conversations.");
    assert.ok(ownConversations.docs.some((snapshot) => snapshot.id === "conversation-1"));
    assert.ok(ownConversations.docs.some((snapshot) => snapshot.id === "conversation-atomic"));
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
    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1"), { is_admin: true }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1"), { direction: "admin" }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/conversations/invalid-title"), {
      owner_id: "owner-uid", title: "", sign_language: "ISL", direction: "mixed",
      started_at: new Date(), updated_at: new Date(), ended_at: null, metadata: {},
    }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1"), { owner_id: "stranger-uid" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/message-1"), { content: "Tampered" }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/invalid-sender"), {
      owner_id: "owner-uid", content: "Invalid", sender: "admin", language: "ISL",
      sequence: 2, created_at: new Date(),
    }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/conversations/conversation-1/messages/extra-field"), {
      owner_id: "owner-uid", content: "Invalid", sender: "signer", language: "ISL",
      sequence: 2, created_at: new Date(), is_admin: true,
    }));
    await assertFails(setDoc(doc(stranger, "users/owner-uid/conversations/forbidden"), {
      owner_id: "stranger-uid", title: "Cross-account write",
    }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/conversations/wrong-owner"), {
      owner_id: "stranger-uid", title: "Mismatched owner",
    }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/conversations/missing-parent/messages/orphan"), {
      owner_id: "owner-uid", content: "Orphan message", sequence: 1,
    }));
    await assertFails(updateDoc(doc(stranger, "users/owner-uid/personal_signs/sign-1"), { name: "Tampered" }));
    await assertFails(updateDoc(doc(owner, "users/owner-uid/personal_signs/sign-1"), { is_admin: true }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/personal_signs/invalid-landmarks"), {
      ...validPersonalSign, landmarks: [{ x: 0.5, y: 0.5 }],
    }));
    await assertFails(setDoc(doc(owner, "users/owner-uid/personal_signs/extra-field"), {
      ...validPersonalSign, is_admin: true,
    }));
    await assertFails(deleteDoc(doc(stranger, "users/owner-uid/conversations/conversation-1")));
    await assertFails(deleteDoc(doc(stranger, "users/owner-uid/conversations/conversation-1/messages/message-1")));
    await assertFails(deleteDoc(doc(stranger, "users/owner-uid/personal_signs/sign-1")));
    await assertSucceeds(updateDoc(doc(owner, "users/owner-uid/personal_signs/sign-1"), { name: "Updated own sign" }));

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
    await assertFails(setDoc(doc(owner, "sign_library/owner-forbidden"), {
      name: "Unauthorized public sign", is_published: true, language_code: "ISL",
    }));
    await assertFails(setDoc(doc(anonymous, "sign_library/anonymous-forbidden"), {
      name: "Anonymous public sign", is_published: true, language_code: "ISL",
    }));

    console.log("Firebase Firestore rules tests passed: account isolation, owner validation, message parent ownership, sign privacy, and published-only read-only library access.");
  } finally {
    await testEnv.cleanup();
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
