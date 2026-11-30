# PocketBase backend (migration in progress)

This backend is being introduced alongside the existing Netlify frontend. The container and CI tests are pinned to PocketBase v0.40.6. This is the last PocketBase binary release available from the former GitHub release host and the latest binary verified by this repository's CI. Newer PocketBase releases have moved to the maintainer's new distribution host; do not change the pin until the exact new binary URL and checksum can be verified in CI. Review upstream release notes and rerun migrations and security tests before changing the pin. The existing Supabase and Netlify gesture paths are intentionally left in place until the replacement has been deployed and tested.

## Files

- `pocketbase-client.js` provides an isolated browser adapter for email/password and six-digit email OTP auth, email verification and password recovery, profile updates, per-user preferences, conversation lifecycle and messages, personal-sign create/update/delete, and published sign-library reads. The PocketBase SDK, `sign-talk-config.js`, and adapter are loaded by `index.html` in dependency order. The adapter remains dormant until the config selects PocketBase and supplies its URL; the existing Supabase login remains active until the PocketBase service and email delivery are verified.
- `Dockerfile` downloads a pinned PocketBase release (v0.40.6) and runs it on Render's assigned `PORT`.
- `render.yaml` describes a Render Docker web service with a persistent disk mounted at `/pb/pb_data`.
- `pb_migrations/` contains versioned schema migrations. PocketBase applies unapplied migrations when the server starts.
- `scripts/pocketbase-smoke-test.sh` starts the built container, waits for the health endpoint, creates a temporary CI-only superuser, and verifies all six application collections exist.
- `scripts/pocketbase-schema-assert.js` checks required fields, authentication configuration, owner-only access rules, parent-conversation ownership checks, and published-only sign-library reads.
- `pb_data/` is runtime database, uploaded-file, and settings storage. It is ignored by Git and must live on the persistent disk.

## Collections created by the initial migration

| Collection | Purpose | Access |
| --- | --- | --- |
| `app_users` | Auth accounts, display name, sign-language preference | User can access only their own auth record; sign-in requires verified email |
| `user_preferences` | Per-user settings | Owner only |
| `conversations` | Conversation/session metadata | Owner only |
| `conversation_messages` | Conversation messages | Owner only; message and parent conversation must belong to the same user |
| `personal_signs` | User-trained signs and 21-point landmark JSON | Owner only |
| `sign_library` | Curated shared sign library | Public read of published entries; writes reserved for PocketBase superusers |

PocketBase superusers bypass collection API rules and are for backend maintenance only. Never place a superuser credential or token in frontend code.

## Render deployment notes

1. Create the service from this repository and select the `feature/pocketbase-migration-audit` branch for initial testing.
2. Review the Blueprint before applying it. It specifies the paid `starter` web-service plan and a 1 GB persistent disk; it is not a free, durable deployment.
3. Confirm the disk is mounted at exactly `/pb/pb_data`. PocketBase database files and uploads must stay under this mount.
4. After first deploy, create the first PocketBase superuser using the PocketBase installer/dashboard flow, then secure the account with a strong unique password and MFA where available.
5. Configure SMTP in PocketBase settings before relying on email verification, OTP email, or password-reset email.
6. Verify `/api/health`, the admin dashboard, and the collection schema before connecting the frontend.

Do not deploy this Blueprint against production until the schema has been tested on a separate service and a backup/restore procedure has been verified. Render persistent disks are single-instance storage and deployments can briefly interrupt service.

## Authentication notes

The `app_users` collection enables email/password authentication and six-digit PocketBase email OTP authentication. The collection's auth rule requires verified accounts. Email OTP is a sign-in method; it is not the same operation as resetting a forgotten password. PocketBase's built-in password-reset flow uses a reset token sent by email. If the product requires a six-digit code specifically for password recovery, that needs a separately designed and security-tested recovery flow; do not reuse login OTP as a password-reset token.

## Frontend adapter and cutover

The adapter exposes `requestPasswordReset` and `confirmPasswordReset` using PocketBase's dedicated reset-token flow; the login OTP is not reused for password recovery. It also exposes profile, preference, conversation lifecycle, and personal-sign management methods. Preference and record access remains enforced by PocketBase collection rules, not by client-side checks alone. The adapter expects the official PocketBase UMD SDK to be loaded as `window.PocketBase` and a secure URL in `window.SIGNTALK_CONFIG.pocketbaseUrl`. The current production page does not load this adapter or SDK. During the later cutover, pin the official `pocketbase` npm package/CDN version, provide the service URL through a public frontend config file (the API URL is not a secret), then replace the Supabase auth client and verify every existing form ID and camera workflow. Never put a PocketBase superuser credential in browser code. The adapter stores only text and 21-point landmarks; it does not upload camera or microphone recordings.

