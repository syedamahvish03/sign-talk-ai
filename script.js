const videoElement = document.querySelector(".input_video");
const canvasElement = document.querySelector(".output_canvas");
const canvasCtx = canvasElement.getContext("2d");
const gestureDisplay = document.getElementById("gesture-display");
const historyList = document.getElementById("conversation-history");
const audioBtn = document.querySelector(".voice-toggle");
const speakEditedButton = document.getElementById("speak-edited-text");
const mainSentenceElement = document.getElementById("main-sentence-text");

let gestureLibrary = [];
let currentLandmarks = null;
const parsedGestureCache = new WeakMap();
let isAudioEnabled = false;
let speechOutputRate = 0.9;
let speechOutputLanguage = "en-IN";
let currentMode = "alpha";
let isTraining = false;
let lastDetected = null;
let stableFrames = 0;
function updateTrainingPrivacyNotice() {
  const notice = document.querySelector(".training-privacy-note");
  const cameraNotice = document.querySelector(".camera-privacy-note");
  const usesPrivateCloudAccount = ["supabase", "pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider);
  if (notice) {
    notice.textContent = usesPrivateCloudAccount
      ? "Training saves normalized hand-landmark coordinates and short movement samples to your private account. Camera video is processed in your browser and is not uploaded."
      : "Legacy training saves normalized hand-landmark samples to a shared library that may be visible to other users. Camera video is processed in your browser and is not uploaded. Private sign storage is used when a cloud account backend is enabled.";
  }
  if (cameraNotice) {
    cameraNotice.textContent = usesPrivateCloudAccount
      ? "Camera frames are processed locally; raw video is not uploaded or stored. Only when you explicitly train a personal sign are normalized hand-landmark samples saved to your private account."
      : "Camera frames are processed locally; raw video is not uploaded or stored. Legacy sign training writes normalized hand-landmark samples to a shared library that may be visible to other users.";
  }
}

updateTrainingPrivacyNotice();
window.addEventListener("sign-talk-auth-change", updateTrainingPrivacyNotice);

const STABILITY_FRAMES = 25;
let sentenceWords = [];
let sentenceTimeout = null;
let lastSavedSignerText = "";
let gestureSessionOwnerId = window.currentUser?.id || window.currentUser?.uid || null;


// --- STABILITY CONFIGURATION ---
let lastDetectedWord = "";
let stabilityCounter = 0;
const STABILITY_THRESHOLD = 8; // Number of frames a gesture must stay the same to count

// Audio Toggle
window.setSpeechOutputSettings = function({ enabled, rate, language } = {}) {
  if (typeof enabled === "boolean") isAudioEnabled = enabled;
  if (rate !== undefined) {
    const parsedRate = Number(rate);
    if (Number.isFinite(parsedRate)) speechOutputRate = Math.max(0.5, Math.min(2, parsedRate));
  }
  if (typeof language === "string" && /^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(language)) {
    speechOutputLanguage = language;
  }
  if (audioBtn) {
    audioBtn.innerText = isAudioEnabled ? "🔊 Audio: ON" : "🔇 Audio: OFF";
    audioBtn.setAttribute("aria-pressed", String(isAudioEnabled));
  }
  if (speakEditedButton) speakEditedButton.disabled = !isAudioEnabled;
  const preferenceToggle = document.getElementById("speech-output-enabled");
  if (preferenceToggle) preferenceToggle.checked = isAudioEnabled;
  const outputStatus = document.getElementById("speech-output-status");
  if (outputStatus) outputStatus.textContent = isAudioEnabled
    ? "Spoken output is on. Recognized signs and edited text can be spoken."
    : "Spoken output is off. Turn it on to hear recognized signs.";
};

audioBtn.onclick = () => {
  window.setSpeechOutputSettings({ enabled: !isAudioEnabled, rate: speechOutputRate });
};

/* function speak(text) {

    if (!isAudioEnabled || !text) return;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
}*/

let isSpeaking = false;

if (window.signTalkSpeechPreferences) {
  window.setSpeechOutputSettings(window.signTalkSpeechPreferences);
}

const speechLanguageControl = document.getElementById("speech-language");
if (speechLanguageControl) {
  speechLanguageControl.addEventListener("change", () => {
    window.setSpeechOutputSettings({ language: speechLanguageControl.value });
  });
}

let speechRequestId = 0;

function speak(text) {
  const cleanText = String(text || "").trim();
  const outputStatus = document.getElementById("speech-output-status");
  if (!cleanText) {
    if (outputStatus) outputStatus.textContent = "Enter or recognize some text before playing speech.";
    return;
  }
  if (!isAudioEnabled) {
    if (outputStatus) outputStatus.textContent = "Turn on spoken output in Account Settings or tap Audio: ON first.";
    return;
  }
  const engine = window.speechSynthesis;
  if (!engine || typeof window.SpeechSynthesisUtterance !== "function") {
    if (outputStatus) outputStatus.textContent = "Speech synthesis is unavailable in this browser. Try Chrome or enable text-to-speech on your device.";
    return;
  }

  const requestId = ++speechRequestId;
  engine.cancel();
  isSpeaking = false;
  const utterance = new window.SpeechSynthesisUtterance(cleanText);
  utterance.rate = speechOutputRate;
  utterance.lang = speechOutputLanguage;
  utterance.pitch = 1;
  utterance.volume = 1;
  const voices = engine.getVoices?.() || [];
  const languagePrefix = speechOutputLanguage.toLowerCase().split("-")[0];
  const matchingVoice = voices.find((voice) => voice.lang?.toLowerCase() === speechOutputLanguage.toLowerCase()) ||
    voices.find((voice) => voice.lang?.toLowerCase().startsWith(languagePrefix + "-"));
  if (matchingVoice) utterance.voice = matchingVoice;

  utterance.onstart = () => {
    if (requestId !== speechRequestId) return;
    isSpeaking = true;
    if (outputStatus) outputStatus.textContent = "Voice is playing…";
  };
  utterance.onend = () => {
    if (requestId !== speechRequestId) return;
    isSpeaking = false;
    if (outputStatus && isAudioEnabled) outputStatus.textContent = "Speech finished successfully.";
  };
  utterance.onerror = (event) => {
    if (requestId !== speechRequestId) return;
    isSpeaking = false;
    if (outputStatus) outputStatus.textContent = "Speech playback failed" +
      (event?.error ? " (" + event.error + ")" : "") +
      ". Check media volume and Android Text-to-speech voice installation.";
  };

  if (outputStatus) outputStatus.textContent = "Preparing voice…";
  // Chrome on Android can drop a new utterance if speak() follows cancel() immediately.
  engine.resume?.();
  window.setTimeout(() => {
    if (requestId !== speechRequestId || !isAudioEnabled) return;
    try {
      engine.resume?.();
      engine.speak(utterance);
    } catch (error) {
      isSpeaking = false;
      if (outputStatus) outputStatus.textContent = "Could not start speech playback: " + (error?.message || "unknown error");
    }
  }, 120);
}

window.speakSignTalkText = speak;

const speechTestButton = document.getElementById("speech-test-button");
if (speechTestButton) {
  speechTestButton.addEventListener("click", () => {
    const testStatus = document.getElementById("speech-test-status");
    if (!isAudioEnabled) {
      if (testStatus) testStatus.textContent = "Spoken output is currently off. Enable it above and save your settings first.";
      return;
    }
    if (testStatus) testStatus.textContent = "Playing a short voice test…";
    speak("Hello! Your Sign Talk AI voice is working.");
    if (!window.speechSynthesis || typeof window.SpeechSynthesisUtterance !== "function") {
      if (testStatus) testStatus.textContent = "This browser does not support speech output.";
      return;
    }
    const outputStatus = document.getElementById("speech-output-status");
    const checkPlayback = () => {
      if (testStatus && outputStatus?.textContent?.includes("failed")) {
        testStatus.textContent = outputStatus.textContent;
      } else if (testStatus && outputStatus?.textContent?.includes("successfully")) {
        testStatus.textContent = "Voice test completed. Did you hear the sample?";
      }
    };
    window.setTimeout(checkPlayback, 1800);
  });
}

if (speakEditedButton) {
  speakEditedButton.addEventListener("click", () => {
    const text = mainSentenceElement?.textContent?.trim() || "";
    if (!text || text === "---") return;
    clearTimeout(sentenceTimeout);
    sentenceTimeout = null;
    speak(text);
    if (text !== lastSavedSignerText) {
      const item = document.createElement("li");
      const strong = document.createElement("strong");
      strong.textContent = text;
      item.appendChild(strong);
      historyList.prepend(item);
      window.saveToHistoryFile?.(text, "signer", window.currentUser?.sign_language || "ISL");
      lastSavedSignerText = text;
    }
  });
}

mainSentenceElement?.addEventListener("input", () => {
  sentenceWords = mainSentenceElement.textContent.trim().split(/\s+/).filter(Boolean);
});

function setMode(mode) {
  currentMode = mode;
  sentenceWords = [];
  lastSavedSignerText = "";
  document.getElementById("sidebar-sentence-text").innerText = "---";
  document.getElementById("main-sentence-text").innerText = "---";
  document
    .getElementById("mode-alpha")
    .classList.toggle("active", mode === "alpha");
  document
    .getElementById("mode-sentence")
    .classList.toggle("active", mode === "sentence");
}

function acceptWord(word) {
  const language = window.currentUser?.sign_language || "ISL";
  if (currentMode === "alpha") {
    speak(word);
    const li = document.createElement("li");
    const strong = document.createElement("strong");
    strong.textContent = word;
    li.appendChild(strong);
    historyList.prepend(li);
    window.saveToHistoryFile?.(word, "signer", language);
  } else {
    if (!sentenceWords.length) lastSavedSignerText = "";
    sentenceWords.push(word);

    const full = sentenceWords.join(" ");
    document.getElementById("sidebar-sentence-text").innerText = full;
    document.getElementById("main-sentence-text").innerText = full;
    clearTimeout(sentenceTimeout);
    sentenceTimeout = setTimeout(() => {
      const finalText = mainSentenceElement?.textContent?.trim() || full;
      speak(finalText);
      if (finalText !== lastSavedSignerText) {
        const sentenceItem = document.createElement("li");
        const sentenceText = document.createElement("strong");
        sentenceText.textContent = finalText;
        sentenceItem.appendChild(sentenceText);
        historyList.prepend(sentenceItem);
        window.saveToHistoryFile?.(finalText, "signer", language);
        lastSavedSignerText = finalText;
      }
      sentenceWords = [];
    }, 3000);
  }
}

function identify(landmarks) {
  if (!landmarks || gestureLibrary.length === 0) return "Show Hand";
  const base = landmarks[0];
  const rel = landmarks.map((p) => ({ x: p.x - base.x, y: p.y - base.y }));
  let best = "Show Hand";
  let min = 0.08;

  if (!Array.isArray(gestureLibrary)) {
    gestureLibrary = [];
  }

  gestureLibrary.forEach((gesture) => {
    if (!gesture || typeof gesture !== "object") return;
    let saved = parsedGestureCache.get(gesture);
    if (saved === undefined) {
      saved = null;
      if (gesture.points_json && gesture.points_json !== "[]") {
        try {
          const parsed = JSON.parse(gesture.points_json);
          if (Array.isArray(parsed) && parsed.length === 21 &&
              parsed.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y))) {
            saved = parsed;
          }
        } catch (_) {
          // Invalid library samples are ignored and cached to avoid reparsing every video frame.
        }
      }
      parsedGestureCache.set(gesture, saved);
    }
    if (!saved) return;

    let distance = 0;
    for (let i = 0; i < 21; i++) {
      distance += Math.hypot(rel[i].x - saved[i].x, rel[i].y - saved[i].y);
    }
    distance /= 21;
    if (distance < min) {
      min = distance;
      best = String(gesture.gesture_name || "").split("_v")[0] || "Show Hand";
    }
  });
  return best;
}

