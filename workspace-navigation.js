(() => {
  "use strict";
  const main=document.querySelector(".viewport"), sidebar=document.querySelector(".sidebar");
  if(!main||!sidebar)return;
  const toolbar=document.createElement("header");
  toolbar.className="workspace-toolbar";
  toolbar.innerHTML='<div class="workspace-brand"><span class="workspace-brand-mark">ST</span><span>Sign Talk AI</span></div><label class="workspace-mode-label" for="workspace-mode">Workspace</label><select id="workspace-mode" aria-label="Choose a workspace"><option value="sign-word">Sign to text · Word</option><option value="sign-sentence">Sign to text · Sentence</option><option value="speech">Speech to sign cues</option><option value="training">Train a personal sign</option><option value="conversations">Conversations</option><option value="personal-signs">My signs</option><option value="library">Sign library</option><option value="settings">Account settings</option></select><div class="workspace-toolbar-actions"></div>';
  main.prepend(toolbar);
  const actions=toolbar.querySelector(".workspace-toolbar-actions"), audio=sidebar.querySelector(".voice-toggle"), audioStatus=sidebar.querySelector("#speech-output-status");
  if(audio){audio.hidden=false;actions.appendChild(audio);}
  if(audioStatus)actions.appendChild(audioStatus);
  const video=main.querySelector(".video-card"), cameraNote=main.querySelector(".camera-privacy-note"), sentence=main.querySelector("#sentence-container"), speech=main.querySelector(".speech-input-card");
  const history=sidebar.querySelector(".history-container"),saved=sidebar.querySelector(".saved-conversations-container"),personal=sidebar.querySelector(".personal-signs-container"),library=sidebar.querySelector(".sign-library-container"),settings=sidebar.querySelector(".account-settings-container");
  const content=document.createElement("div");content.className="workspace-content";main.appendChild(content);
  [video,cameraNote,sentence,speech,history,saved,personal,library,settings].forEach(node=>{if(node)content.appendChild(node)});
  sidebar.remove();
  const train=document.createElement("button");train.type="button";train.className="workspace-train-button";train.textContent="＋ Train a new sign";train.addEventListener("click",()=>window.openModal?.());actions.appendChild(train);
  const select=toolbar.querySelector("#workspace-mode");
  const views={"sign-word":[video,cameraNote,sentence],"sign-sentence":[video,cameraNote,sentence],speech:[speech],training:[video,cameraNote],conversations:[history,saved],"personal-signs":[personal],library:[library],settings:[settings]};
  function setWorkspace(value,openTraining=false){
    const mode=views[value]?value:"sign-word";
    select.value=mode;
    Object.values(views).flat().filter(Boolean).forEach(node=>{node.hidden=true;node.setAttribute("aria-hidden","true")});
    views[mode].filter(Boolean).forEach(node=>{node.hidden=false;node.removeAttribute("aria-hidden")});
    const cameraMode=["sign-word","sign-sentence","training"].includes(mode);
    window.setSignTalkCameraMode?.(cameraMode);
    if(mode==="sign-word")window.setMode?.("alpha");
    if(mode==="sign-sentence")window.setMode?.("sentence");
    if(mode==="training"&&openTraining)window.openModal?.();
    train.hidden=mode!=="training";
    if(audio)audio.hidden=!cameraMode;
    if(audioStatus)audioStatus.hidden=!cameraMode;
    toolbar.dataset.activeMode=mode;
    window.dispatchEvent(new CustomEvent("sign-talk-workspace-change",{detail:{mode,cameraMode}}));
  }
  select.addEventListener("change",()=>setWorkspace(select.value,select.value==="training"));
  window.setSignTalkWorkspace=setWorkspace;
  setWorkspace("sign-word");
})();