## Data migration and cutover

No existing Supabase records are deleted or migrated by these schema files. Before cutover:

- Export and back up existing Supabase data if it is still accessible.
- Decide how to map existing user IDs and conversation records.
- Import data with explicit ownership mapping and validate counts.
- Keep the existing Netlify gesture library working until per-user personal-sign storage and the curated public library are verified.
- Switch the frontend auth/data clients only after end-to-end tests pass.

## Current limitations

PocketBase documentation currently warns that it is pre-v1.0 and backward compatibility is not guaranteed. Pin the runtime version, review release notes before upgrades, and test migrations against a backup before updating production.


## Automated access-isolation checks

The CI smoke test now creates two temporary verified test accounts using a temporary PocketBase superuser token. It verifies that the second account cannot read, update, or delete the first account's conversation; cannot read its messages or attach messages to that conversation; cannot read or modify its personal signs or preferences; and cannot update its profile. It also verifies normal owner updates, prevents regular accounts from writing to the shared sign library, and confirms deleting a conversation cascades to its messages. Public sign-library listing contains only published records. These checks run against the temporary PocketBase container in GitHub Actions and do not create accounts in a live environment.


## Frontend auth integration status

The existing login and signup UI now supports a backend-provider switch through `sign-talk-config.js`. It remains set to `authProvider: "supabase"` while the PocketBase service and email delivery are not yet deployed. The PocketBase UMD SDK is pinned in the page to `pocketbase@0.29.0`, and the adapter is loaded without initializing a network connection unless PocketBase is selected. Once the new PocketBase service is deployed and its HTTPS URL and email verification delivery are verified, the config can be switched to `authProvider: "pocketbase"` and the public service URL. The current live frontend is not changed by these feature-branch edits.


## Gesture training compatibility

When PocketBase is selected, the existing camera and 21-landmark recognition pipeline loads published sign-library entries and the signed-in user's active personal signs, mapping them into the legacy recognition data shape. The legacy Netlify Blob library remains read-only as a compatibility source during migration. New training samples are saved to the authenticated user's `personal_signs` collection instead of the shared Netlify Blob store. Signing out reloads the shared and published libraries so one account's personal signs are not retained in the active recognition list. The original Netlify save path remains active while the Supabase provider is selected.


## Two-way communication and explicit transcript saving

The current camera/MediaPipe recognition flow remains in place. A browser speech-recognition panel now provides the reverse direction (speaker to readable text), with English (India), Hindi, Urdu, and English (US) choices, start/stop controls, a live transcript, and clear-text control. Microphone access starts only after the user presses Start; this application does not record or upload raw microphone audio. Browser speech recognition may be processed by the browser's own speech service.

Conversation text remains in the current page session unless the user explicitly chooses Save transcript or Save conversation. When PocketBase is enabled and the user is signed in, the save action creates an owner-scoped conversation and stores text messages with sender and language metadata. The feature branch keeps PocketBase disabled in the public config until the service is deployed and verified.


## Saved conversation UI

The app now has a saved-conversation browser in the sidebar. It lists only the signed-in user's conversations and loads their text messages on selection. Saving remains an explicit action from the speech transcript panel or the conversation-history panel. The list refreshes after a save and on account changes. Message content is rendered with text nodes rather than HTML injection.


## Account preferences

The frontend includes a staged account-preferences panel for the user's display identity and sign-language choice (ISL, ASL, or BSL). The selected sign language is stored on the PocketBase auth record; the speech-recognition locale is stored separately in `user_preferences.preferred_language`. Locale values retain BCP-47 casing (for example `en-IN`) so they match the browser speech-recognition language selector. These controls activate when PocketBase is selected and a user is authenticated.


## Speech-to-sign visual references

When the signed-in user's selected sign language has published or personal sign records with 21 landmarks, the speech panel matches recognized words and short phrases to those records and draws static hand-pose references. Personal signs are preferred for the account, and the cache refreshes after new training. This is intentionally labeled as a static cue system, not full sign-language translation: natural sign languages also use movement, orientation, facial expression, body position, and grammar that a single static hand pose cannot represent. A curated, reviewed sign dataset and temporal sign-animation format are still required for complete reverse-direction sign output.


## Email verification and password recovery

The authentication screen includes request-reset and confirm-reset forms, and reads PocketBase email action tokens from `?type=verify&token=...` or `?type=reset&token=...`. Before production use, configure PocketBase's verification and password-reset email templates to redirect to the deployed frontend with those query parameters, configure a real SMTP provider, and test both links end-to-end. Do not claim email verification or password recovery is production-ready until the deployed SMTP delivery and token round trips pass.


## Legacy gesture import (prepared, not yet run)

