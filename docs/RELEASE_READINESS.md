# Sign Talk AI — release readiness

## Selected architecture

- **Frontend hosting:** existing Netlify site.
- **Authentication and database:** Firebase Authentication + Cloud Firestore on the free **Spark** plan.
- **Sign-language scope:** ISL first, with ASL and BSL supported as explicit language choices. There is no universal sign language.
- **Privacy:** camera frames, microphone recordings, and raw audio are not stored. Text conversations and explicitly trained personal-sign landmark data are stored only when the signed-in user uses those features.

Do not add a billing account or upgrade Firebase to Blaze. No paid Render service or PocketBase deployment is part of the selected architecture.

## Current repository state

- Firebase client adapter, provider bridge, Firestore rules/indexes, and setup documentation are present on `feature/pocketbase-migration-audit`.
- The feature-branch configuration now selects Firebase Authentication and contains the Firebase Web App client configuration. A committed `.firebaserc` pins the CLI default alias to `signtalk-ai-d570c`; an automated test checks that this alias matches the browser project's ID and that Firebase CLI rules/index paths resolve to the reviewed files. This is a development-branch change only; the production branch and live Netlify site remain unchanged.
- The four required CI workflows were green on commit `80478e87e8d59ed91a9394cfc6904aaf60df0598`. Subsequent auth UI tests, Firebase project-target assertions, and documentation updates are being revalidated on the current feature-branch head; use the latest Actions run rather than relying on an older SHA.
- The dependency audit reports **zero known vulnerabilities**. The transitive `semver` dependency was pinned to patched version `7.8.6` in `package.json` and `package-lock.json` to address GHSA-rfgr-cjwv-66j6. This is a repository dependency check, not a guarantee against future advisories.
- CI validates the feature branch only. It does not prove real Firebase project configuration, email delivery, browser end-to-end flows, camera/microphone behavior, or production deployment readiness.
- Conversation persistence uses a single Firestore batch for the parent and up to 499 messages, with an 8 MiB serialized-payload guard. This avoids partial multi-message conversation saves on Firebase.
- Account-switch protections cover account settings writes, saved-conversation actions, personal-sign actions, transcript display, microphone recognition callbacks, personal-sign training, speech-to-sign personal-sign cue caching, the live sentence builder, and the legacy capture timer.
- The legacy formatter clears its active capture timer, captured signs, and history display on every account identity change (including account A → account B), not only sign-out. Delayed lookups and recognition callbacks from the previous account are invalidated; the speech-to-sign cue cache is keyed by account and sign language; personal-sign training cancels if the original account changes. These account-switch protections passed the current feature-branch quality workflow.
- Personal-sign capture stores wrist-relative landmark coordinates. Firebase and PocketBase client validation accept finite x/y values in the normalized range -1 to 1; Firestore Rules enforce the landmark/frame array shapes but do not independently inspect each coordinate.
- Gesture recognition stability resets when hand tracking is lost, preventing a stale detection from being accepted immediately when a hand reappears.
- The signer output and speaker transcript are editable text surfaces. Edited signer text can be spoken explicitly when speech output is enabled; saved conversation messages have individual speech-replay controls.
- Account settings include a JSON export of preferences, saved conversations and messages, and personal-sign samples. The Firebase export path reads all available pages in batches of 400 and cancels if the active account changes. Reads are not a transactional point-in-time snapshot; avoid editing account data during export.
- The published sign-library loader now prevents an older request from re-enabling controls while a newer account/language request is still loading; a dedicated regression test is included in `npm test`.
- A Netlify `_headers` file now adds baseline MIME-sniffing, clickjacking, referrer, camera/microphone permission, and HSTS protections. A strict Content Security Policy is intentionally deferred until inline handlers and all required third-party origins are inventoried and tested; do not claim CSP enforcement.
- Removed 1,476 tracked `node_modules` files (about 6.96 MB) from the feature branch and expanded `.gitignore` for environment files, Firebase Admin credentials, keys, and local emulator artifacts. Dependencies are restored with `npm ci`; `package-lock.json` is committed and pins the patched `semver` release.
- Authentication product decision: numeric email OTP is not required. Firebase Email/Password with a verification email link and Firebase's secure password-reset email link is the accepted flow. Do not describe either link as numeric OTP.
- Automated Firebase auth-adapter tests cover verification-email requests, reset-link requests, action-code confirmation, password mismatch rejection, and profile recovery. A separate auth-UI harness exercises signup validation, sign-in, reset-link routing/submission, explicit email-verification confirmation, and resend-verification wiring. These tests use simulated Firebase responses; they do **not** prove real inbox delivery or live Firebase/browser behavior.
- Repository tests and emulator checks do **not** prove that a real Firebase project, email delivery, browser end-to-end flows, camera, or microphone are configured and working.
- The Firebase project `signtalk-ai-d570c`, its Web App configuration, Email/Password Authentication, default Firestore database in `asia-south1`, and the Netlify authorized domain are configured. Email verification and password-reset templates still use Firebase's default sender/templates; action-handler behavior and real email delivery still require end-to-end testing. No legacy user data has been migrated, and no production cutover or deployment has occurred.
- The live Netlify site and `production-deploy` branch remain outside this feature-branch work.

