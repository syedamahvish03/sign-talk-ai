# Sign Talk AI — real-device and recognition acceptance

This protocol is for the Firebase feature branch. It is not a production deployment approval.

## 1. Test environment

Run the feature branch through a temporary HTTPS preview only after the owner explicitly authorizes a preview deployment. Do not use the production Netlify site for unfinished tests.

Record:
- Test date and browser version
- Device model and operating system
- Screen size and orientation
- Camera type (built-in/front/rear/external)
- Microphone type (built-in/wired/Bluetooth)
- Network type and approximate stability
- Signed-in test account ID label (use a non-identifying label such as Tester A)

Use at least:
- Desktop Chrome or Edge over HTTPS
- Android Chrome over HTTPS
- A second supported browser/device where available

Do not record or upload raw camera or microphone media for acceptance testing. Use only test accounts and synthetic conversation content.

## 2. Camera and MediaPipe acceptance

For each device/browser:
1. Sign in with a verified test account.
2. Confirm the camera remains off before sign-in.
3. Allow camera permission when prompted.
4. Confirm the live preview appears and the hand skeleton follows one visible hand.
5. Move the hand out of frame, then back in. Confirm the recognition state resets and does not immediately reuse a stale word.
6. Try a well-lit background, dimmer room, bright backlight, and a cluttered background.
7. Try the hand at the center and near each edge of the frame.
8. Rotate the device and repeat.
9. Deny camera permission, reload, and confirm the app displays a useful error without crashing.
10. Re-enable permission and confirm the camera can start.
11. Sign out and confirm the camera stream stops (browser camera indicator should turn off).
12. Sign in as a second test account and confirm no first-account transcript or training session remains visible.

Record pass/fail and a short note for each step. Do not include faces or identifiable bystanders in any screenshots.

## 3. Gesture training and recognition

Use a small, controlled vocabulary approved by an ISL-fluent reviewer. Do not assume that an English word label is a valid ISL sign or that signs are identical across regions or signers.

For each sign:
1. Have the reviewer confirm the sign meaning, language/variant, and acceptable performance.
2. Capture three training repetitions using the existing personal-sign training UI.
3. Keep the hand fully in frame and use consistent camera orientation for the first baseline.
4. Test recognition on separate repetitions that were not used for training.
5. Repeat with a different signer, a different distance from the camera, and a different background.
6. Include deliberate non-target hand shapes and transitions between signs to measure false activations.
7. Record incorrect predictions, missed signs, and ambiguous outputs separately.

Do not train and evaluate on the exact same captured frames. That would inflate the apparent accuracy.

### Dataset format for offline evaluation

A future labelled evaluation dataset should use one record per capture, with fields:
- `language_code`: ISL, ASL, or BSL (never merge language labels)
- `sign_label`: reviewer-approved label
- `signer_id`: anonymized code, not a person's name
- `session_id`: capture session code
- `split`: train, validation, or test
- `landmarks`: exactly 21 finite x/y points for static-pose baseline
- `landmark_frames`: optional ordered sequence of 21-point frames for movement-based signs
- `capture_conditions`: device, lighting, distance, and orientation labels

Keep consent and dataset access controls outside the dataset itself. Do not put names, email addresses, face images, or raw video in the evaluation file.

## 4. Recognition metrics and release gates

Report at minimum:
- Per-sign precision, recall, and F1
- Macro-F1 across signs (so frequent signs do not dominate)
- Confusion matrix
- False activations per minute during non-signing/transition periods
- Rejection rate for unknown or ambiguous gestures
- Results split by signer and device condition

Use signer-independent evaluation: keep at least one signer entirely out of training and threshold tuning, then evaluate on that signer. Keep the test set untouched until the matcher and threshold are frozen.

Do not publish one overall accuracy number without the dataset size, sign vocabulary, signer count, language, and test split description. Set release thresholds with an ISL content reviewer and accessibility testers before collecting the final test set.

## 5. Speech and conversation acceptance

For each device/browser:
1. Confirm microphone permission is requested only after the user presses Start listening.
2. Test clear speech, quiet speech, a pause, and stopping manually.
3. Test microphone permission denial and a missing microphone.
4. Confirm the transcript is editable.
5. Confirm changing the selected recognition language changes the recognition language.
6. Save a test transcript and confirm it appears in Saved conversations.
7. Replay or inspect the saved content, then delete the test conversation.
8. Sign out during an active recognition session and confirm listening stops and transcript content is cleared.
9. Confirm camera and microphone media are not uploaded or stored.

Browser speech recognition may use a browser/vendor speech service and may require network access. Do not promise offline speech recognition unless it has been separately implemented and tested.

## 6. Speech output and accessibility

1. Enable speech output explicitly.
2. Speak a recognized word and an edited sentence.
3. Test slow and normal speech rates.
4. Confirm the selected voice/language is available; note that installed voices vary by device.
5. Test keyboard-only operation, visible focus, zoom/reflow, and screen-reader announcements.
6. Test reduced-motion preference.

## 7. Results template

Copy this table for each device:

| Test | Result (Pass/Fail/Blocked) | Notes |
|---|---|---|
| Sign-in and camera starts only after sign-in | | |
| Hand landmarks track reliably | | |
| Camera permission denial is handled | | |
| Camera stops after sign-out | | |
| Personal sign training saves | | |
| Held-out repetitions are recognized | | |
| Non-target gestures are rejected | | |
| Microphone starts only on user action | | |
| Speech transcript is editable | | |
| Transcript saves to the correct account | | |
| Speech output works | | |
| Keyboard and screen-reader checks | | |

## 8. Current known recognition limitations

- The production matcher currently compares one static 21-point landmark pose against saved static templates using a fixed mean-distance threshold.
- Saved `landmark_frames` are collected during training but are not used by the current live matcher. Movement-based/dynamic signs are therefore not supported by this matcher.
- The current matcher does not compute a calibrated confidence score, top-two margin, or unknown-class rejection model.
- A three-repetition training session currently stores three static templates plus movement frames; it is not a substitute for a signer-independent evaluation dataset.
- Do not describe the product as continuous fluent sign-language translation. It is an isolated-sign prototype pending formal ISL dataset validation.

## 9. Privacy and safety

Use only test accounts. Do not record raw video/audio or capture bystanders. Keep any labelled landmark dataset consented, access-controlled, and minimized. Do not commit real user exports or identifiable sample data to GitHub.
