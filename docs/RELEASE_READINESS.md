# Sign Talk AI — release readiness

## Selected architecture

- **Frontend hosting:** existing Netlify site.
- **Authentication and database:** Firebase Authentication + Cloud Firestore on the free **Spark** plan.
- **Sign-language scope:** ISL first, with ASL and BSL supported as explicit language choices. There is no universal sign language.
- **Privacy:** camera frames, microphone recordings, and raw audio are not stored. Text conversations and explicitly trained personal-sign landmark data are stored only when the signed-in user uses those features.

Do not add a billing account or upgrade Firebase to Blaze. No paid Render service or PocketBase deployment is part of the selected architecture.

## Current repository state

- Firebase client adapter, provider bridge, Firestore rules/indexes, and setup documentation are present on `feature/pocketbase-migration-audit`.
- The feature-branch configuration now selects Firebase Authentication and contains the Firebase Web App client configuration. This is a development-branch change only; the production branch and live Netlify site remain unchanged.
- Current-head CI is green on commit `d353a3633322bda0935380dd909d7cf01153acc9`: Feature branch quality checks (run `50809754074`), dependency security checks (run `50809754067`), Firestore emulator authorization tests (run `50809757459`), and backend compatibility checks (run `50809754145`) all completed successfully.
- The dependency audit reports **zero known vulnerabilities**. The transitive `semver` dependency was pinned to patched version `7.8.6` in `package.json` and `package-lock.json` to address GHSA-rfgr-cjwv-66j6. This is a repository dependency check, not a guarantee against future advisories.
- CI validates the feature branch only. It does not prove real Firebase project configuration, email delivery, browser end-to-end flows, camera/microphone behavior, or production deployment readiness.
- Conversation persistence uses a single Firestore batch for the parent and up to 499 messages, with an 8 MiB serialized-payload guard. This avoids partial multi-message conversation saves on Firebase.
- Account-switch protections cover account settings writes, saved-conversation actions, personal-sign actions, transcript display, microphone recognition callbacks, personal-sign training, speech-to-sign personal-sign cue caching, the live sentence builder, and the legacy capture timer.
- The legacy formatter now clears its active capture timer, captured signs, and history display on every account identity change (including account A → account B), not only sign-out. A CI run on the preceding commit exposed this missing behavior through the frontend smoke assertion; the fix is committed after that run and still needs a fresh run on the current head. A delayed lookup started for account A is discarded after switching to account B; the cue cache is keyed by both account and sign language. Old recognition callbacks are invalidated; training cancels if the original account changes. These newest changes are not yet covered by a green CI run.
- Personal-sign capture stores wrist-relative landmark coordinates. Firebase and PocketBase client validation accept finite x/y values in the normalized range -1 to 1; Firestore Rules enforce the landmark/frame array shapes but do not independently inspect each coordinate.
- Gesture recognition stability resets when hand tracking is lost, preventing a stale detection from being accepted immediately when a hand reappears.
- The signer output and speaker transcript are editable text surfaces. Edited signer text can be spoken explicitly when speech output is enabled; saved conversation messages have individual speech-replay controls.
- Account settings include a JSON export of preferences, saved conversations and messages, and personal-sign samples. Current adapter limits apply: up to 100 conversations, 500 messages per conversation, and 300 personal signs. The export cancels if the active account changes during collection.
- The published sign-library loader now prevents an older request from re-enabling controls while a newer account/language request is still loading; a dedicated regression test is included in `npm test`.
- A Netlify `_headers` file now adds baseline MIME-sniffing, clickjacking, referrer, camera/microphone permission, and HSTS protections. A strict Content Security Policy is intentionally deferred until inline handlers and all required third-party origins are inventoried and tested; do not claim CSP enforcement.
- Removed 1,476 tracked `node_modules` files (about 6.96 MB) from the feature branch and expanded `.gitignore` for environment files, Firebase Admin credentials, keys, and local emulator artifacts. Dependencies are restored with `npm ci`; `package-lock.json` is committed and pins the patched `semver` release.
- Firebase signup currently uses Email/Password authentication plus a verification link. It does **not** implement numeric email OTP. A verification link is not equivalent to a numeric OTP. The current Supabase-facing auth UI also uses email/password; numeric OTP is not present in the current branch's login flow. If numeric OTP remains a non-negotiable requirement, it must be implemented and tested or replaced only after explicit product-owner approval.
- Repository tests and emulator checks do **not** prove that a real Firebase project, email delivery, browser end-to-end flows, camera, or microphone are configured and working.
- The Firebase project `signtalk-ai-d570c`, its Web App configuration, Email/Password Authentication, default Firestore database in `asia-south1`, and the Netlify authorized domain are configured. Email verification and password-reset templates still use Firebase's default sender/templates; action-handler customization and real email delivery have not been verified. No legacy user data has been migrated, and no production cutover or deployment has occurred.
- The live Netlify site and `production-deploy` branch remain outside this feature-branch work.

