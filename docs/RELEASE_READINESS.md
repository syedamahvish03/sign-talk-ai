# Sign Talk AI — release readiness

## Active free-backend decision (December 2026)

The selected backend is **Firebase Authentication + Cloud Firestore on the free Spark plan**, with the existing frontend hosted on Netlify. The Render/PocketBase deployment checklist below is retained only as historical compatibility documentation; it is **not** the selected route and must not be followed for this release.

- Firebase adapter, provider bridge, Firestore rules/indexes, and setup guide are prepared on the feature branch.
- The frontend still defaults to Supabase; Firebase remains deliberately disabled until the Firebase project is created and its web app configuration is supplied.
- GitHub Actions runs the frontend smoke suite and starts the Firestore Emulator through `pocketbase-backend-checks.yml` on feature-branch pushes and pull requests targeting `production-deploy`. `scripts/firebase-rules-test.cjs` verifies owner/stranger/anonymous access, private conversation/message/personal-sign reads, owner-ID tampering denial, orphan-message denial, and published-only read-only sign-library access. The latest Firestore Emulator suite, frontend smoke checks, PocketBase migration validation, and read-only dependency audit all completed successfully on feature commit `693942a1` (December 1, 2026). These are automated checks only; real Firebase email delivery, browser end-to-end behavior, and live-project configuration remain unverified.
- No Firebase project has been connected, no user data has been migrated, and no production cutover or deployment has occurred.
- Keep Firebase on Spark. Do not add a billing account or upgrade to Blaze.
- Before deployment, complete Firebase project setup, publish the rules/indexes, test signup/email verification/password recovery, validate the camera/speech flows, and verify legacy gesture migration. Ask the owner before any deployment or live-site change.

The checklist below documents the earlier PocketBase path only. Its paid Render steps are not required for the chosen free Firebase architecture.

---

This checklist is intentionally separate from the implementation work. The PocketBase migration is prepared on `feature/pocketbase-migration-audit`; production remains on `production-deploy`.

## Historical PocketBase implementation checks (not the selected Firebase backend)

- PocketBase Docker image builds from the pinned v0.40.6 binary and verifies its SHA-256 before extraction.
- All six collections and their access rules are created by the migration.
- CI starts PocketBase, applies migrations, checks the schema, and exercises two-account isolation.
- CI covers public signup, the verified-email sign-in gate, profile self-update, cross-user conversation/message/personal-sign/preference isolation, owner CRUD, protected sign-library writes, conversation-message cascade deletion, and published-only sign-library visibility.
- Frontend smoke checks validate script order, unique element IDs, local script assets, labelled form controls, explicit button types, keyboard-accessible modal behavior, privacy-safe logging, account settings, speech controls, saved conversations, personal signs, and sign-library UI.
- Camera frames, microphone recordings, and raw audio are not stored. When a user explicitly trains a personal sign, normalized hand-landmark coordinates and short movement samples are saved to that user's private collection; the UI discloses this and distinguishes the shared legacy mode.

## Historical PocketBase deployment checklist (not applicable to the selected Firebase Spark route)

1. **Deployment approval and cost:** the Render Blueprint uses a paid Starter web service and a 1 GB persistent disk. Do not create the service or incur charges until the user explicitly approves deployment.
2. **PocketBase setup:** create the separate PocketBase service from this Blueprint. Do not repurpose the existing Node.js `sign-talk-ai` Render service.
3. **Secrets and mail:** provide a private random `PB_ENCRYPTION_KEY` secret (exactly 32 ASCII characters), create a strong PocketBase superuser, configure SMTP, enable the built-in rate limiter, enable superuser MFA after email delivery works, and test verification/password-reset emails with the real Netlify frontend redirect URL.
4. **Frontend cutover:** set `sign-talk-config.js` to `authProvider: "pocketbase"` and the deployed HTTPS PocketBase URL only after the service and authentication flows are verified. Keep `POCKETBASE_ALLOWED_ORIGINS` restricted to the live Netlify origin; update it deliberately if the frontend domain changes.
5. **Data migration:** export/backup any required Supabase conversations before retiring that source. The former Supabase project was paused and its data has not been migrated by this branch.
6. **Legacy signs:** run `scripts/import-legacy-gestures.mjs` against the existing Netlify Blob endpoint after PocketBase is available. Imported records are unpublished; review them with an ISL content owner before publication, then set `includeLegacyGestures: false` in the frontend config.
7. **Legacy write protection:** keep the existing Netlify gesture functions until cutover is verified; then remove or secure the unauthenticated legacy write path as part of the approved frontend migration.
8. **End-to-end verification:** test signup, email verification, login, password reset, camera permissions, gesture recognition/training, microphone permissions, speech output, sign cues, saved conversations, delete actions, and account isolation on desktop and mobile over HTTPS.
9. **Backups and restore:** configure scheduled PocketBase backups to a separate S3-compatible destination, verify a backup completes, and perform a restore test before storing real customer conversations or personal signs. Back up the encryption key securely too; the Render persistent disk is not itself an offsite backup.
10. **Production switch:** only after approval, merge/release the feature branch, update the PocketBase Blueprint source branch to `production-deploy` through a reviewed manual sync, and update the Netlify production branch/deploy configuration. Do not alter `production-deploy` before approval.

## Current release state

- Feature branch implementation: active.
- CI: frontend smoke checks, Firestore Emulator security-rule tests (including profile/preference validation and account isolation), PocketBase migration validation, and the read-only dependency audit all passed on feature commit `cea8c9e5` (December 1, 2026).
- No Firebase or PocketBase backend service has been deployed; the selected Firebase Spark architecture does not require a paid Render service.
- Netlify production site and production branch: unchanged.
- Firebase frontend provider: deliberately remains disabled until the Firebase Spark project and Web App configuration are supplied and verified.
- PocketBase: retained only as a compatibility/migration test path; it is not the selected backend and no paid Render service is part of the chosen architecture.
- Supabase conversation export and legacy gesture import: not yet run.
- SMTP and sign-language dataset curation: not yet configured.



## Runtime upgrade note

The current runtime is pinned to PocketBase v0.40.6, the last binary release available from the former GitHub release host and the newest one verified by this repository's CI. Newer PocketBase releases have moved to a new maintainer-hosted distribution; verify the exact binary URL and published checksum before upgrading the pin.


PocketBase is still pre-v1.0.0; its official documentation warns that full backward compatibility is not guaranteed and that it is not recommended for production-critical applications unless operators accept manual migration work. Review release notes and test backups/migrations before every upgrade.
