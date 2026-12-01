# Sign Talk AI — release readiness

## Selected architecture

- **Frontend hosting:** existing Netlify site.
- **Authentication and database:** Firebase Authentication + Cloud Firestore on the free **Spark** plan.
- **Sign-language scope:** ISL first, with ASL and BSL supported as explicit language choices. There is no universal sign language.
- **Privacy:** camera frames, microphone recordings, and raw audio are not stored. Text conversations and explicitly trained personal-sign landmark data are stored only when the signed-in user uses those features.

Do not add a billing account or upgrade Firebase to Blaze. No paid Render service or PocketBase deployment is part of the selected architecture.

## Current repository state

- Firebase client adapter, provider bridge, Firestore rules/indexes, and setup documentation are present on `feature/pocketbase-migration-audit`.
- The configuration intentionally remains on the existing Supabase provider with `firebaseConfig: null`. This prevents an incomplete Firebase setup from being activated.
- The frontend quality workflow and dependency-security workflow passed on source revision `a0654630bcefc6956372fbb9f71d7c24cd966960` (GitHub Actions runs `46700700234` and `46700700724`). The feature suite at that revision includes smoke checks plus executable auth, Firebase adapter, transcript isolation, speech-recognition isolation, and account-settings race tests. A later speech-to-sign visualizer cache-isolation regression test has now been added and is awaiting CI verification.
- The backend compatibility workflow passed on the same revision (run `46700700323`): PocketBase migration JavaScript syntax, pinned container build, migrated collection verification, and Firestore Emulator authorization tests all passed.
- The dedicated Firestore Emulator authorization workflow also passed (run `46700700571`). Its batch test verified creation of one conversation and 25 child messages atomically, including ownership checks for messages whose parent is created in the same batch.
- Conversation persistence uses a single Firestore batch for the parent and up to 499 messages, with an 8 MiB serialized-payload guard. This avoids partial multi-message conversation saves on Firebase.
- Account-switch protections cover account settings writes, saved-conversation actions, personal-sign actions, transcript display, microphone recognition callbacks, personal-sign training, and speech-to-sign personal-sign cue caching. A delayed lookup started for account A is discarded after switching to account B; the cue cache is keyed by both account and sign language. Old recognition callbacks are invalidated; training cancels if the original account changes.
- Personal-sign capture stores wrist-relative landmark coordinates. Firebase and PocketBase client validation accept finite x/y values in the normalized range -1 to 1; Firestore Rules enforce the landmark/frame array shapes but do not independently inspect each coordinate.
- Gesture recognition stability resets when hand tracking is lost, preventing a stale detection from being accepted immediately when a hand reappears.
- Firebase signup currently uses Email/Password authentication plus a verification link. It does **not** implement numeric email OTP. A verification link is not equivalent to a numeric OTP. If numeric OTP remains a non-negotiable master-plan requirement, do not switch the active provider to Firebase until the authentication architecture is explicitly resolved; keep the existing Supabase OTP path intact in the meantime.
- Repository tests and emulator checks do **not** prove that a real Firebase project, email delivery, browser end-to-end flows, camera, or microphone are configured and working.
- No Firebase project has been connected, no legacy user data has been migrated, and no production cutover or deployment has occurred.
- The live Netlify site and `production-deploy` branch remain outside this feature-branch work.

## Required before real Firebase testing

1. Create a Firebase project and Web App while keeping the project on Spark.
2. Enable Email/Password Authentication and add the existing Netlify domain to Authorized domains.
3. Create Firestore in a suitable region.
4. Configure the Firebase verification and password-reset email templates to use the app's action handler, following `FIREBASE_SPARK_SETUP.md`.
5. Supply the **public Firebase Web App configuration** (not a service-account JSON or private key).
6. Configure the Firebase CLI against that exact project and deploy only the reviewed Firestore rules and indexes.
7. Enable Firebase on the feature branch and run real signup, email verification, sign-in, password reset, profile/preferences, conversations, messages, personal-sign, and sign-library tests.

## Legacy gesture endpoint security

- The legacy Netlify gesture writer verifies Supabase access tokens server-side and stores new samples under the verified user's private Blob key. It is a compatibility path for the Supabase provider, not the selected Firebase data path.
- The Firebase provider stores personal signs in owner-scoped Firestore collections; it does not call the legacy write endpoint.
- If the Supabase compatibility path is retained in a deployment, configure Netlify Function variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Do not use a service-role key.
- The legacy shared read endpoint remains available for existing seed samples. Review the audit and test account isolation before retaining the compatibility path: `docs/LEGACY_GESTURE_ENDPOINT_AUDIT.md`.

## Data migration still pending

- Export and verify any required existing Supabase user/conversation data before changing or retiring that source.
- Review and migrate the existing Netlify Blobs gesture library. Imported signs must remain unpublished until reviewed by an ISL content owner.
- Keep the existing Supabase and Netlify gesture-library paths intact until the replacement data is verified and the migration is explicitly approved.
- Do not claim existing customer data has been migrated; it has not.

## Final verification before release

- Test authentication and account isolation with at least two real test accounts.
- Test camera permission, MediaPipe recognition, gesture training, microphone permission, speech recognition, speech output, and the complete conversation flow on desktop and mobile over HTTPS.
- Verify that saved conversations and personal signs can be listed, edited, and deleted by their owner only.
- Confirm no camera or microphone recordings are uploaded or retained.
- Confirm free-plan quotas and usage are understood; keep billing disabled.
- Review the final diff and CI results before merging.

## Deployment and production protection

**Deployment is not authorized by this checklist.** Ask the owner before merging to `production-deploy`, changing Netlify settings, changing production email templates, or deploying any live-site/backend change. Until that approval is explicitly given, continue only on `feature/pocketbase-migration-audit`.
