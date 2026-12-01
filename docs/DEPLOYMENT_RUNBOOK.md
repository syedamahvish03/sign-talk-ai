# Sign Talk AI — free Firebase deployment runbook

This runbook is preparation only. It does not authorize or trigger a deployment. The live Netlify site, `production-deploy` branch, and existing Supabase/Netlify Blob data must remain unchanged until the owner explicitly approves the final deployment and cutover.

## Selected architecture

- Frontend hosting: existing Netlify site.
- Authentication: Firebase Authentication (email/password).
- Database: Cloud Firestore.
- Firebase plan: **Spark (free)** only. Do not add a billing account or upgrade to Blaze.
- Camera and hand-landmark processing: browser-local MediaPipe.
- Microphone recognition: browser Web Speech API; microphone recordings are not uploaded or saved by the app.

## 1. Create the Firebase project

Follow [FIREBASE_SPARK_SETUP.md](FIREBASE_SPARK_SETUP.md):

1. Create the Firebase project and add a Web App.
2. Enable Email/Password Authentication.
3. Add the Netlify domain to Firebase Authentication's authorized domains.
4. Create Firestore in a suitable region. Firestore location cannot be changed later.
5. Deploy `firestore.rules` and `firestore.indexes.json` using Firebase CLI.
6. Keep the Firebase project on Spark; do not add billing.

## 2. Add the public web configuration

- Copy the Web App config object into `sign-talk-config.js` on the feature branch.
- Set `authProvider: "firebase"`.
- Do not put service-account JSON, Admin SDK credentials, or private keys in frontend files.
- Do not change the current `authProvider: "supabase"` value until the Firebase project is created and tested.

## 3. Validate Firebase services before connecting customer traffic

Use a local development server or a private Netlify Deploy Preview only after explicitly approving that preview action. Test:

- Email/password signup and verification email delivery.
- Login gate for unverified accounts and resend-verification behavior.
- Password reset.
- Account profile and ISL/ASL/BSL preference persistence.
- Saving, listing, renaming, opening, and deleting conversations.
- Saving, listing, activating/deactivating, and deleting personal sign samples.
- Published-only sign-library access.
- Two-account isolation for profiles, conversations, messages, preferences, and personal signs.
- Camera permission, MediaPipe tracking, gesture matching, sentence building, and SpeechSynthesis.
- Microphone permission, speech recognition, transcript editing/clearing, and explicit transcript saving.
- Desktop and mobile browser behavior over HTTPS.

GitHub Actions runs frontend smoke checks and starts the Firestore Emulator to execute `scripts/firebase-rules-test.cjs` through `.github/workflows/pocketbase-backend-checks.yml`. The emulator suite checks account ownership, cross-account reads/deletes, owner-ID tampering, orphan-message denial, and published-only read-only sign-library access. Confirm the latest workflow run is successful; emulator tests do not replace live Firebase email delivery or browser end-to-end testing.

## 4. Preserve and migrate existing data

- Do not delete, pause, or overwrite the old Supabase project or its data.
- The former Supabase project was previously reported as paused due to the free-project limit; confirm its current status before attempting export. No export or migration is assumed complete.
- Export any required conversations and messages before retiring Supabase. Preserve original ownership and timestamps; do not assign orphaned records to a guessed user.
- Preserve the existing Netlify Blob gesture library until its contents are backed up and reviewed.
- Legacy shared gestures must not automatically become any one user's private signs. Review them with an ISL content owner before publishing them in Firestore.
- The legacy Netlify write path has been hardened to require server-verified Supabase bearer tokens and store samples per user. It is retained only for compatibility; Firebase personal-sign writes use Firestore. Keep the legacy Blob seed data until its backup, review, and migration are verified.

## 5. Backups, quotas, and privacy

- Keep Firebase on Spark and monitor usage against the free quotas. Do not enable billing as an automatic fallback.
- Store only conversation text and normalized hand-landmark samples when the user explicitly chooses to save them.
- Do not upload raw camera frames or microphone recordings.
- Export essential Firestore data periodically to a secure location. Firebase's free Firestore plan does not include every managed backup feature; do not assume scheduled managed backups are available on Spark.
- Restrict access to backup exports and test that they can be read before relying on them.

## 6. Final Netlify deployment and cutover

Only after the owner explicitly approves deployment:

1. Review the feature-branch changes and confirm the latest GitHub Actions run passes.
2. Verify Firebase project configuration, published Firestore rules/indexes, authentication emails, and end-to-end tests.
3. Review the final branch diff and prepare a rollback plan.
4. Ask the owner for final deployment approval.
5. Only after approval, merge/release the feature branch through the agreed process and update Netlify's production branch/deploy settings deliberately.
6. Verify the live site and all account, camera, speech, conversation, and personal-sign flows.
7. Keep the previous provider and legacy gesture data available until the new live release is stable.

**No production deployment, production-branch update, Firebase billing upgrade, or live-site cutover is performed by this runbook itself.**
