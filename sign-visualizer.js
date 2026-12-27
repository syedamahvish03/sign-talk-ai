(() => {
  "use strict";

  const container = document.getElementById("speech-sign-cues-list");
  if (!container) return;

  const CONNECTIONS = [
    [0, 1], [1, 2], [2, 3], [3, 4],
    [0, 5], [5, 6], [6, 7], [7, 8],
    [5, 9], [9, 10], [10, 11], [11, 12],
    [9, 13], [13, 14], [14, 15], [15, 16],
    [13, 17], [17, 18], [18, 19], [19, 20], [0, 17],
  ];

  let cachedSigns = null;
  let cachedLanguage = "";
  let cachedOwnerId = null;
  let renderVersion = 0;

  function currentOwnerId() {
    const user = window.SignTalkBackend?.getCurrentUser();
    return user?.id || user?.uid || null;
  }

  function normalize(value) {
    return String(value || "")
      .replace(/_v\d+$/i, "")
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "");
  }

  function showMessage(message) {
    container.replaceChildren();
    const text = document.createElement("p");
    text.className = "speech-sign-cues-empty";
    text.textContent = message;
    container.appendChild(text);
  }

  async function getSigns(languageCode) {
    if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) || !window.SignTalkBackend) {
      return [];
    }

    const user = window.SignTalkBackend.getCurrentUser();
    const ownerId = user?.id || user?.uid || null;
    if (cachedSigns && cachedLanguage === languageCode && cachedOwnerId === ownerId) return cachedSigns;
    const [published, personal] = await Promise.all([
      window.SignTalkBackend.listPublishedSigns(languageCode).catch(() => []),
      user ? window.SignTalkBackend.listPersonalSigns().catch(() => []) : Promise.resolve([]),
    ]);
    // A request started for one account must never populate another account's cache.
    if (currentOwnerId() !== ownerId) return [];
    const validLandmarks = (points) => Array.isArray(points) && points.length === 21 &&
      points.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
        point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1);
    const signs = [
      ...(Array.isArray(personal) ? personal.filter((sign) =>
        sign.is_active !== false && sign.language_code === languageCode) : []),
      ...(Array.isArray(published) ? published : []),
    ].filter((sign) => validLandmarks(sign.landmarks));

    cachedSigns = signs;
    cachedLanguage = languageCode;
    cachedOwnerId = ownerId;
    return signs;
  }

  function drawHand(canvas, landmarks, fixedBounds = null) {
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const width = canvas.width;
    const height = canvas.height;
    const padding = 22;
    const xs = landmarks.map((point) => point.x);
    const ys = landmarks.map((point) => point.y);
    const minX = fixedBounds?.minX ?? Math.min(...xs);
    const maxX = fixedBounds?.maxX ?? Math.max(...xs);
    const minY = fixedBounds?.minY ?? Math.min(...ys);
    const maxY = fixedBounds?.maxY ?? Math.max(...ys);
    const rangeX = Math.max(maxX - minX, 0.001);
    const rangeY = Math.max(maxY - minY, 0.001);
    const scale = Math.min((width - padding * 2) / rangeX, (height - padding * 2) / rangeY);
    const offsetX = (width - rangeX * scale) / 2;
    const offsetY = (height - rangeY * scale) / 2;
    const points = landmarks.map((point) => ({
      x: offsetX + (point.x - minX) * scale,
      y: offsetY + (point.y - minY) * scale,
    }));

    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#34d399";
    ctx.lineWidth = 4;
    for (const [from, to] of CONNECTIONS) {
      ctx.beginPath();
      ctx.moveTo(points[from].x, points[from].y);
      ctx.lineTo(points[to].x, points[to].y);
      ctx.stroke();
    }

    for (const point of points) {
      ctx.beginPath();
      ctx.arc(point.x, point.y, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = "#f8fafc";
      ctx.fill();
    }
  }

  function animateHand(canvas, frames, frameRate = 10) {
    if (!Array.isArray(frames) || frames.length < 2) return false;
    const safeFrames = frames.slice(0, 60).filter((frame) =>
      Array.isArray(frame) && frame.length === 21 &&
      frame.every((point) => point && Number.isFinite(point.x) && Number.isFinite(point.y) &&
        point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1));
    if (safeFrames.length < 2) return false;

    const allPoints = safeFrames.flat();
    const fixedBounds = {
      minX: Math.min(...allPoints.map((point) => point.x)),
      maxX: Math.max(...allPoints.map((point) => point.x)),
      minY: Math.min(...allPoints.map((point) => point.y)),
      maxY: Math.max(...allPoints.map((point) => point.y)),
    };
    let frameIndex = 0;
    const delay = Math.max(40, Math.min(1000, 1000 / (Number(frameRate) || 10)));
    const drawNext = () => {
      if (!canvas.isConnected) return;
      drawHand(canvas, safeFrames[frameIndex], fixedBounds);
      frameIndex = (frameIndex + 1) % safeFrames.length;
      window.setTimeout(drawNext, delay);
    };
    drawNext();
    return true;
  }

  function matchWords(words, signs) {
    const byName = new Map();
    for (const sign of signs) {
      const key = normalize(sign.name);
      if (key && !byName.has(key)) byName.set(key, sign);
    }

    const matches = [];
    const missing = [];
    for (let index = 0; index < words.length;) {
      let match = null;
      let consumed = 0;
      for (let length = Math.min(3, words.length - index); length >= 1; length--) {
        const phrase = words.slice(index, index + length).join(" ");
        const found = byName.get(normalize(phrase));
        if (found) {
          match = found;
          consumed = length;
          break;
        }
      }
      if (match) {
        matches.push({ spoken: words.slice(index, index + consumed).join(" "), sign: match });
        index += consumed;
      } else {
        missing.push(words[index]);
        index++;
      }
    }
    return { matches, missing };
  }

  async function renderCues(text) {
    const version = ++renderVersion;
    if (!text.trim()) {
      showMessage("Type a phrase above or start listening to find matching sign references.");
      return;
    }
    if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) || !window.SignTalkBackend) {
      showMessage("Sign references will be available after the cloud sign library is enabled.");
      return;
    }

    const user = window.SignTalkBackend.getCurrentUser();
    const ownerId = user?.id || user?.uid || null;
    if (!ownerId) {
      showMessage("Sign in to use your personal signs and the published sign library.");
      return;
    }
    const languageCode = user?.sign_language || "ISL";
    showMessage("Looking for exact word and phrase matches in " + languageCode + "…");

    try {
      const signs = await getSigns(languageCode);
      if (version !== renderVersion || currentOwnerId() !== ownerId || !ownerId) return;
      const words = text.trim().split(/\s+/).filter(Boolean).slice(0, 36);
      const { matches, missing } = matchWords(words, signs);
      container.replaceChildren();

      if (!matches.length) {
        showMessage("No exact sign matches were found. Check the Sign Library or train this word under Train a personal sign. We will not substitute an unrelated gesture.");
        return;
      }

      const cards = document.createElement("div");
      cards.className = "speech-sign-cue-grid";
      for (const item of matches) {
        const card = document.createElement("article");
        card.className = "speech-sign-cue-card";
        const title = document.createElement("strong");
        title.textContent = item.spoken;
        const canvas = document.createElement("canvas");
        canvas.width = 180;
        canvas.height = 180;
        canvas.setAttribute("aria-label", `Static hand pose for ${item.spoken}`);
        const sequence = Array.isArray(item.sign.landmark_frames)
          ? item.sign.landmark_frames
          : (() => {
              try { return JSON.parse(item.sign.landmark_frames || "[]"); }
              catch (_) { return []; }
            })();
        const animated = animateHand(canvas, sequence, item.sign.frame_rate);
        if (!animated) drawHand(canvas, item.sign.landmarks);
        const source = document.createElement("span");
        source.textContent = animated
          ? (item.sign.is_published ? "Animated published reference" : "Your animated personal sign")
          : (item.sign.is_published ? "Static published reference" : "Your static personal sign");
        card.append(title, canvas, source);
        cards.appendChild(card);
      }
      container.appendChild(cards);

      if (missing.length) {
        const note = document.createElement("p");
        note.className = "speech-sign-cues-empty";
        note.textContent = `No sign reference yet for: ${[...new Set(missing)].join(", ")}.`;
        container.appendChild(note);
      }
    } catch (error) {
      if (version === renderVersion) showMessage(error.message || "Could not load sign references.");
    }
  }

  window.addEventListener("sign-talk-speech-result", () => {
    const transcript = window.getSignTalkSpeechTranscript?.() || "";
    renderCues(transcript);
  });

  const cueInput = document.getElementById("sign-cue-test-text");
  const cueButton = document.getElementById("sign-cue-test-button");
  function runTypedCueTest() {
    const value = cueInput?.value?.trim() || "";
    if (!value) {
      showMessage("Enter a word or short phrase first.");
      cueInput?.focus();
      return;
    }
    renderCues(value);
  }
  cueButton?.addEventListener("click", runTypedCueTest);
  cueInput?.addEventListener("keydown", (event) => {
    if (event.key === "Enter") runTypedCueTest();
  });

  window.addEventListener("sign-talk-personal-signs-updated", () => {
    cachedSigns = null;
    cachedLanguage = "";
    cachedOwnerId = null;
    const transcript = window.getSignTalkSpeechTranscript?.() || "";
    if (transcript) renderCues(transcript);
  });

  window.addEventListener("sign-talk-auth-change", () => {
    renderVersion++;
    cachedSigns = null;
    cachedLanguage = "";
    cachedOwnerId = null;
    const transcript = window.getSignTalkSpeechTranscript?.() || "";
    if (transcript) renderCues(transcript);
  });

  showMessage("Speak a phrase to see matching sign references.");
})();
