(() => {
  "use strict";

  const list = document.getElementById("personal-signs-list");
  const refreshButton = document.getElementById("refresh-personal-signs");
  const status = document.getElementById("personal-signs-status");
  if (!list || !refreshButton || !status) return;

  let refreshVersion = 0;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  function addMessage(message) {
    list.replaceChildren();
    const item = document.createElement("li");
    item.textContent = message;
    list.appendChild(item);
  }

  function ready() {
    return ["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) &&
      
      Boolean(window.SignTalkBackend);
  }

  async function refresh() {
    const version = ++refreshVersion;
    list.replaceChildren();
    if (!ready()) {
      addMessage("Your trained signs will appear after the cloud backend is enabled.");
      refreshButton.disabled = true;
      return;
    }
    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      addMessage("Sign in to manage your personal signs.");
      refreshButton.disabled = true;
      return;
    }

    refreshButton.disabled = true;
    addMessage("Loading your trained signs…");
    try {
      const signs = await window.SignTalkBackend.listPersonalSigns();
      if (version !== refreshVersion || window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
      list.replaceChildren();
      if (!signs.length) {
        addMessage("No custom signs have been trained on this account yet. Use Train New Word to record your first sign; built-in references are listed separately in Sign library.");
        setStatus("");
        return;
      }

      const grouped = new Map();
      for (const sign of signs) {
        const baseName = String(sign.name || "Unnamed sign").replace(/_v\d+$/i, "");
        const key = `${sign.language_code || "ISL"}::${baseName.toLowerCase()}`;
        if (!grouped.has(key)) grouped.set(key, { name: baseName, language: sign.language_code || "ISL", samples: [] });
        grouped.get(key).samples.push(sign);
      }

      for (const group of grouped.values()) {
        const item = document.createElement("li");
        item.className = "personal-sign-item";
        const details = document.createElement("div");
        details.className = "personal-sign-details";
        const name = document.createElement("strong");
        name.textContent = group.name;
        const active = group.samples.some((sign) => sign.is_active !== false);
        const frameCount = Math.max(...group.samples.map((sign) =>
          Array.isArray(sign.landmark_frames) ? sign.landmark_frames.length : 0));
        const meta = document.createElement("span");
        meta.textContent = `${group.language} · ${group.samples.length} training sample(s) · ${frameCount > 1 ? `${frameCount} movement frames` : "static sample"} · ${active ? "active" : "inactive"}`;
        details.append(name, meta);

        const actions = document.createElement("div");
        actions.className = "personal-sign-actions";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "personal-sign-action";
        toggle.textContent = active ? "Deactivate" : "Activate";
        toggle.addEventListener("click", async () => {
          if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
          toggle.disabled = true;
          try {
            await Promise.all(group.samples.map((sign) =>
              window.SignTalkBackend.updatePersonalSign(sign.id, { isActive: !active })));
            if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
            setStatus("Personal sign updated.");
            window.dispatchEvent(new Event("sign-talk-personal-signs-updated"));
          } catch (error) {
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
              setStatus(error.message || "Could not update this sign.", true);
              toggle.disabled = false;
            }
          }
        });

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "personal-sign-action danger";
        remove.textContent = "Delete";
        remove.addEventListener("click", async () => {
          if (!window.confirm(`Delete "${group.name}" and its ${group.samples.length} training sample(s)? This cannot be undone.`)) return;
          if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
          remove.disabled = true;
          try {
            await Promise.all(group.samples.map((sign) =>
              window.SignTalkBackend.deletePersonalSign(sign.id)));
            if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
            setStatus("Personal sign deleted.");
            window.dispatchEvent(new Event("sign-talk-personal-signs-updated"));
          } catch (error) {
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
              setStatus(error.message || "Could not delete this sign.", true);
              remove.disabled = false;
            }
          }
        });

        actions.append(toggle, remove);
        item.append(details, actions);
        list.appendChild(item);
      }
      setStatus(`${grouped.size} personal sign(s) · ${signs.length} training sample(s).`);
    } catch (error) {
      if (version === refreshVersion && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        addMessage(error.message || "Could not load personal signs.");
        setStatus("Personal sign library could not be loaded.", true);
      }
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", refresh);
  window.addEventListener("sign-talk-auth-change", refresh);
  window.addEventListener("sign-talk-personal-signs-updated", refresh);
  refresh();
})();
