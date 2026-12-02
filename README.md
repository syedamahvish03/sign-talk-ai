# Sign Talk AI

Sign Talk AI is an accessibility-focused, browser-based communication prototype that combines hand-gesture recognition with spoken-language transcription.

## Product flows

- **Signer to text:** camera input is processed locally by MediaPipe Hands; 21 hand landmarks are compared with trained gesture samples; recognized words are assembled into a readable sentence.
- **Text to speech:** the existing SpeechSynthesis output reads recognized text aloud when audio is enabled.
- **Speaker to text:** the browser Speech Recognition API can turn speech into an editable live transcript for the signer. The user starts and stops microphone use explicitly.
- **Custom signs:** signed-in users can train personal gesture samples. With the selected Firebase backend enabled, those samples are stored in the authenticated user's private Firestore collection. The legacy provider remains a compatibility path until Firebase setup and migration are complete.
- **Conversation history:** the user can explicitly save text transcripts and session history to their account, reopen saved conversations, and replay individual messages with speech output.
- **Personal data export:** the account settings panel can export preferences, saved conversations/messages, and personal-sign samples as a JSON file. The current adapter export is bounded by its list limits (100 conversations, 500 messages per conversation, and 300 personal signs).

The reverse-direction feature provides speech-to-text and matching static or animated hand-pose references from published or personal sign records; it is not yet a complete continuous sign-language avatar translator. Sign languages have their own grammar and regional variation; the app does not treat ISL, ASL, BSL, or other sign languages as interchangeable.

**Recognition scope:** the current camera recognizer is a single-hand, isolated-sign prototype that compares 21 MediaPipe landmarks with saved samples using geometric distance. It is not a trained deep-learning model and does not yet understand two-handed signs, facial expressions, body movement, continuous signing, or ISL grammar. A temporal ML model is a separate next phase and must be trained/evaluated on appropriately licensed, signer-diverse data before being presented as an ISL translator.

## Architecture

- **Frontend:** existing HTML, CSS, and JavaScript app, served by Netlify.
- **Camera / hand landmarks:** MediaPipe Hands loaded in the browser.
- **Speech recognition:** browser-provided Web Speech API where supported.
- **Speech output:** browser SpeechSynthesis.
- **Selected free backend:** Firebase Authentication + Cloud Firestore on the Spark plan, with Netlify continuing to host the frontend. Firebase is prepared in code but is not connected yet; the app intentionally remains on its existing provider until the owner's Firebase Web App configuration is supplied and tested.
- **Database:** Firestore user-owned paths, owner-scoped security rules, and query indexes in `firestore.rules` and `firestore.indexes.json`.
- **Authentication:** Firebase email/password accounts, email verification, and password recovery.
- **Automation:** GitHub Actions syntax checks, frontend integration smoke checks, PocketBase compatibility checks, and Firebase Firestore emulator security tests.

Supabase remains the currently selected provider until a Firebase project is created, its public web config is added, Firestore rules are deployed, and end-to-end tests pass. PocketBase files remain as an unselected compatibility option; no Render service is required for the free Firebase plan. See [Firebase Spark setup](docs/FIREBASE_SPARK_SETUP.md).

## Project operations and data governance

- Deployment preparation and security steps: [`docs/DEPLOYMENT_RUNBOOK.md`](docs/DEPLOYMENT_RUNBOOK.md).
- ISL dataset sources, compatibility, attribution, and release restrictions: [`docs/ISL_DATASET_REVIEW.md`](docs/ISL_DATASET_REVIEW.md).
- Current deployment gates: [`docs/RELEASE_READINESS.md`](docs/RELEASE_READINESS.md).

## Optional PocketBase development (not the selected free hosting plan)

Build and run the container:

```bash
docker build -t sign-talk-ai-pocketbase .
docker run --rm -p 8090:10000 -e PB_ENCRYPTION_KEY="$(openssl rand -hex 16)" -e POCKETBASE_ALLOWED_ORIGINS=http://localhost:5500,http://127.0.0.1:5500 -v sign-talk-ai-data:/pb/pb_data sign-talk-ai-pocketbase
```

The container applies the migrations from `pb_migrations/` at startup. Create the first PocketBase superuser using the PocketBase CLI or the admin setup flow on the local instance. Do not put superuser credentials or admin tokens in frontend files.

The frontend configuration is in `sign-talk-config.js`:

- `authProvider` selects the current auth provider.
- `pocketbaseUrl` is the public HTTPS URL of the PocketBase service; it is not a secret. Local development may use `http://127.0.0.1:8090` or `http://localhost:8090`.

Keep the existing provider selected until the Firebase project and its email delivery are ready. The PocketBase browser SDK remains available for isolated compatibility testing.

## Data and privacy

- Private collections use owner-based API rules.
- Conversation messages are restricted by both their user and parent conversation owner.
- Published sign-library records are publicly readable only when marked published; writes are superuser-only.
- Personal gesture samples are private to the signed-in account.
- Raw camera frames and microphone recordings are not uploaded or saved by the app.
- Conversation text is stored only after the user explicitly chooses a save action.
- Browser speech recognition may be processed by the browser's speech service; its processing is outside this app's storage controls.

## Verification

Run the local checks:

```bash
node --check pocketbase-client.js
node --check firebase-client.js
node --check backend-bridge.js
node --check auth.js
node --check script.js
node --check history.js
node --check speech-input.js
node --check saved-conversations.js
node --check personal-signs.js
node --check sign-library-browser.js
node --check sign-visualizer.js
node --check account-settings.js
node --check sign-talk-config.js
node --check scripts/import-legacy-gestures.mjs
node --check scripts/firebase-rules-test.cjs
npm ci
npm test
npm audit --audit-level=moderate
```

The GitHub Actions workflow also builds the pinned PocketBase compatibility image and verifies its schema, while Firebase Firestore ownership rules are exercised in the Firebase emulator with two separate users.

## Deployment notes

The Netlify frontend and Firebase backend remain separate managed services. Keep Firebase on the free Spark plan; do not add billing or upgrade to Blaze. Never deploy the feature branch to the live site until Firebase authentication, email delivery, camera, speech, data isolation, backups, and migration checks pass.


## Movement-aware personal sign training

Cloud personal-sign training records a short sequence of hand landmarks (rather than only one still pose) for each training sample. The speech panel can animate these recorded frames as a visual reference when a matching word is recognized. The existing live gesture classifier continues to use its established 21-landmark matching path; sequence capture and playback are not a claim of continuous sign-language recognition or translation.


Users can review their personal sign library, activate or deactivate a trained word, and remove its training samples from their account.


A searchable published sign library is included for the selected sign language. Unreviewed legacy imports remain private to administrators until approved for publication.


See [docs/FIREBASE_SPARK_SETUP.md](docs/FIREBASE_SPARK_SETUP.md) for the selected free backend setup, [docs/POCKETBASE_BACKEND.md](docs/POCKETBASE_BACKEND.md) for the retained compatibility backend, and [docs/RELEASE_READINESS.md](docs/RELEASE_READINESS.md) for release gates.