## Required before real Firebase testing

1. Confirm the Firebase project remains on Spark and the existing Web App configuration still matches `sign-talk-config.js`.
2. Use a dedicated test inbox to complete real signup, click the verification email link, sign in, request a password-reset email, click its link, and set a new password. Verify both messages arrive at the exact requested address and that expired/reused links fail safely.
3. Confirm Email/Password Authentication, the `asia-south1` Firestore database, and `gesturetalk-ai.netlify.app` authorized domain remain enabled.
4. Configure and test the Firebase verification and password-reset email action handler as documented in `FIREBASE_SPARK_SETUP.md`; the current templates still use Firebase defaults.
5. In Firebase Console, inspect the currently published rules and compare them with `firestore.rules`; inspect Firestore indexes and compare them with `firestore.indexes.json`. The repository's emulator tests validate only the checked-in rules. The feature branch now pins the Firebase CLI target and tests that configuration, but no live rules/indexes read or deployment has been performed. Do not deploy until explicitly approved.
6. Run real profile/preferences, conversations, messages, personal-sign, and sign-library tests with two test accounts after the email-link flow succeeds.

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

## Remaining product acceptance blockers

1. **Authentication acceptance:** email/password, email-verification link, and password-reset email link are accepted; numeric email OTP is explicitly out of scope. Automated adapter and UI-flow tests pass; real signup, verification, sign-in, and password-reset delivery still need a dedicated inbox test.
2. **Real Firebase verification:** project, Web App config, Email/Password provider, Firestore database, and authorized domain are configured. The feature branch pins and tests the Firebase CLI target; published production rules/indexes, action-handler customization, and live email-delivery tests remain unverified.
3. **Account deletion:** a secure, confirmed account-deletion flow with recent-authentication checks and complete owner-data cascade is not implemented. Do not offer deletion until the full cascade and failure recovery are tested.
4. **Export scope:** Firebase JSON export now uses paginated reads for conversations, messages, and personal signs. It is not a transactional point-in-time snapshot, and legacy-provider export/migration reconciliation remains outstanding.
5. **Recognition quality:** the live recognizer remains a single-hand isolated-sign geometric matcher. Confidence/margin handling, robust temporal recognition, ambiguity confirmation, calibration, and signer-independent measured evaluation are not complete. Do not market it as an accurate continuous ISL translator.
6. **Real-device acceptance:** camera, microphone, MediaPipe, speech synthesis, editable text, and saved-conversation flows have not been manually verified on supported desktop and mobile browsers over HTTPS in this work session.
7. **Data migration and recovery:** Supabase/Netlify Blob inventory, export reconciliation, import, rollback, and backup/restore tests remain pending. Keep all legacy data intact.
8. **Accessibility:** semantic labels and status announcements exist, but keyboard-only, screen-reader, contrast, zoom, and reduced-motion acceptance is not complete.
9. **Current-head CI:** all four required workflows passed on `80478e87e8d59ed91a9394cfc6904aaf60df0598`. The dependency audit found zero vulnerabilities at the time of that run.
## Final verification before release

- Test authentication and account isolation with at least two real test accounts.
- Test camera permission, MediaPipe recognition, gesture training, microphone permission, speech recognition, speech output, and the complete conversation flow on desktop and mobile over HTTPS.
- Verify that saved conversations and personal signs can be listed, edited, and deleted by their owner only.
- Confirm no camera or microphone recordings are uploaded or retained.
- Confirm free-plan quotas and usage are understood; keep billing disabled.
- Review the final diff and CI results before merging.

## Deployment and production protection

**Deployment is not authorized by this checklist.** Ask the owner before merging to `production-deploy`, changing Netlify settings, changing production email templates, or deploying any live-site/backend change. Until that approval is explicitly given, continue only on `feature/pocketbase-migration-audit`.


