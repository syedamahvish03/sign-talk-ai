(() => {
  "use strict";

  const userLabel = document.getElementById("account-settings-user");
  const signLanguage = document.getElementById("sign-language-select");
  const displayName = document.getElementById("display-name-setting");
  const saveButton = document.getElementById("save-account-settings");
  const exportButton = document.getElementById("export-account-data");
  const deleteAccountButton = document.getElementById("delete-account-button");
  const deleteAccountPassword = document.getElementById("delete-account-password");
  const deleteAccountConfirmation = document.getElementById("delete-account-confirmation");
  const deleteAccountStatus = document.getElementById("delete-account-status");
  const status = document.getElementById("account-settings-status");
  const speechLanguage = document.getElementById("speech-language");
  const speechOutputEnabled = document.getElementById("speech-output-enabled");
  const speechOutputRate = document.getElementById("speech-output-rate");
  if (!userLabel || !signLanguage || !saveButton || !status) return;

  let loadVersion = 0;

  function providerReady() {
    return ["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) &&
      Boolean(window.SignTalkBackend);
  }

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  async function loadAccountSettings() {
    const version = ++loadVersion;
    if (!providerReady()) {
      userLabel.textContent = "Account preference sync is staged for the cloud backend.";
      signLanguage.disabled = true;
      if (displayName) displayName.disabled = true;
      saveButton.disabled = true;
      if (exportButton) exportButton.disabled = true;
      if (deleteAccountButton) deleteAccountButton.disabled = true;
      if (speechLanguage) speechLanguage.disabled = true;
      if (speechOutputEnabled) speechOutputEnabled.disabled = true;
      if (speechOutputRate) speechOutputRate.disabled = true;
      setStatus("Settings will be available after the cloud backend is configured.");
      return;
    }

    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      userLabel.textContent = "Sign in to manage your preferences.";
      signLanguage.disabled = true;
      if (displayName) {
        displayName.disabled = true;
        displayName.value = "";
      }
      signLanguage.value = "ISL";
      saveButton.disabled = true;
      if (exportButton) exportButton.disabled = true;
      if (deleteAccountButton) deleteAccountButton.disabled = true;
      if (speechLanguage) speechLanguage.disabled = true;
      if (speechOutputEnabled) {
        speechOutputEnabled.disabled = true;
        speechOutputEnabled.checked = false;
      }
      if (speechOutputRate) {
        speechOutputRate.disabled = true;
        speechOutputRate.value = "0.9";
      }
      if (speechLanguage) speechLanguage.value = "en-IN";
      window.signTalkSpeechPreferences = { enabled: false, rate: 0.9, language: "en-IN" };
      window.setSpeechOutputSettings?.(window.signTalkSpeechPreferences);
      setStatus("");
      return;
    }

    userLabel.textContent = [user.user_metadata?.display_name, user.email].filter(Boolean).join(" · ");
    signLanguage.disabled = false;
    if (displayName) displayName.disabled = false;
    saveButton.disabled = false;
    if (exportButton) exportButton.disabled = false;
    if (deleteAccountButton) deleteAccountButton.disabled = !(window.SIGNTALK_CONFIG?.authProvider === "firebase" && typeof window.SignTalkBackend.deleteAccount === "function");
    if (speechLanguage) speechLanguage.disabled = false;
    if (speechOutputEnabled) speechOutputEnabled.disabled = false;
    if (speechOutputRate) speechOutputRate.disabled = false;
    signLanguage.value = user.sign_language || "ISL";
    if (displayName) displayName.value = user.user_metadata?.display_name || "";
    signLanguage.dispatchEvent(new Event("change"));

    try {
      const preferences = await window.SignTalkBackend.getPreferences();
      if (version !== loadVersion || window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
      if (preferences?.preferred_language && speechLanguage) {
        speechLanguage.value = preferences.preferred_language;
      }
      if (speechOutputEnabled) speechOutputEnabled.checked = Boolean(preferences?.speech_enabled);
      if (speechOutputRate) speechOutputRate.value = String(preferences?.speech_rate || 0.9);
      window.signTalkSpeechPreferences = {
        enabled: Boolean(preferences?.speech_enabled),
        rate: Number(preferences?.speech_rate || 0.9),
        language: preferences?.preferred_language || speechLanguage?.value || "en-IN",
      };
      window.setSpeechOutputSettings?.(window.signTalkSpeechPreferences);
      setStatus("Your preferences are ready.");
    } catch (error) {
      if (version === loadVersion && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        setStatus(error.message || "Could not load preferences.", true);
      }
    }
  }

  exportButton?.addEventListener("click", async () => {
    if (!providerReady()) {
      setStatus("Cloud account storage is not configured, so there is no cloud data to export.", true);
      return;
    }
    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      setStatus("Please sign in before exporting your data.", true);
      return;
    }
    const isOriginalAccountActive = () =>
      window.SignTalkBackend.getCurrentUser()?.id === user.id;
    exportButton.disabled = true;
    setStatus("Preparing your private account export…");
    try {
      const exportMethods = ["listAllConversations", "listAllMessages", "listAllPersonalSigns"];
      if (!exportMethods.every((method) => typeof window.SignTalkBackend[method] === "function")) {
        throw new Error("Complete paginated export is not supported by the active account provider. No partial export was downloaded.");
      }
      const [preferences, conversations, personalSigns] = await Promise.all([
        window.SignTalkBackend.getPreferences(),
        window.SignTalkBackend.listAllConversations(),
        window.SignTalkBackend.listAllPersonalSigns(),
      ]);
      if (!isOriginalAccountActive()) throw new Error("Export cancelled because the signed-in account changed.");
      const exportedConversations = [];
      for (const conversation of conversations) {
        if (!isOriginalAccountActive()) throw new Error("Export cancelled because the signed-in account changed.");
        const messages = await window.SignTalkBackend.listAllMessages(conversation.id);
        if (!isOriginalAccountActive()) throw new Error("Export cancelled because the signed-in account changed.");
        exportedConversations.push({ ...conversation, messages });
      }
      const payload = {
        schema_version: 2,
        exported_at: new Date().toISOString(),
        account: {
          id: user.id,
          email: user.email || "",
          display_name: user.user_metadata?.display_name || user.display_name || user.name || "",
          sign_language: user.sign_language || "ISL",
        },
        preferences: preferences || {},
        conversations: exportedConversations,
        personal_signs: personalSigns || [],
        completeness: {
          conversations: "All available pages were read from the active account provider.",
          messages: "All available pages were read for every exported conversation.",
          personal_signs: "All available pages were read from the active account provider.",
          pagination_page_size: 400,
          account_switch_checked: true,
          consistency: "Paginated reads are not a transactional point-in-time snapshot. Avoid editing account data while the export is running.",
        },
      };
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = "sign-talk-ai-data-" + new Date().toISOString().slice(0, 10) + ".json";
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatus("Your account data export has been prepared.");
    } catch (error) {
      if (isOriginalAccountActive()) setStatus(error.message || "Could not export account data.", true);
    } finally {
      exportButton.disabled = !providerReady() || !window.SignTalkBackend.getCurrentUser();
    }
  });

  deleteAccountButton?.addEventListener("click", async () => {
    if (window.SIGNTALK_CONFIG?.authProvider !== "firebase" ||
        typeof window.SignTalkBackend?.deleteAccount !== "function") {
      if (deleteAccountStatus) deleteAccountStatus.textContent = "Account deletion is not available for the selected account provider.";
      return;
    }
    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      if (deleteAccountStatus) deleteAccountStatus.textContent = "Please sign in again before deleting your account.";
      return;
    }
    if (deleteAccountConfirmation?.value.trim() !== "DELETE") {
      if (deleteAccountStatus) deleteAccountStatus.textContent = "Type DELETE exactly to confirm.";
      return;
    }
    if (!deleteAccountPassword?.value) {
      if (deleteAccountStatus) deleteAccountStatus.textContent = "Enter your current password to continue.";
      return;
    }
    if (!window.confirm("Permanently delete this account and its Firebase data? This cannot be undone.")) return;

    deleteAccountButton.disabled = true;
    if (deleteAccountStatus) deleteAccountStatus.textContent = "Reauthenticating and securely deleting your account data…";
    try {
      await window.SignTalkBackend.deleteAccount(deleteAccountPassword.value);
      if (deleteAccountPassword) deleteAccountPassword.value = "";
      if (deleteAccountConfirmation) deleteAccountConfirmation.value = "";
      if (deleteAccountStatus) deleteAccountStatus.textContent = "Your account and its Firebase data have been deleted.";
    } catch (error) {
      if (deleteAccountStatus) deleteAccountStatus.textContent = error.message || "Account deletion could not be completed. Your sign-in account should remain available for a retry.";
      deleteAccountButton.disabled = !window.SignTalkBackend.getCurrentUser();
    }
  });

  saveButton.addEventListener("click", async () => {
    if (!providerReady()) {
      setStatus("Cloud backend is not enabled yet.", true);
      return;
    }

    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      setStatus("Please sign in first.", true);
      return;
    }

    const settingsSnapshot = {
      displayName: displayName?.value ?? "",
      signLanguage: signLanguage.value,
      preferredLanguage: speechLanguage?.value || "en-IN",
      speechEnabled: Boolean(speechOutputEnabled?.checked),
      speechRate: Number(speechOutputRate?.value || 0.9),
    };
    const isOriginalAccountActive = () =>
      window.SignTalkBackend.getCurrentUser()?.id === user.id;

    saveButton.disabled = true;
    setStatus("Saving preferences…");
    try {
      if (speechLanguage || speechOutputEnabled || speechOutputRate) {
        await window.SignTalkBackend.savePreferences({
          ...(speechLanguage ? { preferredLanguage: settingsSnapshot.preferredLanguage } : {}),
          ...(speechOutputEnabled ? { speechEnabled: settingsSnapshot.speechEnabled } : {}),
          ...(speechOutputRate ? { speechRate: settingsSnapshot.speechRate } : {}),
        });
      }
      if (!isOriginalAccountActive()) return;

      const updatedUser = await window.SignTalkBackend.updateProfile({
        displayName: settingsSnapshot.displayName,
        signLanguage: settingsSnapshot.signLanguage,
      });
      if (!isOriginalAccountActive()) return;

      if (updatedUser) window.currentUser = updatedUser;
      window.signTalkSpeechPreferences = {
        enabled: settingsSnapshot.speechEnabled,
        rate: settingsSnapshot.speechRate,
        language: settingsSnapshot.preferredLanguage,
      };
      window.setSpeechOutputSettings?.(window.signTalkSpeechPreferences);
      setStatus("Account preferences saved.");
    } catch (error) {
      if (isOriginalAccountActive()) {
        setStatus(error.message || "Could not save preferences.", true);
      }
    } finally {
      saveButton.disabled = !providerReady() || !window.SignTalkBackend.getCurrentUser();
    }
  });

  window.addEventListener("sign-talk-auth-change", loadAccountSettings);
  loadAccountSettings();
})();
