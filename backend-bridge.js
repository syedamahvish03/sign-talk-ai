/* Select exactly one configured cloud data adapter. */
(() => {
  "use strict";
  const provider = window.SIGNTALK_CONFIG?.authProvider;
  if (provider === "firebase") {
    window.SignTalkBackend = window.SignTalkFirebase || null;
  } else if (provider === "pocketbase") {
    window.SignTalkBackend = window.SignTalkPocketBase || null;
  } else {
    window.SignTalkBackend = null;
  }
})();
