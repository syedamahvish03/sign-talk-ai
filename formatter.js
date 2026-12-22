// FORMATTER.JS: lightweight application startup overlay only.
// Camera recognition is managed by script.js and workspace-navigation.js.
// The old fixed Start Capture / Clear All / Download Log demo controls
// duplicated the live recognizer and the account-scoped conversation flow.

const loadingStyle = document.createElement("style");
loadingStyle.textContent = `
  #ai-loading-screen {
    position: fixed;
    inset: 0;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    background: radial-gradient(circle, #0f172a 0%, #020617 100%);
    z-index: 20000;
    transition: opacity 0.35s ease;
  }
  .loader-ring {
    width: 64px;
    height: 64px;
    border: 4px solid rgba(0, 207, 213, 0.12);
    border-top-color: #00cfd5;
    border-radius: 50%;
    animation: sign-talk-spin 0.9s linear infinite;
    margin-bottom: 18px;
  }
  .loading-text {
    color: #00cfd5;
    font-family: inherit;
    font-weight: 700;
    letter-spacing: 1.5px;
  }
  @keyframes sign-talk-spin { to { transform: rotate(360deg); } }
`;
document.head.appendChild(loadingStyle);

const loadingHtml = `
  <div id="ai-loading-screen" role="status" aria-live="polite">
    <div class="loader-ring" aria-hidden="true"></div>
    <div class="loading-text">INITIALIZING SIGN TALK AI…</div>
    <div style="color:#cbd5e1;font-size:12px;margin-top:10px;opacity:.75">
      Preparing the gesture recognition workspace
    </div>
  </div>
`;
document.body.insertAdjacentHTML("afterbegin", loadingHtml);

let loadingChecks = 0;
const loadingCheck = setInterval(() => {
  const video = document.querySelector(".input_video");
  const loader = document.getElementById("ai-loading-screen");
  const authenticated = Boolean(window.currentUser);
  const cameraReady = video && video.readyState >= 3;

  // The app is also usable in non-camera workspaces; never hold the UI
  // behind the loader while signed out or after the short startup window.
  if (!loader) {
    clearInterval(loadingCheck);
    return;
  }

  if (!authenticated || cameraReady || loadingChecks >= 12) {
    loader.style.opacity = "0";
    setTimeout(() => loader.remove(), 400);
    clearInterval(loadingCheck);
  }
  loadingChecks += 1;
}, 250);

window.addEventListener("sign-talk-auth-change", (event) => {
  if (!event.detail?.user) {
    const loader = document.getElementById("ai-loading-screen");
    if (loader) {
      loader.style.opacity = "0";
      setTimeout(() => loader.remove(), 400);
    }
    clearInterval(loadingCheck);
  }
}, { once: true });