## Required before real Firebase testing

1. Confirm the Firebase project remains on Spark and the existing Web App configuration still matches `sign-talk-config.js`.
2. Confirm Email/Password Authentication, the `asia-south1` Firestore database, and `gesturetalk-ai.netlify.app` authorized domain remain enabled.
3. Configure and test the Firebase verification and password-reset email action handler as documented in `FIREBASE_SPARK_SETUP.md`; the current templates still use Firebase defaults.
4. Configure Firebase CLI against `signtalk-ai-d570c` and compare the deployed rules/indexes with the reviewed repository files before any deployment.
5. Run real signup, email verification, sign-in, password reset, profile/preferences, conversations, messages, personal-sign, and sign-library tests with two test accounts.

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

1. **Authentication requirement:** the Firebase adapter uses email/password plus a verification link, not numeric email OTP. The current Supabase-facing login form also uses email/password; do not claim numeric OTP is implemented. This needs a deliberate architecture decision before provider cutover.
2. **Real Firebase verification:** project, Web App config, Email/Password provider, Firestore database, and authorized domain are configured. Production rules/indexes deployment, action-handler customization, and live email-delivery tests remain unverified.
3. **Account deletion:** a secure, confirmed account-deletion flow with recent-authentication checks and complete owner-data cascade is not implemented. Do not offer deletion until the full cascade and failure recovery are tested.
4. **Export scope:** JSON export is implemented, but currently bounded by adapter limits (100 conversations, 500 messages per conversation, 300 personal signs); pagination and a full-account completeness proof remain outstanding.
5. **Recognition quality:** the live recognizer remains a single-hand isolated-sign geometric matcher. Confidence/margin handling, robust temporal recognition, ambiguity confirmation, calibration, and signer-independent measured evaluation are not complete. Do not market it as an accurate continuous ISL translator.
6. **Real-device acceptance:** camera, microphone, MediaPipe, speech synthesis, editable text, and saved-conversation flows have not been manually verified on supported desktop and mobile browsers over HTTPS in this work session.
7. **Data migration and recovery:** Supabase/Netlify Blob inventory, export reconciliation, import, rollback, and backup/restore tests remain pending. Keep all legacy data intact.
8. **Accessibility:** semantic labels and status announcements exist, but keyboard-only, screen-reader, contrast, zoom, and reduced-motion acceptance is not complete.
9. **Current-head CI:** all four required workflows passed on `d353a3633322bda0935380dd909d7cf01153acc9`. The dependency audit found zero vulnerabilities at the time of that run.
## Final verification before release

- Test authentication and account isolation with at least two real test accounts.
- Test camera permission, MediaPipe recognition, gesture training, microphone permission, speech recognition, speech output, and the complete conversation flow on desktop and mobile over HTTPS.
- Verify that saved conversations and personal signs can be listed, edited, and deleted by their owner only.
- Confirm no camera or microphone recordings are uploaded or retained.
- Confirm free-plan quotas and usage are understood; keep billing disabled.
- Review the final diff and CI results before merging.

## Deployment and production protection

**Deployment is not authorized by this checklist.** Ask the owner before merging to `production-deploy`, changing Netlify settings, changing production email templates, or deploying any live-site/backend change. Until that approval is explicitly given, continue only on `feature/pocketbase-migration-audit`.
