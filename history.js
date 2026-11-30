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
    console.log("⭐ CONVERSATION ENTRY ADDED:", entry);
};

const saveSessionButton = document.getElementById("save-session-button");
const historySaveStatus = document.getElementById("history-save-status");

window.addEventListener("sign-talk-auth-change", (event) => {
    if (event.detail?.user) return;
    window.sentenceLog = [];
    const historyList = document.getElementById("conversation-history");
    if (historyList) historyList.replaceChildren();
    if (saveSessionButton) {
        saveSessionButton.disabled = true;
        saveSessionButton.dataset.savedCount = "0";
    }
    if (historySaveStatus) historySaveStatus.textContent = "";
});

if (saveSessionButton) {
    saveSessionButton.addEventListener("click", async () => {
        if (!window.sentenceLog.length) return;
        if (window.SIGNTALK_CONFIG?.authProvider !== "pocketbase" || !window.SignTalkPocketBase || !window.SIGNTALK_CONFIG?.pocketbaseUrl) {
            if (historySaveStatus) historySaveStatus.textContent =
                "Cloud conversation saving will be available after the PocketBase backend is enabled.";
            return;
        }

        const user = window.SignTalkPocketBase.getCurrentUser();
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
            const conversation = await window.SignTalkPocketBase.createConversation({
                title: `Conversation · ${new Date().toLocaleString()}`,
                signLanguage: user.sign_language || "ISL",
                direction,
            });
            conversationId = conversation.id;

            for (let index = 0; index < entries.length; index++) {
                const entry = entries[index];
                await window.SignTalkPocketBase.saveMessage({
                    conversationId: conversation.id,
                    content: entry.text,
                    sender: entry.sender,
                    language: entry.language || user.sign_language || "ISL",
                    sequence: index + 1,
                });
            }

            await window.SignTalkPocketBase.finishConversation(conversation.id);
            saveSessionButton.dataset.savedCount = String(entries.length);
            if (historySaveStatus) historySaveStatus.textContent = "Conversation saved to your account.";
            window.dispatchEvent(new Event("sign-talk-conversations-updated"));
        } catch (error) {
            if (conversationId) {
                try { await window.SignTalkPocketBase.deleteConversation(conversationId); }
                catch (cleanupError) { console.error("Could not clean up incomplete conversation:", cleanupError); }
            }
            saveSessionButton.disabled = false;
            if (historySaveStatus) historySaveStatus.textContent = error.message || "Could not save conversation.";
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