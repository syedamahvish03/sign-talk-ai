# Sign Talk AI — Master Product Delivery Plan

## Product objective

Deliver Sign Talk AI as an advanced, AI-assisted, multimodal accessibility communication platform. Upgrade the existing working application; do not replace it with a fresh demo or remove working features.

The platform must support communication between signing and non-signing people, with Indian Sign Language (ISL) as the initial priority and explicit future support for ASL and BSL. Sign languages are distinct; never describe them as universal or interchangeable.

## Non-negotiable engineering rules

- Work only in this repository and on the feature branch until release approval.
- Preserve the existing camera, MediaPipe, gesture recognition, word/sentence modes, speech synthesis, speech input, training flow, history, Netlify Functions, and existing user data.
- Never claim a feature is complete without an executable test or documented manual verification.
- Never store raw camera video or microphone recordings by default. Process media locally; store only user-approved text and normalized training landmarks.
- Enforce server-side authentication, ownership, input validation, least privilege, and safe error handling. Client validation is additional UX, not a security boundary.
- Keep the selected backend within its free tier. Do not enable billing or silently introduce paid infrastructure. Free tiers have quotas and are not unlimited.
- Keep legacy data sources intact until export, migration, verification, and rollback are complete.
- No merge, production configuration change, Netlify preview, or deployment without explicit owner approval.

## Target product capabilities

### A. Multimodal communication workspace
- Signer-to-text using camera input and hand-landmark processing.
- Text-to-speech with editable output, accessible controls, and language-aware speech settings.
- Speech-to-text for non-signers, with editable recognized text.
- Text-to-sign support through a reviewed sign library/visual sign guidance where verified assets exist.
- Clear conversation states, turn-taking, transcript editing, replay, and save/resume.
- Graceful fallback when camera, microphone, speech APIs, or network access are unavailable.

### B. Sign recognition and AI assistance
- Preserve the existing MediaPipe 21-landmark pipeline and custom gesture training.
- Improve recognition using confidence thresholds, temporal smoothing, duplicate suppression, ambiguity handling, and per-user calibration.
- Keep isolated/static gesture recognition distinct from continuous sign-language translation. Do not claim fluent sentence translation without a validated dataset and evaluation.
- Add AI-assisted suggestions only with explicit uncertainty labels and user confirmation; never silently replace recognized meaning.
- Evaluate recognition by language, signer, lighting, camera position, and gesture class. Publish measured metrics only after repeatable evaluation.
- Build a curated, reviewed ISL-first sign library; community/user submissions remain private or unpublished until reviewed.

### C. Accounts, identity, and data
- Secure sign-up, email verification, sign-in, sign-out, password reset, and session restoration.
- User profiles and preferences, including sign-language preference and speech settings.
- Private conversations, messages, personal signs, and saved history with strict owner isolation.
- Data export and account deletion workflows, with clear confirmation and no cross-account access.
- Migrate legacy data only after inventory, backup, mapping, import, and record-count/content verification.
- Current provider selection must remain explicit and fail closed when configuration is incomplete. Do not switch providers or claim Firebase is live until the user's Firebase project and public web config are supplied and tested.

### D. Accessibility and product quality
- Responsive mobile/desktop interface, keyboard navigation, semantic labels, screen-reader status announcements, visible focus, sufficient contrast, and reduced-motion support.
- Clear permission explanations and camera/microphone privacy notices.
- Useful loading, empty, offline, permission-denied, and recoverable-error states.
- Professional onboarding, settings, sign library, conversation history, and help content.

### E. Security, reliability, and operations
- Firestore/selected-backend rules tested in an emulator, including unauthenticated access, unverified accounts, cross-user reads/writes, malformed payloads, extra fields, and deletion.
- Server-side verification for any legacy authenticated function endpoints.
- Dependency and secret scanning, safe logging, CSP/security headers where compatible, rate/size limits, and abuse protections.
- Automated unit, integration, browser, and regression tests for the core journeys.
- CI must be green on the exact release commit; cancelled or stale runs do not count as passes.
- Backup/restore and migration rollback procedures documented and tested.
- Monitoring and actionable error reporting without collecting sensitive media or conversation content.

## Delivery phases and acceptance gates

