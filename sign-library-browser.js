(() => {
  "use strict";

  const search = document.getElementById("sign-library-search");
  const refreshButton = document.getElementById("refresh-sign-library");
  const list = document.getElementById("sign-library-list");
  const status = document.getElementById("sign-library-status");
  const languageSelect = document.getElementById("sign-language-select");
  if (!search || !refreshButton || !list || !status) return;

  let entries = [];
  let activeLanguage = "ISL";
  let loadVersion = 0;

  function setStatus(message, isError = false) {
    status.textContent = message;
    status.dataset.state = isError ? "error" : "normal";
  }

  function showMessage(message) {
    list.replaceChildren();
    const item = document.createElement("li");
    item.textContent = message;
    list.appendChild(item);
  }

  const CONNECTIONS = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],[9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
  function validFrame(points) {
    return Array.isArray(points) && points.length === 21 && points.every(point =>
      point && Number.isFinite(point.x) && Number.isFinite(point.y) && point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1);
  }
  function drawFrame(canvas, points) {
    if (!validFrame(points)) return false;
    const ctx = canvas.getContext("2d");
    if (!ctx) return false;
    const xs=points.map(p=>p.x), ys=points.map(p=>p.y);
    const minX=Math.min(...xs), maxX=Math.max(...xs), minY=Math.min(...ys), maxY=Math.max(...ys);
    const scale=Math.min(136/Math.max(maxX-minX,.001),136/Math.max(maxY-minY,.001));
    const offsetX=(180-(maxX-minX)*scale)/2, offsetY=(180-(maxY-minY)*scale)/2;
    const mapped=points.map(p=>({x:offsetX+(p.x-minX)*scale,y:offsetY+(p.y-minY)*scale}));
    ctx.clearRect(0,0,180,180); ctx.lineWidth=4; ctx.lineCap="round"; ctx.strokeStyle="#34d399";
    for(const [a,b] of CONNECTIONS){ctx.beginPath();ctx.moveTo(mapped[a].x,mapped[a].y);ctx.lineTo(mapped[b].x,mapped[b].y);ctx.stroke();}
    for(const p of mapped){ctx.beginPath();ctx.arc(p.x,p.y,4,0,Math.PI*2);ctx.fillStyle="#f8fafc";ctx.fill();}
    return true;
  }
  function renderPreview(canvas, entry) {
    let frames=entry.landmark_frames || entry.landmarkFrames || [];
    if(typeof frames==="string"){try{frames=JSON.parse(frames);}catch(_){frames=[];}}
    frames=Array.isArray(frames)?frames.filter(validFrame).slice(0,60):[];
    if(frames.length>1){
      let index=0;
      const tick=()=>{if(!canvas.isConnected)return;drawFrame(canvas,frames[index]);index=(index+1)%frames.length;window.setTimeout(tick,120);};
      tick(); return "Movement preview";
    }
    if(validFrame(entry.landmarks)){drawFrame(canvas,entry.landmarks);return "Static hand-pose preview";}
    return "No visual sample attached";
  }

  function render() {
    const term = search.value.trim().toLowerCase();
    const filtered = entries.filter((entry) =>
      [entry.name, entry.description, entry.category]
        .some((value) => String(value || "").toLowerCase().includes(term)));

    list.replaceChildren();
    if (!filtered.length) {
      showMessage(term ? "No published signs match this search. Try another word or check your preferred sign language." : "The published " + activeLanguage + " library is currently empty. Train a personal sign to test your own cues, or publish reviewed sign records to make them available here.");
      setStatus(`${entries.length} published sign(s) in ${activeLanguage}.`);
      return;
    }

    for (const entry of filtered) {
      const item = document.createElement("li");
      item.className = "sign-library-item";
      const heading = document.createElement("strong");
      heading.textContent = entry.name || "Unnamed sign";
      const description = document.createElement("p");
      description.textContent = entry.description || "No description has been added yet.";
      const preview = document.createElement("canvas");
      preview.width = 180; preview.height = 180;
      preview.className = "sign-library-preview";
      preview.setAttribute("role", "img");
      preview.setAttribute("aria-label", "Sign demonstration for " + (entry.name || "published sign"));
      const previewLabel = document.createElement("span");
      previewLabel.className = "sign-library-preview-label";
      previewLabel.textContent = renderPreview(preview, entry);
      const meta = document.createElement("span");
      meta.className = "sign-library-meta";
      meta.textContent = [entry.category || activeLanguage, entry.language_code || activeLanguage].join(" · ");
      item.append(heading, description, preview, previewLabel, meta);
      list.appendChild(item);
    }
    setStatus(`Showing ${filtered.length} of ${entries.length} published sign(s).`);
  }

  async function loadLibrary() {
    const version = ++loadVersion;
    if (!["pocketbase", "firebase"].includes(window.SIGNTALK_CONFIG?.authProvider) ||
        !window.SignTalkBackend) {
      entries = [];
      showMessage("The published sign library will be available when the cloud account service is configured.");
      setStatus("Library connection is not configured.");
      refreshButton.disabled = true;
      search.disabled = true;
      return;
    }

    activeLanguage = languageSelect?.value ||
      window.SignTalkBackend.getCurrentUser()?.sign_language || "ISL";
    refreshButton.disabled = true;
    setStatus(`Loading ${activeLanguage} sign library…`);
    try {
      const language = activeLanguage;
      const records = await window.SignTalkBackend.listPublishedSigns(language);
      if (version !== loadVersion || language !== (languageSelect?.value || window.SignTalkBackend.getCurrentUser()?.sign_language || "ISL")) return;
      entries = records;
      render();
    } catch (error) {
      if (version === loadVersion) {
        entries = [];
        showMessage(error.message || "Could not load the published sign library.");
        setStatus("Library could not be loaded.", true);
      }
    } finally {
      if (version === loadVersion) {
        refreshButton.disabled = false;
        search.disabled = false;
      }
    }
  }

  search.addEventListener("input", render);
  refreshButton.addEventListener("click", loadLibrary);
  languageSelect?.addEventListener("change", loadLibrary);
  window.addEventListener("sign-talk-auth-change", loadLibrary);
  loadLibrary();
})();
