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
        const row = document.createElement("div");
        row.className = "saved-conversation-row";
        const button = document.createElement("button");
        button.type = "button";
        button.className = "saved-conversation-button";
        button.dataset.conversationId = conversation.id;
        const date = conversation.started_at ? new Date(conversation.started_at) : null;
        const dateLabel = date && !Number.isNaN(date.getTime()) ? date.toLocaleString() : "";
        button.textContent = [conversation.title || "Conversation", dateLabel].filter(Boolean).join(" · ");
        const rename = document.createElement("button");
        rename.type = "button";
        rename.className = "saved-conversation-rename";
        rename.textContent = "Rename";
        rename.setAttribute("aria-label", `Rename ${conversation.title || "conversation"}`);
        rename.addEventListener("click", async () => {
          const nextTitle = window.prompt("Rename this conversation", conversation.title || "Conversation");
          if (nextTitle === null || !nextTitle.trim()) return;
          if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
          rename.disabled = true;
          try {
            await window.SignTalkBackend.updateConversation(conversation.id, { title: nextTitle.trim() });
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) await refreshSavedConversations();
          } catch (error) {
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
              rename.disabled = false;
              showMessage(list, error.message || "Could not rename this conversation.");
            }
          }
        });

        const remove = document.createElement("button");
        remove.type = "button";
        remove.className = "saved-conversation-delete";
        remove.textContent = "Delete";
        remove.setAttribute("aria-label", `Delete ${conversation.title || "conversation"}`);
        remove.addEventListener("click", async () => {
          if (!window.confirm("Delete this saved conversation and all its messages? This cannot be undone.")) return;
          if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
          remove.disabled = true;
          try {
            await window.SignTalkBackend.deleteConversation(conversation.id);
            if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
            if (detail.dataset.conversationId === conversation.id) {
              detail.replaceChildren();
              delete detail.dataset.conversationId;
            }
            await refreshSavedConversations();
          } catch (error) {
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
              remove.disabled = false;
              showMessage(list, error.message || "Could not delete this conversation.");
            }
          }
        });
        row.append(button, rename, remove);
        item.appendChild(row);
        list.appendChild(item);
      }
    } catch (error) {
      if (version === refreshVersion && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
        list.replaceChildren();
        const rawMessage = String(error?.message || "");
        const item = document.createElement("li");
        item.className = "saved-conversations-error";
        if (/requires an index|create.*index/i.test(rawMessage)) {
          item.textContent = "Firebase needs the saved-conversations database index to finish building. Open the Firebase index link below, then wait until its status is Enabled and refresh this list.";
          const match = rawMessage.match(/https:\/\/console\.firebase\.google\.com\/[^\s)]+/);
          if (match) {
            const link = document.createElement("a");
            link.href = match[0].replace(/[.,]+$/, "");
            link.target = "_blank";
            link.rel = "noopener noreferrer";
            link.textContent = "Open required Firebase index";
            item.append(document.createElement("br"), link);
          }
        } else {
          item.textContent = rawMessage || "Could not load saved conversations.";
        }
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
