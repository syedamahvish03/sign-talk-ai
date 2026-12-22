import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const html = readFileSync("index.html", "utf8");
const formatter = readFileSync("formatter.js", "utf8");
const dockerfile = readFileSync("Dockerfile", "utf8");
const blueprint = readFileSync("render.yaml", "utf8");
const netlifyHeaders = readFileSync("_headers", "utf8");
const gitignore = readFileSync(".gitignore", "utf8");
assert.ok(gitignore.includes("node_modules/") && gitignore.includes(".env*") &&
  gitignore.includes("*firebase-adminsdk*.json") && gitignore.includes("secrets/"),
  "Installed dependencies and local secret-bearing files must remain outside version control.");
assert.ok(netlifyHeaders.includes("X-Content-Type-Options: nosniff") &&
  netlifyHeaders.includes("X-Frame-Options: DENY") &&
  netlifyHeaders.includes("Referrer-Policy: strict-origin-when-cross-origin") &&
  netlifyHeaders.includes("Permissions-Policy: camera=(self), microphone=(self), geolocation=()") &&
  netlifyHeaders.includes("Strict-Transport-Security: max-age=31536000"),
  "Netlify must apply baseline browser security and media-permission headers.");
const importer = readFileSync("scripts/import-legacy-gestures.mjs", "utf8");
const firestoreRules = readFileSync("firestore.rules", "utf8");
assert.ok(html.includes('<h1 class="logo">Sign <span>Talk</span> AI</h1>') && !html.includes("GestureTalk"),
  "Visible product branding must consistently say Sign Talk AI.");
assert.equal((html.match(/name="viewport"/g) || []).length, 1, "index.html must have one accessible viewport declaration.");
const styles = readFileSync("style.css", "utf8");
assert.ok(styles.includes(":focus-visible") && styles.includes("outline-offset: 3px"),
  "Every interactive control must have a visible keyboard-focus indicator.");
assert.ok(styles.includes("@media (prefers-reduced-motion: reduce)") && styles.includes("transition-duration: 0.01ms"),
  "Reduced-motion preferences must suppress non-essential transitions.");
assert.ok(styles.includes("@media (max-width: 900px)") &&
  styles.includes("@media (max-width: 520px)") &&
  styles.includes("@media (prefers-reduced-motion: reduce)"),
  "The app must provide a narrow-screen layout and respect reduced-motion preferences.");
assert.ok(/class="input_video"[^>]*aria-hidden="true"/.test(html.replace(/\s+/g, " ")) && /class="output_canvas"[^>]*role="img"[^>]*aria-label="Live camera preview/.test(html) && /id="gesture-display"[^>]*role="status"[^>]*aria-live="polite"/.test(html),
  "Camera preview and recognized-gesture status must have accessible descriptions.");
assert.ok(/id="auth-message"[^>]*role="status"[^>]*aria-live="polite"/.test(html) && /id="modal-status"[^>]*role="status"[^>]*aria-live="polite"/.test(html),
  "Authentication and training status messages must be announced to assistive technology.");
assert.ok(html.includes("Camera frames are processed locally; raw video is not uploaded or stored.") && html.includes("Training sample storage depends on the active account provider"),
  "The live camera UI must explain local processing and explicit landmark storage.");
assert.ok(html.includes("storage destination depends on the active account provider"),
  "Personal sign training must disclose that landmark samples are saved but raw camera video is not uploaded.");
assert.ok(/<label[^>]*for="custom-name"/.test(html) && /id="customModal"[^>]*role="dialog"[^>]*aria-modal="true"/.test(html),
  "Custom sign training must have an accessible label and modal semantics.");
assert.ok(/<button[^>]*aria-label="Close sign training"[^>]*onclick="closeModal\(\)"/.test(html),
  "Custom sign modal must have a keyboard-accessible close button.");
const allIds = [...html.matchAll(/\bid="([^"]+)"/g)].map((match) => match[1]);
const labelAttributes = [...html.matchAll(/<label\b([^>]*)>/gi)].map((match) => match[1]);
for (const match of html.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)) {
  const id = match[2].match(/\bid="([^"]+)"/)?.[1];
  assert.ok(id && labelAttributes.some((attributes) => attributes.includes('for="' + id + '"')),
    "Form control " + (id || match[1]) + " must have an associated label.");
}
for (const match of html.matchAll(/<button\b([^>]*)>/gi)) {
  assert.ok(/\btype="(?:button|submit|reset)"/.test(match[1]),
    "Every HTML button must declare its type explicitly.");
}
const duplicateIds = allIds.filter((id, index) => allIds.indexOf(id) !== index);
const scriptSources = [...html.matchAll(/<script\s+src="([^"]+)"/g)].map((match) => match[1]);
const duplicateScripts = scriptSources.filter((source, index) => scriptSources.indexOf(source) !== index);
assert.deepEqual([...new Set(duplicateScripts)], [], "index.html contains duplicate script includes.");
assert.deepEqual([...new Set(duplicateIds)], [], "index.html contains duplicate element IDs.");

