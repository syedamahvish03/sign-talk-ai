(() => {
  "use strict";

  const list = document.getElementById("saved-conversations-list");
  const detail = document.getElementById("saved-conversation-detail");
  const refreshButton = document.getElementById("refresh-saved-conversations");
  if (!list || !detail || !refreshButton) return;

  let refreshVersion = 0;
  let detailVersion = 0;

  function showMessage(target, message) {
    target.replaceChildren();
    const item = document.createElement("li");
    item.textContent = message;
    target.appendChild(item);
  }

  function providerReady() {
    return ["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) &&
      Boolean(window.SignTalkBackend);
  }

  async function refreshSavedConversations() {
    const version = ++refreshVersion;
    detailVersion++;
    list.replaceChildren();
    detail.replaceChildren();

    if (!providerReady()) {
      showMessage(list, "Saved conversations will appear after the cloud backend is enabled.");
      return;
    }

    const user = window.SignTalkBackend.getCurrentUser();
    if (!user) {
      showMessage(list, "Sign in to view your saved conversations.");
      return;
    }

    refreshButton.disabled = true;
    showMessage(list, "Loading saved conversations…");
    try {
      const conversations = await window.SignTalkBackend.listConversations();
      if (version !== refreshVersion || window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
      list.replaceChildren();
      if (!conversations.length) {
        showMessage(list, "No saved conversations yet.");
        return;
      }

      for (const conversation of conversations) {
        const item = document.createElement("li");
        item.className = "saved-conversation-item";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "saved-conversation-button";
        button.dataset.conversationId = conversation.id;
        const title = document.createElement("span");
        title.className = "saved-conversation-title";
        title.textContent = conversation.title || "Untitled conversation";
        const date = conversation.updated_at || conversation.started_at;
        const dateValue = date ? new Date(date) : null;
        const dateLabel = dateValue && !Number.isNaN(dateValue.getTime())
          ? dateValue.toLocaleDateString(undefined, { day: "numeric", month: "short", year: "numeric" })
          : "Date unavailable";
        const meta = document.createElement("span");
        meta.className = "saved-conversation-date";
        meta.textContent = dateLabel;
        const arrow = document.createElement("span");
        arrow.className = "saved-conversation-arrow";
        arrow.setAttribute("aria-hidden", "true");
        arrow.textContent = "Open";
        button.append(title, meta, arrow);
        item.appendChild(button);
        list.appendChild(item);
      }
    } catch (error) {
      if (version === refreshVersion && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        list.replaceChildren();
        const item = document.createElement("li");
        item.className = "saved-conversations-error";
        item.textContent = error.message || "Could not load saved conversations.";
        list.appendChild(item);
      }
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function openConversation(conversationId) {
    const version = ++detailVersion;
    detail.replaceChildren();
    const user = providerReady() ? window.SignTalkBackend.getCurrentUser() : null;
    if (!user) {
      showMessage(detail, "Sign in to open saved conversations.");
      return;
    }

    const loading = document.createElement("p");
    loading.textContent = "Loading conversation…";
    detail.appendChild(loading);

    try {
      detail.dataset.conversationId = conversationId;
      const messages = await window.SignTalkBackend.listMessages(conversationId);
      if (version !== detailVersion || window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
      detail.replaceChildren();
      if (!messages.length) {
        showMessage(detail, "This conversation has no messages.");
        return;
      }

      for (const message of messages) {
        const article = document.createElement("article");
        article.className = "saved-message";
        const sender = document.createElement("strong");
        sender.textContent = message.sender === "speaker" ? "Speaker" :
          message.sender === "system" ? "System" : "Signer";
        const body = document.createElement("p");
        body.textContent = message.content || "";
        const replay = document.createElement("button");
        replay.type = "button";
        replay.className = "saved-message-replay";
        replay.textContent = "Speak message";
        replay.setAttribute("aria-label", `Speak ${sender.textContent.toLowerCase()} message`);
        replay.addEventListener("click", () => {
          if (typeof window.speakSignTalkText === "function") {
            window.speakSignTalkText(body.textContent);
          }
        });
        article.append(sender, body, replay);
        detail.appendChild(article);
      }
    } catch (error) {
      if (version === detailVersion) {
        detail.replaceChildren();
        showMessage(detail, error.message || "Could not open this conversation.");
      }
    }
  }

  refreshButton.addEventListener("click", refreshSavedConversations);
  list.addEventListener("click", (event) => {
    const button = event.target.closest("button[data-conversation-id]");
    if (button) openConversation(button.dataset.conversationId);
  });
  window.addEventListener("sign-talk-auth-change", refreshSavedConversations);
  window.addEventListener("sign-talk-conversations-updated", refreshSavedConversations);
  refreshSavedConversations();
})();