| Phase | Scope | Exit criteria |
|---|---|---|
| 1. Baseline audit | Inventory code, data paths, provider wiring, existing functions, UI, and current tests | Baseline report and regression checklist; no destructive changes |
| 2. Architecture and provider | Finalize free-tier backend and provider adapter boundaries | One documented source of truth; incomplete config fails safely |
| 3. Identity and security | Authentication, verification, reset, sessions, profiles, ownership rules | Emulator tests pass for positive and negative cases; two-account isolation verified |
| 4. Communication workspace | Camera, speech input/output, transcript editing, conversation lifecycle | Complete end-to-end flows pass on supported browsers and mobile |
| 5. Recognition quality | Temporal recognition, confidence, ambiguity, calibration, evaluation | Reproducible evaluation set and measured results; no unsupported translation claims |
| 6. Sign library and training | Personal signs, reviewed public library, search, language metadata | Private training and published-only access verified; consent and deletion work |
| 7. Accessibility and UI | Responsive polish, keyboard/screen-reader support, reduced motion | Accessibility checklist and device/browser regression pass |
| 8. Reliability and security | Limits, safe errors, dependency review, recovery, backups | Security suite, dependency audit, recovery test, and no unresolved critical/high findings |
| 9. Data migration | Legacy accounts/conversations/sign data inventory and controlled migration | Counts and samples reconciled; rollback tested; legacy data retained until sign-off |
| 10. Release candidate | Full regression, docs, configuration audit, operational checklist | All CI checks green on exact commit; manual acceptance checklist signed off |
| 11. Deployment | Netlify production release and provider cutover | Explicit owner approval before merge/configuration/deployment; post-deploy smoke test |

## Current verified status (December 3, 2026)

- Existing app and feature branch are preserved; work continues as an upgrade, not a rebuild.
- The latest fully green CI revision is `886f68137772b2f3b29cbb22aaa12d5c9266bffc`: frontend quality, dependency security, backend compatibility, and Firestore Emulator security checks all passed. The current branch head contains newer commits and does not yet have a fresh push workflow run, so it is not yet a verified release candidate.
- The Firestore emulator verified owner isolation and atomic creation of a conversation with 25 child messages in one batch. The Firebase adapter caps atomic saves at 499 messages and 8 MiB serialized payload.
- Account-switch protections cover account settings, saved conversations, personal signs, transcripts, speech-recognition callbacks, personal-sign training, speech-to-sign cue caching, live sentence-builder state, and the legacy capture timer.
- The speech transcript and recognized signer text are editable; edited signer text can be spoken, saved messages can be replayed, and account data export is available as JSON within current adapter limits.
- The layout now adapts to narrow screens and honors reduced-motion preferences. Netlify baseline security headers are present; a strict CSP remains deferred until inline handlers and external origins are fully inventoried and tested.
- A regression test covers stale sign-library requests; a local isolated run of that test passed. The full latest repository test suite still requires a fresh CI run.
- The app currently defaults to the existing Supabase provider; Firebase configuration remains null and no Firebase project has been connected. Do not claim Firebase is live.
- Firebase currently implements email/password plus a verification link, not numeric email OTP. The numeric OTP requirement and final authentication architecture remain unresolved; do not silently treat a verification link as OTP.
- The live camera recognizer remains a single-hand, isolated-sign geometric matcher. It is not a trained deep-learning or continuous sign-language translation model. Confidence/margin handling, robust temporal recognition, ambiguity confirmation, calibration, and measured signer-independent evaluation remain future acceptance work.
- Real Firebase email delivery, browser/device end-to-end testing, complete account deletion, data migration, backup/restore, and production cutover remain unverified.
- The live Netlify site and `production-deploy` branch remain outside this feature-branch work. No deployment or production configuration change is authorized.

## Release blockers

1. Confirm the current Firestore emulator security suite passes on the exact current feature-branch head.
2. Complete a security review of landmark payload validation: client validation is not a substitute for server-side validation of untrusted coordinates.
3. Confirm the final authentication requirement and provider behavior, including whether the product requires numeric email OTP or email/password with verification. Do not silently treat these as equivalent.
4. Connect the actual free-tier backend project and verify email delivery, authorization domains, rules, indexes, and real account journeys.
5. Run browser/device regression for camera, microphone, recognition, speech, saved conversations, and personal signs.
6. Inventory and safely migrate any legacy data without deleting the source.
7. Resolve all release-blocking security/reliability findings and obtain owner approval before deployment.

## Definition of 100% complete

The product is complete only when every required capability above is implemented, tested, documented, accessible, secure, and verified on the release candidate; all release blockers are closed; migration/rollback is proven where applicable; and the owner has approved production deployment. A prepared integration, passing unit test, or generated UI alone is not sufficient evidence.
