(() => {
  "use strict";

  const startButton = document.getElementById("speech-start-button");
  const stopButton = document.getElementById("speech-stop-button");
  const clearButton = document.getElementById("speech-clear-button");
  const saveButton = document.getElementById("speech-save-button");
  const languageSelect = document.getElementById("speech-language");
  const status = document.getElementById("speech-status");
  const transcript = document.getElementById("speech-transcript");
  if (!startButton || !stopButton || !languageSelect || !status || !transcript) return;

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  let recognition = null;
  let listening = false;
  let accountSignedOut = !window.currentUser;
  let speechOwnerId = window.currentUser?.id || window.currentUser?.uid || null;

  function clearTranscript() {
    transcript.dataset.finalText = "";
    transcript.textContent = "";
    if (saveButton) {
      saveButton.disabled = true;
      delete saveButton.dataset.savedText;
    }
    window.dispatchEvent(new CustomEvent("sign-talk-speech-result", {
      detail: { text: "", language: languageSelect.value || "en-IN" },
    }));
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  function setListening(value) {
    listening = value;
    startButton.disabled = value;
    stopButton.disabled = !value;
    startButton.textContent = value ? "Listening…" : "Start listening";
  }

  transcript.addEventListener("input", () => {
    if (accountSignedOut || !window.currentUser) return;
    const editedText = transcript.textContent.replace(/\\s+/g, " ").trim();
    transcript.dataset.finalText = editedText;
    if (saveButton) {
      saveButton.disabled = !editedText || saveButton.dataset.savedText === editedText;
    }
    window.dispatchEvent(new CustomEvent("sign-talk-speech-result", {
      detail: { text: editedText, language: recognition?.lang || languageSelect.value || "en-IN" },
    }));
  });

  if (!Recognition) {
    startButton.disabled = true;
    stopButton.disabled = true;
    setStatus("Speech recognition is not supported in this browser. Try a supported Chromium browser.", true);
    return;
  }

  let recognitionVersion = 0;
  function createRecognition() {
    const instance = new Recognition();
    const version = ++recognitionVersion;
    instance.continuous = true;
    instance.interimResults = true;
    instance.maxAlternatives = 1;

    instance.onstart = () => {
      if (version !== recognitionVersion) return;
      setListening(true);
      setStatus("Listening. Speak clearly; your transcript will appear below.");
    };

    instance.onresult = (event) => {
      if (version !== recognitionVersion || accountSignedOut || !window.currentUser) return;
      let interim = "";
      const completed = [];
      for (let index = event.resultIndex; index < event.results.length; index++) {
        const result = event.results[index];
        const text = result[0]?.transcript?.trim();
        if (!text) continue;
        if (result.isFinal) completed.push(text);
        else interim += (interim ? " " : "") + text;
      }

      if (completed.length) {
        const finalText = completed.join(" ").trim();
        const previous = transcript.dataset.finalText || "";
        const combined = [previous, finalText].filter(Boolean).join(" ").trim();
        transcript.dataset.finalText = combined;
        transcript.textContent = combined + (interim ? ` ${interim}` : "");
        if (saveButton) saveButton.disabled = !combined || saveButton.dataset.savedText === combined;
        if (typeof window.saveToHistoryFile === "function") window.saveToHistoryFile(finalText, "speaker", instance.lang);
        window.dispatchEvent(new CustomEvent("sign-talk-speech-result", {
          detail: { text: finalText, language: instance.lang },
        }));
      } else {
        transcript.textContent = (transcript.dataset.finalText || "") + (interim ? ` ${interim}` : "");
      }
    };

    instance.onerror = (event) => {
      if (version !== recognitionVersion) return;
      const messages = {
        "not-allowed": "Microphone permission was denied. Allow microphone access and try again.",
        "no-speech": "No speech was detected. Try speaking a little louder.",
        "audio-capture": "No microphone was found on this device.",
        "network": "The browser speech service is unavailable. Check your connection.",
      };
      setStatus(messages[event.error] || `Speech recognition error: ${event.error}`, true);
      setListening(false);
    };

    instance.onend = () => {
      if (version !== recognitionVersion) return;
      setListening(false);
      if (accountSignedOut) {
        setStatus("Microphone is off. Sign in to start a new conversation.");
      } else if (status.dataset.state !== "error") {
        setStatus("Stopped listening. Your transcript remains on this screen.");
      }
    };
    return instance;
  }

  recognition = createRecognition();
  startButton.disabled = !window.currentUser;
  if (clearButton) clearButton.disabled = !window.currentUser;

  startButton.addEventListener("click", () => {
    if (!window.currentUser) {
      setStatus("Sign in before using the microphone.", true);
      return;
    }
    if (listening) return;
    accountSignedOut = false;
    speechOwnerId = window.currentUser?.id || window.currentUser?.uid || null;
    recognition.lang = languageSelect.value || "en-IN";
    try {
      recognition.start();
    } catch (error) {
      setStatus(error.message || "Could not start speech recognition.", true);
    }
  });

  stopButton.addEventListener("click", () => {
    if (listening) recognition.stop();
  });

  clearButton?.addEventListener("click", () => {
    transcript.dataset.finalText = "";
    transcript.textContent = "";
    if (saveButton) { saveButton.disabled = true; delete saveButton.dataset.savedText; }
    window.dispatchEvent(new CustomEvent("sign-talk-speech-result", {
      detail: { text: "", language: recognition.lang || languageSelect.value || "en-IN" },
    }));
    setStatus("Transcript cleared.");
  });

  saveButton?.addEventListener("click", async () => {
    const text = transcript.dataset.finalText || "";
    if (!text) return;
    if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) || !window.SignTalkBackend) {
      setStatus("Cloud transcript saving will be available after the cloud backend is enabled.", true);
      return;
    }
    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      setStatus("Please sign in before saving a conversation.", true);
      return;
    }

    saveButton.disabled = true;
    setStatus("Saving transcript to your account…");
    let conversationId = null;
    try {
      const saveInput = {
        title: `Speech conversation · ${new Date().toLocaleString()}`,
        signLanguage: user.sign_language || "ISL",
        direction: "speech_to_text",
        messages: [{ content: text, sender: "speaker", language: languageSelect.value || "en-IN" }],
      };
      if (typeof window.SignTalkBackend.saveConversation === "function") {
        await window.SignTalkBackend.saveConversation(saveInput);
      } else {
        const conversation = await window.SignTalkBackend.createConversation(saveInput);
        conversationId = conversation.id;
        if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) {
          throw new Error("The account changed while saving. Sign in again to continue.");
        }
        await window.SignTalkBackend.saveMessage({
          conversationId: conversation.id,
          content: text,
          sender: "speaker",
          language: languageSelect.value || "en-IN",
          sequence: 1,
        });
        await window.SignTalkBackend.finishConversation(conversation.id);
      }
      if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
      saveButton.dataset.savedText = text;
      setStatus("Transcript saved securely to your account.");
      window.dispatchEvent(new Event("sign-talk-conversations-updated"));
    } catch (error) {
      if (conversationId && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        try { await window.SignTalkBackend.deleteConversation(conversationId); }
        catch (cleanupError) { console.error("Could not clean up incomplete speech conversation."); }
      }
      if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        saveButton.disabled = false;
        setStatus(error.message || "Could not save the transcript.", true);
      }
    }
  });

  window.addEventListener("sign-talk-auth-change", (event) => {
    const nextUser = event.detail?.user || null;
    const nextUserId = nextUser?.id || nextUser?.uid || null;
    if (nextUserId) {
      const accountChanged = Boolean(speechOwnerId && speechOwnerId !== nextUserId) ||
        (!speechOwnerId && Boolean(transcript.dataset.finalText));
      if (accountChanged) {
        accountSignedOut = true;
        if (listening) recognition.stop();
        setListening(false);
        recognition = createRecognition();
        clearTranscript();
      } else {
        accountSignedOut = false;
      }
      speechOwnerId = nextUserId;
      startButton.disabled = false;
      if (clearButton) clearButton.disabled = false;
      setStatus(accountChanged
        ? "Account changed. Start the microphone again to begin a new transcript."
        : "Microphone is off. Start listening when ready.");
      return;
    }
    speechOwnerId = null;
    accountSignedOut = true;
    startButton.disabled = true;
    stopButton.disabled = true;
    if (clearButton) clearButton.disabled = true;
    if (listening) recognition.stop();
    setListening(false);
    recognition = createRecognition();
    clearTranscript();
    setStatus("Microphone is off. Sign in to start a new conversation.");
  });

  window.getSignTalkSpeechTranscript = () => transcript.dataset.finalText || "";
})();
