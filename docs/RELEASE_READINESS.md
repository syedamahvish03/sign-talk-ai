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
- The feature-branch frontend suite now includes an executable Firebase auth-adapter recovery test. It verifies that account creation still sends the verification email when a Firestore profile write fails, and that a verified sign-in repairs the missing profile. The latest frontend and dependency workflows passed on commit `ff9c6db4215d072767437e86a467aa17e486cc05`.
- Firebase signup uses Email/Password authentication plus a verification link. It does **not** implement numeric email OTP. A verification link is not equivalent to a numeric OTP. If numeric OTP remains a non-negotiable master-plan requirement, do not switch the active provider to Firebase until the authentication architecture is explicitly resolved; keep the existing Supabase OTP path intact in the meantime.
- Firestore rules bound personal-sign landmark arrays to 21 points and movement frames to 2–60. The client adapter validates every point's finite normalized x/y coordinates; Firestore Rules do not independently inspect each coordinate.
- Firestore Emulator authorization and backend compatibility workflows are running against the latest feature-branch commit. Treat them as unverified until their exact runs finish successfully.
- Repository tests do **not** prove that a real Firebase project, email delivery, or browser end-to-end flows are configured.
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

- The legacy Netlify gesture writer now verifies Supabase access tokens server-side and stores new samples under the verified user's private Blob key. It is a compatibility path for the Supabase provider, not the selected Firebase data path.
- The Firebase provider stores personal signs in owner-scoped Firestore collections; it does not call the legacy write endpoint.
- If the Supabase compatibility path is retained in a deployment, configure Netlify Function variables `SUPABASE_URL` and `SUPABASE_PUBLISHABLE_KEY`. Do not use a service-role key.
- The legacy shared read endpoint remains available for existing seed samples. Review the audit and test account isolation before retaining the compatibility path: `docs/LEGACY_GESTURE_ENDPOINT_AUDIT.md`.

## Data migration still pending

- Export and verify any required existing Supabase user/conversation data before changing or retiring that source.
- Review and migrate the existing Netlify Blobs gesture library. Imported signs must remain unpublished until reviewed by an ISL content owner.
- Keep the existing Supabase and Netlify gesture-library paths intact until the replacement data is verified and the migration is explicitly approved.
- Do not claim existing customer data has been migrated; it has not.

## Final verification before release

- Test authentication and account isolation with at least two test accounts.
- Test camera permission, MediaPipe recognition, gesture training, microphone permission, speech recognition, speech output, and the complete conversation flow on desktop and mobile over HTTPS.
- Verify that saved conversations and personal signs can be listed, edited, and deleted by their owner only.
- Confirm no camera or microphone recordings are uploaded or retained.
- Confirm free-plan quotas and usage are understood; keep billing disabled.
- Review the final diff and CI results before merging.

## Deployment and production protection

**Deployment is not authorized by this checklist.** Ask the owner before merging to `production-deploy`, changing Netlify settings, changing production email templates, or deploying any live-site/backend change. Until that approval is explicitly given, continue only on `feature/pocketbase-migration-audit`.
