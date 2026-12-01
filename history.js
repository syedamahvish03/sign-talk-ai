// history.js - The Bulletproof Data Vault
window.sentenceLog = []; 

window.saveToHistoryFile = function(text, sender = "signer", language = "") {
    if (!text || text === "---" || text.includes("No history yet")) return;

    const entry = {
        time: new Date().toLocaleTimeString(),
        text: text.trim(),
        sender: ["signer", "speaker", "system"].includes(sender) ? sender : "signer",
        language: String(language || "")
    };

    window.sentenceLog.push(entry);
    const saveButton = document.getElementById("save-session-button");
    if (saveButton) {
        const savedCount = Number(saveButton.dataset.savedCount || 0);
        saveButton.disabled = window.sentenceLog.length <= savedCount;
    }
    // Never write transcript text or conversation entries to the browser console.
};

const saveSessionButton = document.getElementById("save-session-button");
const historySaveStatus = document.getElementById("history-save-status");

function clearAccountHistory() {
    window.sentenceLog = [];
    const historyList = document.getElementById("conversation-history");
    if (historyList) historyList.replaceChildren();
    if (saveSessionButton) {
        saveSessionButton.disabled = true;
        saveSessionButton.dataset.savedCount = "0";
    }
    if (historySaveStatus) historySaveStatus.textContent = "";
}

function getHistoryUserId(user) {
    return user?.id || user?.uid || null;
}

let historyOwnerId = getHistoryUserId(window.currentUser);

window.addEventListener("sign-talk-auth-change", (event) => {
    const nextOwnerId = getHistoryUserId(event.detail?.user);
    if (!nextOwnerId || (historyOwnerId && historyOwnerId !== nextOwnerId) ||
        (!historyOwnerId && window.sentenceLog.length)) {
        clearAccountHistory();
    }
    historyOwnerId = nextOwnerId;
});

if (saveSessionButton) {
    saveSessionButton.addEventListener("click", async () => {
        if (!window.sentenceLog.length) return;
        if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) || !window.SignTalkBackend) {
            if (historySaveStatus) historySaveStatus.textContent =
                "Cloud conversation saving will be available after the cloud backend is enabled.";
            return;
        }

        const user = window.SignTalkBackend.getCurrentUser();
        if (!user) {
            if (historySaveStatus) historySaveStatus.textContent = "Please sign in before saving a conversation.";
            return;
        }

        saveSessionButton.disabled = true;
        if (historySaveStatus) historySaveStatus.textContent = "Saving conversation…";
        let conversationId = null;
        try {
            const entries = [...window.sentenceLog];
            const senders = new Set(entries.map((entry) => entry.sender));
            const direction = senders.size > 1 ? "mixed"
                : senders.has("speaker") ? "speech_to_text" : "sign_to_text";
            const saveInput = {
                title: `Conversation · ${new Date().toLocaleString()}`,
                signLanguage: user.sign_language || "ISL",
                direction,
                messages: entries.map((entry) => ({
                    content: entry.text,
                    sender: entry.sender,
                    language: entry.language || user.sign_language || "ISL",
                })),
            };
            if (typeof window.SignTalkBackend.saveConversation === "function") {
                await window.SignTalkBackend.saveConversation(saveInput);
            } else {
                const conversation = await window.SignTalkBackend.createConversation(saveInput);
                conversationId = conversation.id;
                if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) {
                    throw new Error("The account changed while saving. Sign in again to continue.");
                }
                for (let index = 0; index < entries.length; index++) {
                    if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) {
                        throw new Error("The account changed while saving. Sign in again to continue.");
                    }
                    const entry = entries[index];
                    await window.SignTalkBackend.saveMessage({
                        conversationId: conversation.id,
                        content: entry.text,
                        sender: entry.sender,
                        language: entry.language || user.sign_language || "ISL",
                        sequence: index + 1,
                    });
                }
                await window.SignTalkBackend.finishConversation(conversation.id);
            }
            if (window.SignTalkBackend.getCurrentUser()?.id !== user.id) return;
            saveSessionButton.dataset.savedCount = String(entries.length);
            if (historySaveStatus) historySaveStatus.textContent = "Conversation saved to your account.";
            window.dispatchEvent(new Event("sign-talk-conversations-updated"));
        } catch (error) {
            if (conversationId && window.SignTalkBackend.getCurrentUser()?.id === user.id) {
                try { await window.SignTalkBackend.deleteConversation(conversationId); }
                catch (cleanupError) { console.error("Could not clean up incomplete conversation."); }
            }
            if (window.SignTalkBackend.getCurrentUser()?.id === user.id) {
                saveSessionButton.disabled = false;
                if (historySaveStatus) historySaveStatus.textContent = error.message || "Could not save conversation.";
            }
        }
    });
}

window.downloadHistory = function() {
    if (window.sentenceLog.length === 0) {
        alert("Wait! The log is empty. You must sign a sentence and click CLEAR ALL first to save it.");
        return;
    }
    
    let content = "SIGN TALK AI - SESSION HISTORY\n";
    content += "====================================\n\n";
    
    window.sentenceLog.forEach((item, i) => {
        content += `${i + 1}. [${item.time}] [${item.sender || "signer"}] ${item.text}\n`;
    });
    
    const blob = new Blob([content], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = "Sign_Talk_History.txt";
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    console.log("💾 .txt file generated successfully!");
};