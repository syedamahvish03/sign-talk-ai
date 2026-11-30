(() => {
  "use strict";

  const list = document.getElementById("personal-signs-list");
  const refreshButton = document.getElementById("refresh-personal-signs");
  const status = document.getElementById("personal-signs-status");
  if (!list || !refreshButton || !status) return;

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
    return window.SIGNTALK_CONFIG?.authProvider === "pocketbase" &&
      Boolean(window.SIGNTALK_CONFIG?.pocketbaseUrl) &&
      Boolean(window.SignTalkPocketBase);
  }

  async function refresh() {
    list.replaceChildren();
    if (!ready()) {
      addMessage("Your trained signs will appear after PocketBase is enabled.");
      refreshButton.disabled = true;
      return;
    }
    const user = window.SignTalkPocketBase.getCurrentUser();
    if (!user) {
      addMessage("Sign in to manage your personal signs.");
      refreshButton.disabled = true;
      return;
    }

    refreshButton.disabled = true;
    addMessage("Loading your trained signs…");
    try {
      const signs = await window.SignTalkPocketBase.listPersonalSigns();
      list.replaceChildren();
      if (!signs.length) {
        addMessage("No personal signs yet. Use Train New Word to add your first sign.");
        setStatus("");
        return;
      }

      for (const sign of signs) {
        const item = document.createElement("li");
        item.className = "personal-sign-item";
        const details = document.createElement("div");
        details.className = "personal-sign-details";
        const name = document.createElement("strong");
        name.textContent = String(sign.name || "Unnamed sign").replace(/_v\d+$/i, "");
        const meta = document.createElement("span");
        const frames = Array.isArray(sign.landmark_frames) ? sign.landmark_frames.length : 0;
        meta.textContent = `${sign.language_code || "ISL"} · ${frames > 1 ? `${frames} movement frames` : "static sample"} · ${sign.is_active === false ? "inactive" : "active"}`;
        details.append(name, meta);

        const actions = document.createElement("div");
        actions.className = "personal-sign-actions";
        const toggle = document.createElement("button");
        toggle.type = "button";
        toggle.className = "personal-sign-action";
        toggle.textContent = sign.is_active === false ? "Activate" : "Deactivate";
        toggle.addEventListener("click", async () => {
          toggle.disabled = true;
          try {
            await window.SignTalkPocketBase.updatePersonalSign(sign.id, {
              isActive: sign.is_active === false,
            });
            setStatus("Personal sign updated.");
            window.dispatchEvent(new Event("sign-talk-personal-signs-updated"));
            await refresh();
          } catch (error) {
            setStatus(error.message || "Could not update this sign.", true);
            toggle.disabled = false;
          }
        });

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "personal-sign-action danger";
        remove.textContent = "Delete";
        remove.addEventListener("click", async () => {
          if (!window.confirm(`Delete the trained sample "${sign.name}"? This cannot be undone.`)) return;
          remove.disabled = true;
          try {
            await window.SignTalkPocketBase.deletePersonalSign(sign.id);
            setStatus("Personal sign deleted.");
            window.dispatchEvent(new Event("sign-talk-personal-signs-updated"));
            await refresh();
          } catch (error) {
            setStatus(error.message || "Could not delete this sign.", true);
            remove.disabled = false;
          }
        });

        actions.append(toggle, remove);
        item.append(details, actions);
        list.appendChild(item);
      }
      setStatus(`${signs.length} personal training sample(s).`);
    } catch (error) {
      addMessage(error.message || "Could not load personal signs.");
      setStatus("Personal sign library could not be loaded.", true);
    } finally {
      refreshButton.disabled = false;
    }
  }

  refreshButton.addEventListener("click", refresh);
  window.addEventListener("sign-talk-auth-change", refresh);
  window.addEventListener("sign-talk-personal-signs-updated", refresh);
  refresh();
})();
