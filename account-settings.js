(() => {
  "use strict";

  const userLabel = document.getElementById("account-settings-user");
  const signLanguage = document.getElementById("sign-language-select");
  const saveButton = document.getElementById("save-account-settings");
  const status = document.getElementById("account-settings-status");
  const speechLanguage = document.getElementById("speech-language");
  if (!userLabel || !signLanguage || !saveButton || !status) return;

  function providerReady() {
    return window.SIGNTALK_CONFIG?.authProvider === "pocketbase" &&
      Boolean(window.SignTalkPocketBase) && Boolean(window.SIGNTALK_CONFIG?.pocketbaseUrl);
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  async function loadAccountSettings() {
    if (!providerReady()) {
      userLabel.textContent = "Account preference sync is staged for the PocketBase backend.";
      signLanguage.disabled = true;
      saveButton.disabled = true;
      setStatus("Settings will be available after the backend migration is enabled.");
      return;
    }

    const user = window.SignTalkPocketBase.getCurrentUser();
    if (!user) {
      userLabel.textContent = "Sign in to manage your preferences.";
      signLanguage.disabled = true;
      saveButton.disabled = true;
      setStatus("");
      return;
    }

    userLabel.textContent = [user.user_metadata?.display_name, user.email].filter(Boolean).join(" · ");
    signLanguage.disabled = false;
    saveButton.disabled = false;
    signLanguage.value = user.sign_language || "ISL";

    try {
      const preferences = await window.SignTalkPocketBase.getPreferences();
      if (preferences?.preferred_language && speechLanguage) {
        speechLanguage.value = preferences.preferred_language;
      }
      setStatus("Your preferences are ready.");
    } catch (error) {
      setStatus(error.message || "Could not load preferences.", true);
    }
  }

  saveButton.addEventListener("click", async () => {
    if (!providerReady()) {
      setStatus("PocketBase is not enabled yet.", true);
      return;
    }

    const user = window.SignTalkPocketBase.getCurrentUser();
    if (!user) {
      setStatus("Please sign in first.", true);
      return;
    }

    saveButton.disabled = true;
    setStatus("Saving preferences…");
    try {
      await window.SignTalkPocketBase.updateProfile({
        signLanguage: signLanguage.value,
      });
      if (speechLanguage) {
        await window.SignTalkPocketBase.savePreferences({
          preferredLanguage: speechLanguage.value,
        });
      }
      setStatus("Account preferences saved.");
      window.dispatchEvent(new Event("sign-talk-auth-change"));
    } catch (error) {
      setStatus(error.message || "Could not save preferences.", true);
    } finally {
      saveButton.disabled = false;
    }
  });

  window.addEventListener("sign-talk-auth-change", loadAccountSettings);
  loadAccountSettings();
})();
