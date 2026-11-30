# Sign Talk AI — deployment runbook

This runbook is preparation only. It does not authorize or trigger a deployment. The live Netlify site, `production-deploy` branch, and existing Render Node.js service must remain unchanged until the owner explicitly approves the deployment step.

## 1. Pre-deployment checks

- Confirm the feature branch's latest GitHub Actions run is successful.
- Review the feature-branch diff against `production-deploy`; all changes must remain within this repository and the intended Sign Talk AI files.
- Confirm the separate Render Blueprint `sign-talk-ai-pocketbase` is selected. Never repurpose the existing Node.js Render service named `sign-talk-ai`.
- Confirm the owner understands that the Blueprint uses a paid Render Starter service and a 1 GB persistent disk. The service must not be created until deployment is explicitly approved.
- Keep Supabase data and the existing Netlify Blob gesture functions intact until exports/imports and end-to-end tests are complete.

## 2. Create the separate PocketBase service

After approval:

1. Open the Render Blueprint for this repository and select `feature/pocketbase-migration-audit` for the initial backend test.
2. Review the Blueprint before applying it. The Docker build verifies the pinned PocketBase archive's SHA-256 before extraction. It creates `sign-talk-ai-pocketbase`, a Docker web service in Singapore with a 1 GB persistent disk mounted at `/pb/pb_data`.
3. When Render requests `PB_ENCRYPTION_KEY`, provide a fresh random value of exactly 32 ASCII characters. Generate one locally with `openssl rand -hex 16`. Store it in Render's private environment settings and in a secure offline password manager/backup. Never commit it or paste it into chat.
4. Keep `POCKETBASE_ALLOWED_ORIGINS` restricted to `https://gesturetalk-ai.netlify.app` unless the frontend's verified domain changes.
5. Wait for Render's health check at `/api/health` to pass. Confirm the service has mounted the persistent disk before creating any real data.

The container starts PocketBase with `--encryptionEnv=PB_ENCRYPTION_KEY`; this encrypts sensitive application settings such as SMTP and S3 credentials. Losing the encryption key can make those settings unreadable. Do not rotate or replace it casually.

## 3. Secure the PocketBase administrator and mail

1. Open the PocketBase dashboard at the new service's `/_/` path and create the first superuser with a unique strong password.
2. Configure SMTP under **Settings → Mail settings**. Enter the SMTP provider credentials directly in the PocketBase dashboard; do not place credentials in source code, GitHub, or browser configuration.
3. Use PocketBase's auth-collection email templates for verification and password reset. Configure the links to return to the frontend using the parameters consumed by `auth.js`: verification uses `?type=verify&token=...`; reset uses `?type=reset&token=...`.
4. Send a test verification and password-reset email from the dashboard. Then complete both token flows from the real Netlify HTTPS domain.
5. Enable the built-in rate limiter under **Settings → Application** before public registration is opened.
6. Enable MFA for the PocketBase superuser after SMTP/OTP delivery works. Do not use the superuser account for normal customer testing.
7. Do not set a superuser IP allowlist unless the administrator has a stable IP and understands the recovery path; changing mobile/home IP addresses can lock out the administrator.

PocketBase recommends SMTP for reliable production delivery, a rate limiter, and additional superuser protection. See the official [production guidance](https://pocketbase.io/docs/going-to-production/).

## 4. Verify the backend before connecting the frontend

- Confirm all six collections and their API rules exist.
- Run the existing two-account access checks against the deployed service using a temporary test environment and superuser credentials held outside the repository.
- Verify that ordinary users cannot read or change another user's profile, preferences, conversations, messages, or personal signs.
- Verify that ordinary users cannot create or publish shared sign-library records.
- Create a test account, complete email verification, test resend verification for an unverified account, sign in, request a password reset, and complete the reset.
- Verify the persistent disk survives a service restart.

Do not use real customer data for these checks.

## 5. Backups and restore

- Configure PocketBase's built-in backups under **Settings → Backups** to a separate S3-compatible bucket, not only the Render disk.
- Keep backup storage credentials protected by PocketBase settings encryption.
- Create a backup, download or otherwise verify the resulting archive, and restore it to an isolated test instance before any production cutover.
- Keep a secure copy of `PB_ENCRYPTION_KEY`; an encrypted backup without the matching key may not restore its settings.
- Set a backup schedule and verify that it continues to run.

PocketBase documents local and S3-compatible backups and recommends a separate bucket for backups in its [backup and restore guidance](https://pocketbase.io/docs/going-to-production/#backup-and-restore).

## 6. Import and frontend cutover

- Export any required Supabase conversations and map ownership before importing. The existing Supabase project is currently inactive, so no export is assumed complete.
- Run `scripts/import-legacy-gestures.mjs` first in its default dry-run mode and review the planned import/skip/invalid counts. Only then rerun with `PB_IMPORT_DRY_RUN=false` and credentials supplied only through a secure runtime environment. Keep imported records unpublished until an ISL content owner reviews them; do not set `PB_IMPORT_PUBLISH=true` during the initial import.
- Confirm legacy recognition still works, then switch `includeLegacyGestures` to `false` only when the legacy dataset has been reviewed and replaced.
- Set `sign-talk-config.js` to `authProvider: "pocketbase"` and the verified PocketBase HTTPS URL only after backend checks pass.
- Test camera, gesture recognition/training, microphone permission, speech-to-text, speech output, personal signs, published sign cues, conversation save/list/rename/delete, and account isolation on desktop and mobile.
- Keep the old Supabase and Netlify Blob paths available until the replacement has passed these checks.

## 7. Production release

Only after the owner explicitly approves deployment:

1. Review and merge the prepared feature branch through the agreed release process.
2. Update the separate PocketBase Blueprint's source branch from `feature/pocketbase-migration-audit` to `production-deploy` and review/approve its planned code sync. Keep auto-sync disabled until the first production release is stable.
3. Update the Netlify production branch/deploy settings deliberately; do not change `production-deploy` beforehand.
4. Verify the live HTTPS site and all authentication/data flows.
5. Keep rollback instructions and the last verified backup available.
6. Remove or secure the legacy unauthenticated Netlify gesture-write function only after the new path is confirmed live.

**No deployment, paid resource creation, production-branch update, or live-site cutover is performed by this runbook itself.**
