(() => {
  "use strict";

  const search = document.getElementById("sign-library-search");
  const refreshButton = document.getElementById("refresh-sign-library");
  const list = document.getElementById("sign-library-list");
  const status = document.getElementById("sign-library-status");
  const languageSelect = document.getElementById("sign-language-select");
  if (!search || !refreshButton || !list || !status) return;

  let entries = [];
  let activeLanguage = "ISL";
  let loadVersion = 0;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  function showMessage(message) {
    list.replaceChildren();
    const item = document.createElement("li");
    item.textContent = message;
    list.appendChild(item);
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const filtered = entries.filter((entry) =>
      [entry.name, entry.description, entry.category]
        .some((value) => String(value || "").toLowerCase().includes(term)));

    list.replaceChildren();
    if (!filtered.length) {
      showMessage(term ? "No published signs match your search." : "No reviewed signs have been published for this language in the project yet. Your own trained signs are shown separately under My trained signs.");
      setStatus(`${entries.length} published sign(s) in ${activeLanguage}.`);
      return;
    }

    for (const entry of filtered) {
      const item = document.createElement("li");
      item.className = "sign-library-item";
      const heading = document.createElement("strong");
      heading.textContent = entry.name || "Unnamed sign";
      const description = document.createElement("p");
      description.textContent = entry.description || "No description has been added yet.";
      const meta = document.createElement("span");
      const frameCount = Array.isArray(entry.landmark_frames) ? entry.landmark_frames.length : 0;
      meta.textContent = [
        entry.category || activeLanguage,
        frameCount > 1 ? "Movement reference" : "Static pose reference",
      ].join(" · ");
      item.append(heading, description, meta);
      list.appendChild(item);
    }
    setStatus(`Showing ${filtered.length} of ${entries.length} published sign(s).`);
  }

  async function loadLibrary() {
    const version = ++loadVersion;
    if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) ||
        !window.SignTalkBackend) {
      entries = [];
      showMessage("The published sign library will be available when the cloud account service is configured.");
      setStatus("Library connection is not configured.");
      refreshButton.disabled = true;
      search.disabled = true;
      return;
    }

    activeLanguage = languageSelect?.value ||
      window.SignTalkBackend.getCurrentUser()?.sign_language || "ISL";
    refreshButton.disabled = true;
    setStatus(`Loading ${activeLanguage} sign library…`);
    try {
      const language = activeLanguage;
      const records = await window.SignTalkBackend.listPublishedSigns(language);
      if (version !== loadVersion || language !== (languageSelect?.value || window.SignTalkBackend.getCurrentUser()?.sign_language || "ISL")) return;
      entries = records;
      render();
    } catch (error) {
      if (version === loadVersion) {
        entries = [];
        showMessage(error.message || "Could not load the published sign library.");
        setStatus("Library could not be loaded.", true);
      }
    } finally {
      if (version === loadVersion) {
        refreshButton.disabled = false;
        search.disabled = false;
      }
    }
  }

  search.addEventListener("input", render);
  refreshButton.addEventListener("click", loadLibrary);
  languageSelect?.addEventListener("change", loadLibrary);
  window.addEventListener("sign-talk-auth-change", loadLibrary);
  loadLibrary();
})();
