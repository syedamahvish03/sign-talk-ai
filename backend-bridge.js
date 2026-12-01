/* Select exactly one fully configured cloud data adapter. */
(() => {
  "use strict";
  const config = window.SIGNTALK_CONFIG?.firebaseConfig;
  const hasFirebaseConfig = Boolean(config?.apiKey && config?.authDomain && config?.projectId && config?.appId);
  const provider = window.SIGNTALK_CONFIG?.authProvider;
  if (provider === "firebase" && hasFirebaseConfig) {
    window.SignTalkBackend = window.SignTalkFirebase || null;
  } else if (provider === "pocketbase" && window.SIGNTALK_CONFIG?.pocketbaseUrl) {
    window.SignTalkBackend = window.SignTalkPocketBase || null;
  } else {
    window.SignTalkBackend = null;
  }
})();
