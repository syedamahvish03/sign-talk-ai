/* Select exactly one configured cloud data adapter. */
(() => {
  "use strict";
  const provider = window.SIGNTALK_CONFIG?.authProvider;
  if (provider === "firebase" && window.SIGNTALK_CONFIG?.firebaseConfig?.apiKey && window.SIGNTALK_CONFIG?.firebaseConfig?.projectId) {
    window.SignTalkBackend = window.SignTalkFirebase || null;
  } else if (provider === "pocketbase" && window.SIGNTALK_CONFIG?.pocketbaseUrl) {
    window.SignTalkBackend = window.SignTalkPocketBase || null;
  } else {
    window.SignTalkBackend = null;
  }
})();