const hands = new Hands({
  locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/hands/${file}`,
});
hands.setOptions({
  maxNumHands: 1,
  modelComplexity: 0,
  minDetectionConfidence: 0.7,
  minTrackingConfidence: 0.7,
});

function getStableWord(currentWord) {
  if (currentWord === "Show Hand" || currentWord === "") {
    stabilityCounter = 0;
    return "";
  }

  if (currentWord === lastDetectedWord) {
    stabilityCounter++;
  } else {
    // Hand is moving/shifting - Reset counter
    stabilityCounter = 0;
    lastDetectedWord = currentWord;
  }

  // Only return the word if it has been solid for 8 frames (~0.2 seconds)
  if (stabilityCounter === STABILITY_THRESHOLD) {
    return currentWord;
  }
  return null;
}

hands.onResults((results) => {
  canvasElement.width = videoElement.videoWidth;
  canvasElement.height = videoElement.videoHeight;
  canvasCtx.save();
  canvasCtx.clearRect(0, 0, canvasElement.width, canvasElement.height);
  canvasCtx.drawImage(
    results.image,
    0,
    0,
    canvasElement.width,
    canvasElement.height,
  );

  if (results.multiHandLandmarks && results.multiHandLandmarks[0]) {
    currentLandmarks = results.multiHandLandmarks[0];
    canvasElement.classList.add("active");

    // DRAW VISUALS
    drawConnectors(canvasCtx, currentLandmarks, HAND_CONNECTIONS, {
      color: "#10b981",
      lineWidth: 4,
    });
    drawLandmarks(canvasCtx, currentLandmarks, {
      color: "#FFFFFF",
      lineWidth: 1,
      radius: 4,
    });

    const detected = identify(currentLandmarks);

    gestureDisplay.innerText = detected;

    if (detected !== "Show Hand" && !isTraining) {
      if (detected === lastDetected) {
        stableFrames++;

        if (stableFrames >= STABILITY_FRAMES) {
          acceptWord(detected);
          stableFrames = 0;
          lastDetected = null;
        }
      } else {
        lastDetected = detected;
        stableFrames = 0;
      }
    } else {
      stableFrames = 0;
      lastDetected = null;
    }
  } else {
    canvasElement.classList.remove("active");
    gestureDisplay.innerText = "Show Hand";
    currentLandmarks = null;
    stableFrames = 0;
    lastDetected = null;
  }

  canvasCtx.restore();
});

const camera = new Camera(videoElement, {
  onFrame: async () => {
    await hands.send({ image: videoElement });
  },
  width: 640,
  height: 480,
});

function toRecognitionGesture(sign) {
  const landmarks = Array.isArray(sign.landmarks)
    ? sign.landmarks
    : (() => {
        try { return JSON.parse(sign.points_json || "[]"); }
        catch (_) { return []; }
      })();
  return {
    gesture_name: sign.name || sign.gesture_name,
    points_json: JSON.stringify(landmarks),
    landmark_frames: sign.landmark_frames || [],
    duration_ms: sign.duration_ms || 0,
    frame_rate: sign.frame_rate || 0,
  };
}

let gestureLibraryLoadVersion = 0;

async function fetchLegacyGestures() {
  const headers = {};
  if (window.SIGNTALK_CONFIG?.authProvider === "supabase" && window.supabaseClient?.auth) {
    const { data } = await window.supabaseClient.auth.getSession();
    const token = data?.session?.access_token;
    if (token) headers.Authorization = `Bearer ${token}`;
  }
  const response = await fetch("/.netlify/functions/get-gestures", { headers });
  if (!response.ok) return [];
  const gestures = await response.json();
  return Array.isArray(gestures) ? gestures : [];
}

async function loadGesturesFromDB() {
  const version = ++gestureLibraryLoadVersion;
  const userId = window.currentUser?.id || null;
  const isCurrentLoad = () => version === gestureLibraryLoadVersion && (window.currentUser?.id || null) === userId;
  try {
    if (["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) && window.SignTalkBackend) {
      const [publishedSigns, personalSigns, legacyGestures] = await Promise.all([
        window.SignTalkBackend.listPublishedSigns().catch(() => []),
        window.SignTalkBackend.getCurrentUser()
          ? window.SignTalkBackend.listPersonalSigns().catch(() => [])
          : Promise.resolve([]),
        window.SIGNTALK_CONFIG?.includeLegacyGestures === false
          ? Promise.resolve([])
          : fetchLegacyGestures().catch(() => []),
      ]);

      if (!isCurrentLoad()) return;
      const legacy = Array.isArray(legacyGestures) ? legacyGestures : [];
      const shared = Array.isArray(publishedSigns) ? publishedSigns.map(toRecognitionGesture) : [];
      const personal = Array.isArray(personalSigns) ? personalSigns
        .filter((sign) => sign.is_active !== false)
        .map(toRecognitionGesture) : [];
      gestureLibrary = [...legacy, ...shared, ...personal];
      console.log("PocketBase and legacy gesture libraries loaded:", gestureLibrary.length);
      return;
    }

    const data = await fetchLegacyGestures();
    if (!isCurrentLoad()) return;
    if (Array.isArray(data)) {
      gestureLibrary = data;
      console.log("Gesture library loaded:", gestureLibrary.length);
    } else {
      console.log("Invalid gesture library response.");
      gestureLibrary = [];
    }
  } catch (err) {
    if (!isCurrentLoad()) return;
    console.error("Gesture library loading failed.");
    gestureLibrary = [];
  }
}

let cameraStarted = false;
let cameraStartPromise = null;
let cameraModeEnabled = true;

window.setSignTalkCameraMode = (enabled) => {
  cameraModeEnabled = Boolean(enabled);
  if (!cameraModeEnabled) {
    stopAuthenticatedCamera();
    return;
  }
  if (window.currentUser) startAuthenticatedCamera();
};

async function startAuthenticatedCamera() {
  if (cameraStarted || !window.currentUser || !cameraModeEnabled) return;
  if (cameraStartPromise) return cameraStartPromise;

  cameraStartPromise = (async () => {
    try {
      await camera.start();
      // A workspace switch or sign-out may happen while camera permission is pending.
      // Do not leave the camera running unless both the account and camera workspace are still active.
      if (!window.currentUser || !cameraModeEnabled) {
        if (typeof camera.stop === "function") camera.stop();
        const stream = videoElement.srcObject;
        if (stream?.getTracks) stream.getTracks().forEach((track) => track.stop());
        videoElement.srcObject = null;
        return;
      }
      cameraStarted = true;
    } catch (error) {
      console.error("Camera could not start.");
      gestureDisplay.textContent = "Camera permission required";
    } finally {
      cameraStartPromise = null;
    }
  })();

  return cameraStartPromise;
}

function stopAuthenticatedCamera() {
  try {
    if (cameraStarted && typeof camera.stop === "function") camera.stop();
    const stream = videoElement.srcObject;
    if (stream?.getTracks) stream.getTracks().forEach((track) => track.stop());
    videoElement.srcObject = null;
  } catch (error) {
    console.warn("Camera cleanup warning.");
  }
  cameraStarted = false;
  currentLandmarks = null;
  gestureDisplay.textContent = "Sign in to use the camera";
}

window.addEventListener("sign-talk-auth-change", async (event) => {
  const nextUser = event.detail?.user || null;
  const nextOwnerId = nextUser?.id || nextUser?.uid || null;
  const ownerChanged = gestureSessionOwnerId !== nextOwnerId;
  if (ownerChanged) {
    clearTimeout(sentenceTimeout);
    sentenceTimeout = null;
    sentenceWords = [];
    lastSavedSignerText = "";
    lastDetected = null;
    stableFrames = 0;
    stabilityCounter = 0;
    lastDetectedWord = "";
    const sidebarSentence = document.getElementById("sidebar-sentence-text");
    const mainSentence = document.getElementById("main-sentence-text");
    if (sidebarSentence) sidebarSentence.textContent = "---";
    if (mainSentence) mainSentence.textContent = "---";
    if (historyList) historyList.replaceChildren();
    window.speechSynthesis?.cancel();
    isSpeaking = false;
    isAudioEnabled = false;
    speechOutputRate = 0.9;
    speechOutputLanguage = "en-IN";
    if (audioBtn) audioBtn.innerText = "🔇 Audio: OFF";
    if (speakEditedButton) speakEditedButton.disabled = true;
    if (isTraining) {
      isTraining = false;
      closeModal(false);
    }
    stopAuthenticatedCamera();
  }
  gestureSessionOwnerId = nextOwnerId;
  await loadGesturesFromDB();
  if (nextUser && cameraModeEnabled) await startAuthenticatedCamera();
});

window.onload = async () => {
  await loadGesturesFromDB();
  if (window.currentUser && cameraModeEnabled) {
    await startAuthenticatedCamera();
    console.log("Authenticated gesture camera ready.");
  } else {
    gestureDisplay.textContent = window.currentUser ? "Camera paused for this workspace" : "Sign in to use the camera";
    console.log("Camera remains off until a user signs in.");
  }
};

function openModal() {
  if (!window.currentUser) {
    alert("Please sign in before training a personal sign.");
    return;
  }
  const modal = document.getElementById("customModal");
  modal.style.display = "block";
  modal.setAttribute("aria-hidden", "false");
  document.getElementById("custom-name")?.focus();
}
function closeModal(restoreFocus = true) {
  const modal = document.getElementById("customModal");
  if (!modal) return;
  modal.style.display = "none";
  modal.setAttribute("aria-hidden", "true");
  if (restoreFocus) document.querySelector(".add-btn")?.focus();
}
document.addEventListener("keydown", (event) => {
  const modal = document.getElementById("customModal");
  if (event.key === "Escape" && modal?.style.display === "block") closeModal();
});

window.addEventListener("sign-talk-auth-change", (event) => {
  if (!event.detail?.user) {
    isTraining = false;
    closeModal(false);
  }
});

async function captureTemporalLandmarks(frameCount = 12, intervalMs = 100) {
  const frames = [];
  let origin = null;
  for (let index = 0; index < frameCount; index++) {
    if (Array.isArray(currentLandmarks) && currentLandmarks.length === 21) {
      const wrist = currentLandmarks[0];
      if (!origin) origin = { x: wrist.x, y: wrist.y };
      const frame = currentLandmarks.map((point) => ({
        x: point.x - origin.x,
        y: point.y - origin.y,
      }));
      if (frame.every((point) => Number.isFinite(point.x) && Number.isFinite(point.y))) {
        frames.push(frame);
      }
    }
    if (index < frameCount - 1) {
      await new Promise((resolve) => setTimeout(resolve, intervalMs));
    }
  }
  return frames;
}

async function startCustomTraining() {
  const name = document.getElementById("custom-name").value.trim();
  if (!name) return alert("Enter word name");
  if (name.length > 100) return alert("Sign names must be 100 characters or fewer.");

  const useCloudAccount = ["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider);
  if (!window.currentUser) {
    return alert("Please sign in before saving a personal sign.");
  }
  const trainingUserId = window.currentUser.id || window.currentUser.uid || null;
  const backendUser = useCloudAccount ? window.SignTalkBackend?.getCurrentUser() : null;
  if (!trainingUserId || (useCloudAccount && backendUser?.id !== trainingUserId)) {
    return alert("Your account session is not ready. Please sign in again.");
  }
  const isTrainingAccountActive = () => {
    const currentUserId = window.currentUser?.id || window.currentUser?.uid || null;
    return currentUserId === trainingUserId &&
      (!useCloudAccount || window.SignTalkBackend.getCurrentUser()?.id === trainingUserId);
  };
  const ensureTrainingAccount = () => {
    if (!isTrainingAccountActive()) {
      throw new Error("Training was cancelled because the account changed or signed out.");
    }
  };

  isTraining = true;
  let savedCount = 0;
  try {
    for (let i = 1; i <= 3; i++) {
      ensureTrainingAccount();
      document.getElementById("modal-status").innerText =
        `Prepare to perform ${name} (${i}/3) in 3s...`;
      await new Promise((resolve) => setTimeout(resolve, 3000));

      if (!currentLandmarks || currentLandmarks.length !== 21) {
        document.getElementById("modal-status").innerText =
          "Hand not detected clearly. Keep your hand visible and try again.";
        continue;
      }

      document.getElementById("modal-status").innerText =
        `Move through ${name} now — recording movement (${i}/3)...`;
      const frames = await captureTemporalLandmarks(12, 100);
      ensureTrainingAccount();
      if (frames.length < 3) {
        document.getElementById("modal-status").innerText =
          "Hand tracking was interrupted. Keep your hand visible and repeat this sample.";
        continue;
      }
      const rel = frames[0];

      ensureTrainingAccount();
      if (useCloudAccount) {
        const user = window.SignTalkBackend.getCurrentUser();
        await window.SignTalkBackend.savePersonalSign({
          name: `${name}_v${i}`,
          languageCode: user.sign_language || "ISL",
          landmarks: rel,
          landmarkFrames: frames,
          durationMs: frames.length * 100,
          frameRate: 10,
          trainingVersion: i,
        });
        ensureTrainingAccount();
      } else {
        const { data: sessionData } = await window.supabaseClient.auth.getSession();
        ensureTrainingAccount();
        if (sessionData?.session?.user?.id !== trainingUserId) {
          throw new Error("Training was cancelled because the account changed or signed out.");
        }
        const accessToken = sessionData?.session?.access_token;
        if (!accessToken) throw new Error("Sign in again before saving personal signs.");
        const response = await fetch("/.netlify/functions/update-gesture", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${accessToken}`,
          },
          body: JSON.stringify({ name: `${name}_v${i}`, points: rel }),
        });
        if (!response.ok) throw new Error("Could not save the trained gesture.");
        ensureTrainingAccount();
      }
      savedCount++;
    }

    if (!savedCount) throw new Error("No valid hand samples were recorded. Please try again.");
    document.getElementById("modal-status").innerText = `Saved ${savedCount} training sample(s).`;
    await loadGesturesFromDB();
    window.dispatchEvent(new Event("sign-talk-personal-signs-updated"));
    closeModal();
  } catch (error) {
    console.error("Custom sign training failed.");
    document.getElementById("modal-status").innerText = error.message || "Training could not be saved.";
  } finally {
    isTraining = false;
  }
}