## Account deletion and legacy-provider retirement

- Firebase account deletion is implemented in the browser adapter with current-password reauthentication before any destructive work.
- The deletion flow removes owned Firestore conversation messages before their parent conversations, then personal signs and the user profile, and deletes the Firebase Authentication user last.
- Published shared sign-library documents are deliberately retained.
- Cleanup is retryable: if Firestore cleanup fails, Firebase Authentication is not deleted, allowing the owner to sign in and retry. If Authentication deletion itself fails after data cleanup, the user may need to sign in again and contact support; no rollback of already deleted data is possible.
- The account settings UI requires the current password, the exact word DELETE, and a final browser confirmation. It is enabled only for the Firebase provider.
- Automated tests verify the destructive-operation ordering and confirmation gates. They are static safety checks, not an end-to-end test against a live Firebase account.
- Legacy Supabase is no longer the active account/database provider and its inactive project was not migrated. Legacy Supabase records and Netlify Blob gesture keys are not included in Firebase account deletion. The project owner has confirmed that legacy data is not needed; do not reconnect or import it. Retire/delete the inactive legacy project and its Blob store separately only after confirming no other app or deploy uses them.
- No production deployment or live account deletion has been performed.

- Firebase configuration now sets `includeLegacyGestures: false`, so Firebase accounts do not fetch legacy personal gesture records from Supabase-authenticated Netlify Blob functions. The shared published Firestore sign library and Firebase-owned personal signs remain available.

## Accessibility follow-up

- Added a consistent `:focus-visible` outline for links, buttons, inputs, selects, textareas, editable regions, and focusable elements.
- Added dedicated styling for the account-deletion danger zone.
- Frontend smoke tests now assert global keyboard-focus styling and reduced-motion support.
- Still requires manual keyboard-only, screen-reader, zoom/reflow, and real contrast verification in a browser. Static CSS checks do not establish WCAG conformance.

- Removed the Supabase JavaScript CDN and legacy `supabase-client.js` from the active Firebase page. The Firebase frontend no longer initializes the inactive Supabase project or requests legacy gesture data.

## Gesture recognition reliability work

- The recognizer now caches validated 21-point gesture templates (including invalid-template results) rather than parsing each template's JSON on every camera frame. This reduces repeated parsing work without changing the existing distance threshold or recognition labels.
- Added automated tests for repeat-frame cache reuse, malformed template rejection, and valid matching behavior.
- Accuracy calibration remains pending: the current recognizer is still a static 21-landmark geometric matcher. It does not yet use saved temporal movement frames for dynamic gesture recognition. Do not describe it as continuous fluent sign-language translation. Representative labelled ISL samples and real-device evaluation are required before changing thresholds or claiming accuracy improvements.


## Current acceptance status — supersedes older checklist statements above

- **Account deletion:** a Firebase-only reauthenticated deletion flow is implemented on this feature branch. It deletes owned nested messages, conversations, personal signs, the user profile, and then the Firebase Auth user. Published shared sign-library content is retained. Automated static tests are included; live account deletion has not been tested.
- **Legacy data:** the project owner confirmed old Supabase data is not needed. The active Firebase page no longer loads the legacy Supabase browser client, and Firebase gesture loading is configured to skip legacy Netlify Blob records. No old Supabase project or Blob data has been deleted from external services.
- **Accessibility:** global visible keyboard focus and reduced-motion support are covered by static smoke assertions. Manual keyboard-only, screen-reader, zoom/reflow, and contrast acceptance remain pending.
- **Gesture matcher:** static 21-landmark template JSON is cached between frames. Automated tests cover cache reuse and malformed samples. The matcher still uses a fixed distance threshold, has no calibrated confidence/margin model, and does not use captured temporal movement frames.
- **Device acceptance:** docs/DEVICE_AND_RECOGNITION_ACCEPTANCE.md now contains desktop/mobile camera, microphone, speech, privacy, accessibility, and test-result procedures. Automated static capability tests cover camera auth gating, mic user initiation, and the current matcher limitations. They cannot verify physical devices or browser permission behavior.
- **Recognition accuracy:** no measured accuracy claim is approved. A consented, reviewer-labelled, signer-independent ISL dataset and held-out device testing are required before calibrating thresholds or reporting precision/recall/F1.
- **CI:** use the latest GitHub Actions runs for the current feature-branch head. Older workflow success statements above are historical and must not be treated as current-head verification.
- **Deployment:** no production deployment, merge to production-deploy, live account deletion, or destructive legacy service cleanup has been performed.