for (const match of html.matchAll(/<script\s+src="([^"]+)"/g)) {
  const source = match[1];
  if (!/^https?:\/\//i.test(source)) {
    assert.doesNotThrow(() => readFileSync(source, "utf8"), "Missing local script: " + source);
  }
}
const config = readFileSync("sign-talk-config.js", "utf8");
const auth = readFileSync("auth.js", "utf8");
const firebase = readFileSync("firebase-client.js", "utf8");
const gestures = readFileSync("script.js", "utf8");
const history = readFileSync("history.js", "utf8");
const speech = readFileSync("speech-input.js", "utf8");
for (const [label, source] of [["history", history], ["gesture recognition", gestures], ["speech formatter", formatter]]) {
  assert.ok(!/console\.(?:log|info|debug)\([^\n]*(?:sentenceWords|finalSentence|gestureDisplay|detected|entry|text)\b/.test(source),
    label + " must not log recognized words, gesture labels, or conversation entries.");
}
const saved = readFileSync("saved-conversations.js", "utf8");
const personal = readFileSync("personal-signs.js", "utf8");
const libraryBrowser = readFileSync("sign-library-browser.js", "utf8");
const account = readFileSync("account-settings.js", "utf8");
const visualizer = readFileSync("sign-visualizer.js", "utf8");
const settingsStart = html.indexOf('<section class="account-settings-container"');
const settingsEnd = html.indexOf("</section>", html.indexOf('<details class="account-advanced-settings"'));
const settingsMarkup = html.slice(settingsStart, settingsEnd);
assert.ok(settingsStart >= 0 && settingsMarkup.includes(">Profile</h4>") &&
  settingsMarkup.includes(">Communication</h4>") &&
  settingsMarkup.includes('id="speech-language"') &&
  settingsMarkup.includes('<details class="account-advanced-settings">') &&
  settingsMarkup.includes('id="export-account-data"') &&
  settingsMarkup.includes('id="delete-account-button"') &&
  (html.match(/id="speech-language"/g) || []).length === 1,
  "Account settings must present a focused profile and communication view, with optional account actions kept collapsed.");
assert.ok(account.includes("if (speechLanguage) speechLanguage.disabled = true;") &&
  account.includes("if (speechLanguage) speechLanguage.disabled = false;"),
  "Spoken-language preference must be disabled while signed out and enabled for an authenticated user.");
assert.ok(gestures.includes("Legacy training saves normalized hand-landmark samples to a shared library") && gestures.includes("Training saves normalized hand-landmark coordinates and short movement samples to your private account") && gestures.includes("Legacy sign training writes normalized hand-landmark samples to a shared library"),
  "Training privacy notice must accurately reflect the active backend storage mode.");

for (const id of [
  "auth-screen", "login-form", "signup-form", "logout-button",
  "show-reset", "password-reset-request-form", "password-reset-confirm-form", "reset-token",
  "speech-language", "speech-start-button", "speech-stop-button",
  "speech-transcript", "speech-save-button", "save-session-button",
  "saved-conversations-list", "saved-conversation-detail", "personal-signs-list", "refresh-personal-signs", "sign-library-search", "sign-library-list",
  "sign-language-select", "display-name-setting", "save-account-settings", "export-account-data", "speech-sign-cues-list", "speech-output-enabled", "speech-output-rate",
]) {
  assert.ok(html.includes(`id="${id}"`), `index.html is missing #${id}`);
}

const scriptOrder = [
  'src="https://cdn.jsdelivr.net/npm/pocketbase@0.29.0/dist/pocketbase.umd.js"',
  'src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"',
  'src="https://www.gstatic.com/firebasejs/10.14.1/firebase-auth-compat.js"',
  'src="https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore-compat.js"',
  'src="sign-talk-config.js"',
  'src="pocketbase-client.js"',
  'src="firebase-client.js"',
  'src="backend-bridge.js"',
  'src="auth.js"',
  'src="speech-input.js"',
  'src="saved-conversations.js"',
  'src="personal-signs.js"',
  'src="sign-library-browser.js"',
  'src="account-settings.js"',
  'src="sign-visualizer.js"',
  'src="script.js"',
].map((tag) => html.indexOf(tag));
assert.ok(scriptOrder.every((position) => position >= 0), "A required frontend script is not loaded.");
assert.ok(scriptOrder.every((position, index) => index === 0 || scriptOrder[index - 1] < position),
  "Frontend scripts are not loaded in dependency order.");

assert.ok(dockerfile.includes("--encryptionEnv=PB_ENCRYPTION_KEY") && blueprint.includes("key: PB_ENCRYPTION_KEY") && blueprint.includes("sync: false"),
  "PocketBase settings encryption must use a private Render environment secret.");
assert.ok(dockerfile.includes("--origins=") && blueprint.includes("POCKETBASE_ALLOWED_ORIGINS"),
  "PocketBase CORS must be restricted to the configured frontend origin.");
assert.ok(importer.includes('process.env.PB_IMPORT_DRY_RUN !== "false"') && importer.includes("if (!dryRun)") && importer.includes("wouldImport"),
  "Legacy gesture import must default to a no-write dry run.");
assert.ok(importer.includes('replace(/_v\\d+$/i'),
  "Legacy sample versions must be normalized to one public sign name.");
assert.ok(!html.includes("@supabase/supabase-js") && !html.includes('src="supabase-client.js"'),
  "The Firebase application must not load the retired Supabase browser client.");
assert.ok(config.includes("authProvider") && config.includes("includeLegacyGestures"), "Backend provider or legacy migration configuration is missing.");
assert.ok(gestures.includes("includeLegacyGestures === false"), "Legacy gesture fallback cannot be disabled after migration.");
assert.ok(auth.includes("Account created successfully. You can now sign in") && auth.includes("showApplication(result.user)"),
  "Signup must create a usable account without requiring email verification.");
assert.ok(firebase.includes("async function ensureProfile(user)") && firebase.includes("await ensureProfile(credential.user)") && firebase.includes("await ensureProfile(user)"),
  "Firebase sign-in and restored verified sessions must repair missing account profiles.");
assert.ok(firebase.includes('console.error("Could not load account profile.");') && firebase.includes("callback(null);") && firebase.includes("return;"),
  "Firebase must fail closed instead of exposing an authenticated session when profile loading fails.");
assert.ok(firebase.includes("currentUser?.uid!==user.uid)return null;") &&
  firebase.includes("await ensureProfile(user);") && firebase.includes("currentUser=toUser(user);"),
  "Firebase current-user access must wait until the private profile is available.");
assert.ok(firebase.includes("profileSaved=false") && firebase.includes("return {user:currentUser,profileSaved};"),
  "Firebase signup must preserve a usable account when profile setup needs a retry.");
assert.ok(auth.includes("result?.profileSaved === false") && auth.includes("Your account is ready"),
  "Signup UI must explain recoverable Firebase profile setup failures.");
assert.ok(auth.includes("requestPasswordResetUser") && auth.includes("confirmPasswordResetUser"),
  "Password recovery is not connected to the backend provider.");
assert.ok(!auth.includes("confirmEmailVerification") && !html.includes("verification link"),
  "Email verification must not be required or displayed in the authentication flow.");
assert.ok(auth.includes("showResetButton.hidden = !(usesPocketBaseAuth()"),
  "PocketBase-specific password recovery must stay hidden until that provider is enabled.");
assert.ok(!auth.includes("email: user.email") && auth.includes("account session active"),
  "Browser console must not log customer email or profile identity.");
assert.ok(readFileSync("pocketbase-client.js", "utf8").includes("pb.authStore.isValid ? toAppUser"),
  "Expired PocketBase tokens must not be treated as authenticated sessions.");
assert.ok(!auth.includes("resendVerification") && !html.includes("resend-verification"),
  "The simplified authentication screen must not display email-verification controls.");
assert.ok(auth.includes("usesPocketBaseAuth") && auth.includes("SignTalkPocketBase"),
  "Auth UI is not connected to the PocketBase provider adapter.");
assert.ok(gestures.includes("savePersonalSign") && gestures.includes("get-gestures"),
  "Gesture training must preserve the legacy path and support PocketBase personal signs.");
assert.ok(!formatter.includes("start-btn") && !formatter.includes("reset-btn") && !formatter.includes("download-btn") &&
  !formatter.includes("gesture-controls") && !formatter.includes("gesture-timer-overlay") &&
  !formatter.includes("START CAPTURE") && !formatter.includes("CLEAR ALL") && !formatter.includes("DOWNLOAD LOG"),
  "Obsolete fixed capture, clear-all, and download-log controls must not be injected by the formatter.");
assert.ok(/id="main-sentence-text"[^>]*contenteditable="true"[^>]*role="textbox"/.test(html) &&
  html.includes('id="speak-edited-text"') && gestures.includes('speakEditedButton.addEventListener("click"') &&
  gestures.includes("const finalText = mainSentenceElement?.textContent?.trim() || full"),
  "Recognized sign output must be editable and the edited text must be available for speech output.");
assert.ok(gestures.includes("startAuthenticatedCamera") && gestures.includes("stopAuthenticatedCamera") && gestures.includes("Camera remains off until a user signs in"),
  "Camera must start only after authentication and stop on sign out.");
assert.ok(gestures.includes("saveToHistoryFile") && !gestures.includes("innerHTML"),
  "Recognized sign text must be saved safely without HTML injection.");
assert.ok(history.includes("sign-talk-auth-change") && history.includes("window.sentenceLog = []"),
  "In-memory conversation history must be cleared on sign out.");
assert.ok(history.includes("historyOwnerId") && history.includes("historyOwnerId !== nextOwnerId"),
  "In-memory transcripts must be cleared when the signed-in account changes.");
assert.ok(gestures.includes("gestureSessionOwnerId !== nextOwnerId") &&
  gestures.includes("sentenceWords = [];") && gestures.includes("clearTimeout(sentenceTimeout)") &&
  gestures.includes("window.speechSynthesis?.cancel()") && gestures.includes("isAudioEnabled = false") &&
  gestures.includes("lastSavedSignerText") && !formatter.includes("captureOwnerId") &&
  !formatter.includes("timerTask"),
  "Live sentence state and speech playback must be isolated on direct account switches without legacy capture timers.");
assert.ok(firebase.includes("async function saveConversation") && firebase.includes("batch.set(ref") && firebase.includes("await batch.commit()"),
  "Firebase conversation and message writes must commit atomically in one batch.");
assert.ok(history.includes("SignTalkBackend.saveConversation") && speech.includes("SignTalkBackend.saveConversation"),
  "Gesture and speech transcript saves must use the atomic Firebase conversation API when available.");
assert.ok(history.includes("historyOwnerId !== user.id") || history.includes("getCurrentUser()?.id !== user.id"),
  "Conversation save fallback must stop when the active account changes.");
assert.ok(history.includes("conversationId && window.SignTalkBackend.getCurrentUser()?.id === user.id") &&
  speech.includes("conversationId && window.SignTalkBackend.getCurrentUser()?.id === user.id"),
  "Incomplete fallback conversations may only be cleaned up while their original account is active.");
assert.ok(firebase.includes("messages.length>499"),
  "Atomic conversation writes must stay within Firestore's 500-write batch limit.");
assert.ok(firebase.includes("payloadBytes>8*1024*1024"),
  "Atomic conversation writes must stay within a safe Firestore request payload budget.");
assert.ok(firestoreRules.includes("function parentAfterOwned()") &&
  firestoreRules.includes("existsAfter(parentPath())") &&
  firestoreRules.includes("getAfter(parentPath()).data.owner_id == uid"),
  "Firestore must authorize messages created atomically with their owner-verified parent conversation.");
assert.ok(!/console\.(?:log|info|debug)\([^\n]*entry/.test(history),
  "Conversation text and transcript entries must never be written to browser diagnostic logs.");
assert.ok(speech.includes("sign-talk-auth-change") && speech.includes("recognition.stop()") && speech.includes("Sign in before using the microphone"),
  "Microphone recognition must stop and clear when the account signs out.");
assert.ok(saved.includes('body.textContent = message.content || ""') &&
  saved.includes("article.append(sender, body)") &&
  !saved.includes("saved-message-replay") &&
  !saved.includes("innerHTML"),
  "Saved conversation messages must render safely as clean readable message cards without redundant per-message action buttons.");
assert.ok(/id="speech-transcript"[^>]*contenteditable="true"[^>]*role="textbox"[^>]*aria-multiline="true"/.test(html) &&
  speech.includes('transcript.addEventListener("input"') && speech.includes('saveButton.disabled = !editedText'),
  "Speech transcript must be editable, accessible, and keep save/sign-cue state synchronized.");
assert.ok(speech.includes("speechOwnerId !== nextUserId") && speech.includes("clearTranscript();") && speech.includes("Account changed. Start the microphone again"),
  "Microphone transcripts must be cleared and recognition stopped when the signed-in account changes.");
assert.ok(speech.includes("let recognitionVersion = 0") && speech.includes("version !== recognitionVersion") && speech.includes("recognition = createRecognition();"),
  "Late microphone events from a previous account's recognition session must be ignored.");
assert.ok(history.includes("saveConversation") || history.includes("save-session-button"),
  "Conversation history save action is missing.");
assert.ok(gestures.includes("utterance.lang = speechOutputLanguage") && gestures.includes("speechLanguageControl"),
  "Speech synthesis must follow the selected spoken-language preference.");
assert.ok(speech.includes("SpeechRecognition") && speech.includes("sign-talk-speech-result"),
  "Browser speech recognition integration is missing.");
assert.ok(saved.includes("refreshVersion") && saved.includes("detailVersion"),
  "Saved conversation lists and details must ignore stale responses after account changes.");
assert.ok(saved.includes("getCurrentUser()?.id !== user.id"),
  "Saved conversation details must not display a previous account's response after an account switch.");
assert.ok(saved.includes("async function openConversation(conversationId)") &&
  saved.includes("version !== detailVersion || window.SignTalkBackend.getCurrentUser()?.id !== user.id") &&
  saved.includes('list.addEventListener("click"') &&
  saved.includes('button[data-conversation-id]'),
  "Saved conversation cards must open safely and ignore responses belonging to a previous account.");
assert.ok(saved.includes("listConversations") && saved.includes("listMessages") &&
  saved.includes("SignTalkBackend.listConversations()") && saved.includes("SignTalkBackend.listMessages(conversationId)"),
  "Saved conversation browser must load account-owned conversations and their messages through the data adapter.");
assert.ok(personal.includes("refreshVersion") && personal.includes("getCurrentUser()?.id !== user.id"),
  "Personal signs must ignore stale responses after account switches.");
assert.ok(personal.includes("if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;") &&
  personal.includes("if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {"),
  "Personal-sign activate and delete actions must remain bound to the account that rendered them.");
assert.ok(personal.includes(".replace(/_v\\d+$/i"),
  "Personal sign sample versions must be grouped by their base gesture name.");
assert.ok(history.includes("deleteConversation(conversationId)") && speech.includes("deleteConversation(conversationId)"),
  "Failed multi-record conversation saves must clean up the incomplete parent record.");
assert.ok(speech.includes("accountSignedOut || !window.currentUser") && speech.includes("version !== recognitionVersion"),
  "Late microphone results must be ignored after sign-out and account changes.");
assert.ok(personal.includes("listPersonalSigns") && personal.includes("deletePersonalSign") && personal.includes("updatePersonalSign"),
  "Personal sign manager is missing list, deactivate, or delete operations.");
assert.ok(libraryBrowser.includes("loadVersion") && libraryBrowser.includes("language !=="),
  "Sign library must ignore stale results after a sign-language change.");
assert.ok(libraryBrowser.includes("listPublishedSigns") && libraryBrowser.includes("sign-library-search"),
  "Published sign library browser is not connected to the public sign collection.");
assert.ok(account.includes("loadVersion") && account.includes("getCurrentUser()?.id !== user.id"),
  "Account settings must ignore stale responses after sign-out or account switching.");
assert.ok(account.includes("updateProfile") && account.includes("displayName") && account.includes("savePreferences") && account.includes("speechEnabled") && account.includes("speechRate") && account.includes("preferred_language"),
  "Account preference controls are not connected to the data adapter.");
assert.ok(account.includes('exportButton?.addEventListener("click"') &&
  account.includes("listAllConversations()") && account.includes("listAllPersonalSigns()") &&
  account.includes("listAllMessages(conversation.id)") && account.includes("Export cancelled because the signed-in account changed") &&
  account.includes("personal_signs: personalSigns || []") &&
  account.includes("All available pages were read"),
  "Account export must include every paginated owner-scoped conversation, message, and personal sign, and cancel on account changes.");
assert.ok(account.indexOf("savePreferences") < account.indexOf("updateProfile"),
  "Account preferences must save before the profile auth refresh to avoid overwriting pending changes.");
assert.ok(account.includes("const settingsSnapshot = {") &&
  account.includes("const isOriginalAccountActive = () =>") &&
  account.includes("if (!isOriginalAccountActive()) return;") &&
  account.includes("saveButton.disabled = !providerReady() || !window.SignTalkBackend.getCurrentUser();"),
  "An in-flight settings save must use the original account's captured values, stop before a second write after an account switch, and preserve the disabled state after sign-out.");
assert.ok(account.includes("enabled: false, rate: 0.9") && account.includes('displayName.value = ""'),
  "Account-specific settings must be cleared when a user signs out.");
assert.ok(visualizer.includes("renderVersion") && visualizer.includes("currentOwnerId() !== ownerId"),
  "Speech sign cues must ignore stale personal sign results after sign-out and account changes.");
assert.ok(visualizer.includes("drawHand") && visualizer.includes("listPublishedSigns") && visualizer.includes("animateHand"),
  "Speech-to-sign visual cues are not connected to the sign library or temporal animation.");
assert.ok(visualizer.includes("cachedOwnerId") && visualizer.includes("currentOwnerId() !== ownerId") &&
  visualizer.includes("currentOwnerId() !== ownerId || !ownerId") &&
  visualizer.includes("point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1"),
  "Speech-to-sign personal sign caching must be account-scoped and reject invalid wrist-relative landmarks.");
assert.ok(gestures.includes("event.key === \"Escape\"") && gestures.includes("custom-name") && gestures.includes("aria-hidden"),
  "Sign training modal must manage focus and support Escape dismissal.");
assert.ok(gestures.includes("cameraStartPromise") && gestures.includes("finally"),
  "Camera startup must be serialized across rapid sign-in/sign-out changes.");
assert.ok(gestures.includes("gestureLibraryLoadVersion") && gestures.includes("isCurrentLoad()"),
  "Gesture library loads must ignore stale results after sign-out or account switching.");
assert.ok(gestures.includes("captureTemporalLandmarks") && gestures.includes("landmarkFrames") && gestures.includes("Training was cancelled because the account changed or signed out"),
  "Personal sign training does not capture temporal landmark sequences.");
assert.ok(gestures.includes("const trainingUserId =") &&
  gestures.includes("const ensureTrainingAccount = () =>") &&
  gestures.includes("ensureTrainingAccount();") &&
  gestures.includes("sessionData?.session?.user?.id !== trainingUserId"),
  "Personal-sign training must stop when the original account changes and must not save samples into a different account.");
assert.ok(gestures.includes("stableFrames = 0;") && gestures.includes("lastDetected = null;") &&
  /currentLandmarks = null;\s*stableFrames = 0;\s*lastDetected = null;/.test(gestures),
  "Gesture stability must reset when hand tracking is lost to prevent stale detections.");
assert.ok(readFileSync("pocketbase-client.js", "utf8").includes("landmark_frames"),
  "PocketBase personal sign adapter does not persist temporal frames.");

const firebaseAdapter = readFileSync("firebase-client.js", "utf8");
assert.ok(firebaseAdapter.includes("function validLandmarkPoint(point)") &&
  firebaseAdapter.includes("point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1") &&
  firebaseAdapter.includes("function validLandmarkFrame(frame)") &&
  firebaseAdapter.includes("landmarkFrames.some(frame=>!validLandmarkFrame(frame))"),
  "Firebase personal-sign writes must reject malformed, out-of-range, or incorrectly sized landmark samples before reaching Firestore.");
assert.ok(firebaseAdapter.includes("Number.isSafeInteger(cleanSequence)") &&
  firebaseAdapter.includes("Message language must be a valid 2–12 character language code.") &&
  firebaseAdapter.includes("Conversation title must contain 1–160 characters.") &&
  firebaseAdapter.includes("Conversation metadata contains unsupported fields."),
  "Firebase conversation and message writes must reject invalid sequence numbers, language codes, titles, and metadata before Firestore writes.");
const backendBridge = readFileSync("backend-bridge.js", "utf8");

const firebaseRulesTest = readFileSync("scripts/firebase-rules-test.cjs", "utf8");
const firebaseConfig = readFileSync("sign-talk-config.js", "utf8");
const releaseReadiness = readFileSync("docs/RELEASE_READINESS.md", "utf8");
const firebaseSetup = readFileSync("docs/FIREBASE_SPARK_SETUP.md", "utf8");
assert.ok(backendBridge.includes("config?.apiKey && config?.authDomain && config?.projectId && config?.appId") &&
  firebaseAdapter.includes("!config?.apiKey || !config?.authDomain || !config?.projectId || !config?.appId"),
  "Firebase must not be selected or initialized until all required public Web App configuration fields are present.");
assert.ok(firebaseConfig.includes('authProvider: "firebase"') &&
  firebaseConfig.includes('projectId: "signtalk-ai-d570c"') &&
  firebaseConfig.includes('appId: "1:113104928241:web:e82caecc1320ff90ca1850"') &&
  releaseReadiness.includes("Firebase Authentication + Cloud Firestore") &&
  releaseReadiness.includes("free **Spark** plan") &&
  !releaseReadiness.includes("paid Starter web service") &&
  firebaseSetup.includes("Do not upgrade to Blaze"),
  "The configured feature branch must select the verified Firebase Web App configuration and document only the selected free Firebase architecture.");

assert.ok(!/console\\.(?:log|info|debug|warn|error)\\([^\\n]*,\\s*error\\s*\\)/.test(firebaseAdapter),
  "Firebase diagnostics must not expose raw authentication or profile error objects.");
const firestoreIndexes = JSON.parse(readFileSync("firestore.indexes.json", "utf8"));
assert.ok(html.includes('src="https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js"') &&
  html.includes('src="firebase-client.js"') && html.includes('src="backend-bridge.js"'),
  "Firebase SDK and adapter must load before the authentication and application scripts.");
assert.ok(firebaseAdapter.includes("createUserWithEmailAndPassword") &&
  firebaseAdapter.includes("signInWithEmailAndPassword") &&
  firebaseAdapter.includes("sendPasswordResetEmail"),
  "Firebase authentication must support signup, sign-in, and password recovery without email verification.");
assert.ok(firebaseAdapter.includes('.where("owner_id","==",user.uid)') &&
  firebaseAdapter.includes('.where("owner_id", "==", user.uid)'),
  "Private Firestore collection queries and bulk deletes must constrain owner_id to the signed-in user.");
assert.ok(["conversations","personal_signs","messages","sign_library"].every((name) =>
  firestoreIndexes.indexes.some((index) => index.collectionGroup === name)),
  "Firestore composite indexes must cover the app's private collections and public sign library.");
assert.ok(firebaseAdapter.includes("listConversations") && firebaseAdapter.includes("saveMessage") &&
  firebaseAdapter.includes("savePersonalSign") && firebaseAdapter.includes("listPublishedSigns") &&
  firebaseAdapter.includes("savePreferences"),
  "Firebase adapter is missing a required account, conversation, sign, or preference operation.");
assert.ok(firebaseAdapter.includes("function normalizeSignLanguage") &&
  firebaseAdapter.includes('["mixed","speech_to_text","sign_to_text"]') &&
  firebaseAdapter.includes("Sign name must be 1–100 characters.") &&
  firebaseAdapter.includes("Display name must be 1–100 characters.") &&
  firebaseAdapter.includes('checkSize({landmarks},"Training sample")'),
  "Firebase adapter must validate profile, conversation, and personal-sign data before writes.");
assert.ok(!firebaseAdapter.includes("!credential.user.emailVerified") &&
  !firebaseAdapter.includes("Please verify your email address before signing in."),
  "Firebase sign-in must not block accounts based on email verification status.");
assert.ok(firebaseRulesTest.includes("assertFails(deleteDoc(doc(stranger") &&
  firebaseRulesTest.includes("missing-parent/messages/orphan") &&
  firebaseRulesTest.includes("owner-forbidden") &&
  firebaseRulesTest.includes("anonymous-forbidden") &&
  firebaseRulesTest.includes("email_verified: false") &&
  firebaseRulesTest.includes("Updated without email verification"),
  "Firestore Emulator tests must cover owner isolation, signed-in unverified access, orphan-message denial, and public-library write denial.");
assert.ok(firestoreRules.includes("request.auth.uid == uid") && !firestoreRules.includes("email_verified") &&
  firestoreRules.includes("request.resource.data.owner_id == uid") &&
  firestoreRules.includes("resource.data.owner_id == uid") &&
  firestoreRules.includes("resource.data.is_published == true") &&
  firestoreRules.includes("request.resource.data.keys().hasAll(['display_name', 'sign_language', 'created_at'])") &&
  firestoreRules.includes("request.resource.data.created_at is timestamp") &&
  firestoreRules.includes("function validPreferences(value)") &&
  firestoreRules.includes("request.resource.data.diff(resource.data).affectedKeys().hasOnly(['display_name', 'sign_language', 'preferences'])") &&
  firestoreRules.includes("value.speech_rate <= 2") &&
  firestoreRules.includes("allow create, update, delete: if false"),
  "Firestore rules must enforce per-user ownership, complete typed signup profiles, and published-only public signs.");
assert.ok(backendBridge.includes("provider === \"firebase\"") &&
  backendBridge.includes("config?.apiKey && config?.authDomain && config?.projectId && config?.appId") &&
  backendBridge.includes("provider === \"pocketbase\""),
  "Provider bridge must select only a fully configured backend.");
assert.ok(firebaseConfig.includes('authProvider: "firebase"') &&
  firebaseConfig.includes('projectId: "signtalk-ai-d570c"') &&
  firebaseConfig.includes('appId: "1:113104928241:web:e82caecc1320ff90ca1850"') &&
  firebaseConfig.includes('pocketbaseUrl: ""'),
  "The feature branch must select the configured Firebase project and must not silently select PocketBase.");
assert.ok(auth.includes("usesFirebaseAuth") && auth.includes("SignTalkFirebase") &&
  auth.includes("signInUser(email, password)"),
  "Auth forms must route Firebase authentication through the Firebase adapter.");
assert.ok(!auth.includes('mode==="verifyemail"') && auth.includes('mode==="resetpassword"'),
  "Firebase account actions must retain password recovery without requiring email verification.");
assert.ok(firebaseAdapter.includes("authStateVersion") &&
  firebaseAdapter.includes("version!==authStateVersion") &&
  firebaseAdapter.includes("auth.currentUser?.uid!==user.uid") &&
  firebaseAdapter.includes("currentUser?.uid!==user.uid"),
  "Firebase auth callbacks must ignore stale profile reads after account switches and expose a user only after the matching profile is ready.");
assert.ok(visualizer.includes("window.SignTalkBackend.listPublishedSigns") &&
  visualizer.includes("window.SignTalkBackend.listPersonalSigns"),
  "Speech-to-sign visual cues must use the provider-neutral backend adapter.");

const firebaseExport = firebaseAdapter.split("window.SignTalkFirebase=Object.freeze({")[1]?.split("});")[0] || "";
const firebaseExportedMethods = firebaseExport.split(",").map((method) => method.trim());
const firebaseRequiredMethods = [
  "signUp", "signIn", "signOut", "requestPasswordReset", "confirmPasswordReset",
  "onAuthChange", "getCurrentUser",
  "createConversation", "listConversations", "listAllConversations", "saveMessage", "listMessages",
  "listAllMessages", "updateConversation", "finishConversation", "deleteConversation", "savePersonalSign",
  "listPersonalSigns", "listAllPersonalSigns", "updatePersonalSign", "deletePersonalSign", "listPublishedSigns",
  "updateProfile", "getPreferences", "savePreferences",
];
assert.ok(firebaseRequiredMethods.every((method) => firebaseExportedMethods.includes(method)),
  "Firebase adapter must export every operation used by authentication, saved conversations, personal signs, library, and account settings.");
assert.ok(firebaseAdapter.includes("async function readAllPages") &&
  firebaseAdapter.includes("pageQuery.startAfter(cursor)") &&
  account.includes("listAllConversations()") &&
  account.includes("listAllMessages(conversation.id)") &&
  account.includes("listAllPersonalSigns()") &&
  account.includes("No partial export was downloaded."),
  "Account export must page through every conversation, message, and personal sign and fail closed when complete pagination is unavailable.");
assert.ok(firebaseAdapter.includes('userRef(user.uid).collection("conversations")') &&
  firebaseAdapter.includes('userRef(user.uid).collection("personal_signs")') &&
  firestoreRules.includes("match /users/{uid}") &&
  firestoreRules.includes("match /conversations/{cid}") &&
  firestoreRules.includes("match /personal_signs/{sid}"),
  "Firebase private data paths must remain nested under the authenticated user's Firestore document and match the ownership rules.");
assert.ok(firebaseAdapter.includes('collection("sign_library")') &&
  firestoreRules.includes("match /sign_library/{sid}") &&
  firebaseAdapter.includes('.where("is_published","==",true)'),
  "Firebase public sign-library reads must target only published root-level records.");
const legacyGestureWriter = readFileSync("netlify/functions/update-gesture.mjs", "utf8");
const legacyGestureReader = readFileSync("netlify/functions/get-gestures.mjs", "utf8");
const legacyGestureAuth = readFileSync("netlify/functions/_shared/supabase-auth.mjs", "utf8");
const legacyGestureAudit = readFileSync("docs/LEGACY_GESTURE_ENDPOINT_AUDIT.md", "utf8");
assert.ok(legacyGestureWriter.includes("MAX_BODY_BYTES = 16 * 1024") &&
  legacyGestureWriter.includes("MAX_GESTURE_NAME_LENGTH = 100") &&
  legacyGestureWriter.includes("MAX_GESTURES_PER_USER = 200"),
  "Private gesture writes must enforce request-size, name-length, and per-user limits.");
assert.ok(legacyGestureWriter.includes("verifySupabaseUser(req)") &&
  legacyGestureWriter.includes("users/${user.id}/gestures") &&
  legacyGestureWriter.includes("req.method !== \"POST\""),
  "Private gesture writes must verify the bearer token server-side and use the verified user's private storage key.");
assert.ok(legacyGestureWriter.includes("points.length !== 21") &&
  legacyGestureWriter.includes("Number.isFinite(point.x)") &&
  legacyGestureWriter.includes("Number.isFinite(point.y)") &&
  legacyGestureWriter.includes("Invalid JSON body"),
  "Private gesture writes must validate JSON and exactly 21 finite landmark points.");
assert.ok(legacyGestureAuth.includes("/auth/v1/user") &&
  legacyGestureAuth.includes("Authorization: `Bearer ${match[1]}`") &&
  legacyGestureReader.includes("verifySupabaseUser(req)") &&
  legacyGestureReader.includes("users/${user.id}/gestures"),
  "Private gesture reads must be scoped to the identity verified by Supabase Auth.");
assert.ok(legacyGestureReader.includes('req.method !== "GET"') &&
  !legacyGestureWriter.includes("details: error.message") &&
  legacyGestureAudit.includes("SUPABASE_PUBLISHABLE_KEY"),
  "Gesture endpoints must be method-restricted, avoid exposing internal errors, and document required server environment.");
assert.ok(gestures.includes('fetch("/.netlify/functions/update-gesture"') &&
  gestures.includes('fetch("/.netlify/functions/get-gestures"') &&
  gestures.includes("Authorization: `Bearer ${accessToken}`") &&
  gestures.includes("fetchLegacyGestures") &&
  gestures.includes('authProvider === "supabase"'),
  "The browser training and recognition flow must use authenticated private gesture requests.");
console.log("Frontend and Firebase integration smoke checks passed.");
