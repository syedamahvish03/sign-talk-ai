(() => {
  "use strict";

  const list = document.getElementById("saved-conversations-list");
  const detail = document.getElementById("saved-conversation-detail");
  const refreshButton = document.getElementById("refresh-saved-conversations");
  if (!list || !detail || !refreshButton) return;

  function showMessage(target, message) {
    target.replaceChildren();
    const item = document.createElement("li");
    item.textContent = message;
    target.appendChild(item);
  }

  function providerReady() {
    return window.SIGNTALK_CONFIG?.authProvider === "pocketbase" &&
      Boolean(window.SignTalkPocketBase) && Boolean(window.SIGNTALK_CONFIG?.pocketbaseUrl);
  }

  async function refreshSavedConversations() {
    list.replaceChildren();
    detail.replaceChildren();

    if (!providerReady()) {
      showMessage(list, "Saved conversations will appear after the PocketBase backend is enabled.");
      return;
    }

    const user = window.SignTalkPocketBase.getCurrentUser();
    if (!user) {
      showMessage(list, "Sign in to view your saved conversations.");
      return;
    }

    refreshButton.disabled = true;
    showMessage(list, "Loading saved conversations…");
    try {
      const conversations = await window.SignTalkPocketBase.listConversations();
      list.replaceChildren();
      if (!conversations.length) {
        showMessage(list, "No saved conversations yet.");
        return;
      }

      for (const conversation of conversations) {
        const item = document.createElement("li");
        const button = document.createElement("button");
        button.type = "button";
        button.className = "saved-conversation-button";
        button.dataset.conversationId = conversation.id;
        const date = conversation.started_at ? new Date(conversation.started_at) : null;
        const dateLabel = date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : "";
        button.textContent = [conversation.title || "Conversation", dateLabel].filter(Boolean).join(" · ");
        item.appendChild(button);
        list.appendChild(item);
      }
    } catch (error) {
      showMessage(list, error.message || "Could not load saved conversations.");
    } finally {
      refreshButton.disabled = false;
    }
  }

  async function openConversation(conversationId) {
    detail.replaceChildren();
    if (!providerReady() || !window.SignTalkPocketBase.getCurrentUser()) {
      showMessage(detail, "Sign in to open saved conversations.");
      return;
    }

    const loading = document.createElement("p");
    loading.textContent = "Loading conversation…";
    detail.appendChild(loading);

    try {
      const messages = await window.SignTalkPocketBase.listMessages(conversationId);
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
        article.append(sender, body);
        detail.appendChild(article);
      }
    } catch (error) {
      detail.replaceChildren();
      showMessage(detail, error.message || "Could not open this conversation.");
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