`scripts/import-legacy-gestures.mjs` imports the old Netlify Blob gesture list into PocketBase's shared `sign_library`. It requires runtime environment variables `LEGACY_GESTURES_URL` and `POCKETBASE_URL`, plus either `PB_ADMIN_TOKEN` or `PB_ADMIN_EMAIL` with `PB_ADMIN_PASSWORD`; none are committed. When credentials are supplied, the script obtains a short-lived superuser API token itself. The importer validates exactly 21 finite x/y landmarks, skips invalid records, and is idempotent by language/name. Imported records are **unpublished by default** and explicitly marked for review. It does not assign unknown legacy records to any customer's private `personal_signs` collection. Only set `PB_IMPORT_PUBLISH=true` after the imported signs have been reviewed by the sign-language content owner.


## Movement-aware personal sign samples

PocketBase personal-sign records can store a validated `landmark_frames` sequence (2–60 frames), `duration_ms`, `frame_rate`, and `training_version`. During PocketBase-backed training, the app samples the hand for a short interval while the user performs the sign; the speech-to-sign cue panel animates those frames when a matching sign is found. The existing recognition classifier remains based on its current single-frame landmark-distance method, so this improves the visual reference without claiming full temporal sign recognition.


## Personal sign library management

The authenticated sidebar lists personal signs grouped by trained word (the three captured training samples are presented as one sign). The user can activate/deactivate all samples for a sign or delete that sign's samples. All operations use PocketBase's owner-scoped collection rules.


## Spoken-output preferences

Authenticated users can store whether spoken output is enabled and choose a speech rate. These settings are stored in the owner-scoped `user_preferences` record and applied to browser SpeechSynthesis. The microphone speech-recognition control remains user-initiated and independent of spoken-output preference.


## Published sign library browser

The sidebar provides a searchable public sign-library browser filtered by the user's selected sign language. Only records with `is_published = true` are returned by the PocketBase collection rules; unpublished review imports remain hidden.


The account-preferences panel also lets a user update their display name and sign-language preference. Both are saved to the authenticated PocketBase profile record.


## Sign-out privacy cleanup

When an account signs out, active browser speech recognition is stopped, the visible transcript and in-memory conversation history are cleared, and the live sentence is reset. This prevents one account's unsaved session content from remaining available to the next account using the same browser session.


Speech synthesis uses the selected spoken-language locale (for example, `en-IN`, `hi-IN`, or `ur-PK`) so the voice output follows the user's preferred language rather than relying on the browser default.


The client config includes `includeLegacyGestures` as a migration switch. Keep it enabled during the transition if legacy samples are still needed; set it to `false` after the legacy library has been imported and reviewed so unpublished old records are no longer used by live recognition.


The camera is started only after a signed-in account is available and its stream tracks are stopped on sign-out. Camera access is not started on the unauthenticated login screen.

Microphone access is also gated behind an authenticated session; the start control remains disabled until sign-in and is disabled again on sign-out.


## Immutable record ownership

Owner-scoped update rules check both the existing record owner and any owner/parent relation fields supplied in the update request. This prevents a user from reassigning a conversation, personal sign, preference record, or message to another account, or moving a message into another user's conversation. The access-control CI test explicitly attempts these transfers and also verifies that normal owner edits still work.


## PocketBase lifecycle note

PocketBase remains pre-v1.0.0 and its maintainers do not guarantee full backward compatibility before v1.0.0. Treat upgrades as planned migrations: read release notes, back up data, test migration scripts, and verify restore before upgrading. This architecture is suitable for the current project prototype/portfolio deployment only if the owner accepts that maintenance requirement; do not use it for a production-critical service without accepting that risk.


## Production hardening

- The Render Blueprint requires a private `PB_ENCRYPTION_KEY` secret and the container starts PocketBase with `--encryptionEnv=PB_ENCRYPTION_KEY`. This encrypts sensitive application settings stored in the database, including SMTP and S3 credentials. Generate a strong random value (exactly 32 ASCII characters), store it only in Render's secret environment, and keep a secure offline copy. Losing or changing the key can make encrypted settings unreadable.
- In PocketBase Dashboard > Settings > Application, enable the built-in rate limiter before opening public registration.
- Enable MFA for the PocketBase superuser account after SMTP/OTP delivery is verified. Never use the superuser account for routine application testing.
- Restrict superuser IPs only if a stable administrator IP is available and the lockout/recovery process is understood; a changing home/mobile IP can lock the administrator out.
- Use a separate S3-compatible bucket for offsite backups, as recommended by PocketBase. Verify a restore before real user data is stored.


## Binary integrity

The Docker build pins both PocketBase v0.40.6 and the Linux AMD64 archive SHA-256. The build verifies the archive with `sha256sum -c` before extracting it. When changing the runtime version or architecture, obtain the matching checksum from the release's official `checksums.txt`, update both pin values together, and confirm CI passes.
