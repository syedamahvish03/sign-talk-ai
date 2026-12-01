/* Firebase Spark adapter for Sign Talk AI. */
(() => {
  "use strict";
  let app, auth, db, currentUser = null, profileCache = {};
  const userRef = (uid) => getServices().db.collection("users").doc(uid || requireUser().uid);
  function getServices() {
    const config = window.SIGNTALK_CONFIG?.firebaseConfig;
    if (!config?.apiKey || !config?.projectId) throw new Error("Firebase web app configuration is missing.");
    if (!window.firebase?.auth || !window.firebase?.firestore) throw new Error("Firebase SDK did not load.");
    if (!app) {
      app = window.firebase.apps?.length ? window.firebase.app() : window.firebase.initializeApp(config);
      auth = app.auth(); db = app.firestore();
    }
    return { auth, db };
  }
  function requireUser() {
    const user = getServices().auth.currentUser;
    if (!user) throw new Error("Please sign in to continue.");
    return user;
  }
  function toUser(user, profile = user ? (profileCache[user.uid] || {}) : {}) {
    return user ? { id:user.uid, uid:user.uid, email:user.email || "", name:profile.display_name || user.displayName || "",
      display_name:profile.display_name || user.displayName || "", user_metadata:{display_name:profile.display_name || user.displayName || ""}, sign_language:profile.sign_language || "ISL",
      email_verified:Boolean(user.emailVerified) } : null;
  }
  function iso(value) {
    if (!value) return null;
    const date = value.toDate ? value.toDate() : new Date(value);
    return Number.isNaN(date.getTime()) ? null : date.toISOString();
  }
  function docData(doc) { return { id:doc.id, ...doc.data() }; }
  function checkSize(value, label) {
    if (new TextEncoder().encode(JSON.stringify(value)).length > 700000)
      throw new Error(label + " is too large. Reduce the number of training frames.");
  }
  async function signUp({name,email,password,signLanguage="ISL"}) {
    const {auth}=getServices();
    const credential=await auth.createUserWithEmailAndPassword(String(email).trim().toLowerCase(),password);
    const user=credential.user;
    await user.updateProfile({displayName:name});
    const profile={display_name:String(name||"").trim().slice(0,100),sign_language:String(signLanguage).toUpperCase(),
      created_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    await userRef(user.uid).set(profile,{merge:true});
    profileCache[user.uid]=profile; currentUser=null;
    let verificationSent=true;
    try { await user.sendEmailVerification({url:window.location.origin}); }
    catch(error) { console.warn("Verification email could not be sent.",error); verificationSent=false; }
    return {user:toUser(user,profile),verificationSent};
  }
  async function signIn(email,password) {
    const {auth}=getServices();
    const credential=await auth.signInWithEmailAndPassword(String(email).trim().toLowerCase(),password);
    if (!credential.user.emailVerified) { throw new Error("Please verify your email address before signing in. You can resend the verification link below."); }
    const snap=await userRef(credential.user.uid).get();
    profileCache[credential.user.uid]=snap.exists?snap.data():{};
    currentUser=toUser(credential.user);
    return {user:currentUser};
  }
  async function signOut() { await getServices().auth.signOut(); currentUser=null; profileCache={}; }
  async function requestPasswordReset(email) {
    return getServices().auth.sendPasswordResetEmail(String(email).trim().toLowerCase(),{url:window.location.origin});
  }
  async function confirmPasswordReset(code,password,passwordConfirm) {
    if(password!==passwordConfirm) throw new Error("Passwords do not match.");
    return getServices().auth.confirmPasswordReset(code,password);
  }
  async function confirmEmailVerification(code) {
    await getServices().auth.applyActionCode(code);
    await getServices().auth.currentUser?.reload();
    currentUser=toUser(getServices().auth.currentUser);
  }
  async function resendVerification(email) {
    const user=requireUser();
    if(String(user.email||"").toLowerCase()!==String(email||"").trim().toLowerCase())
      throw new Error("Sign in to the account that needs verification, then request a new link.");
    if(user.emailVerified) throw new Error("This email address is already verified.");
    return user.sendEmailVerification({url:window.location.origin});
  }
  function onAuthChange(callback) {
    const {auth}=getServices();
    return auth.onAuthStateChanged(async user=>{
      if(!user || !user.emailVerified){currentUser=null;callback(null);return;}
      try {const snap=await userRef(user.uid).get();profileCache[user.uid]=snap.exists?snap.data():{};}
      catch(error){console.error("Could not load account profile.",error);}
      currentUser=toUser(user);callback(currentUser);
    });
  }
  function getCurrentUser(){const u=getServices().auth.currentUser; return currentUser||(u?.emailVerified?toUser(u):null);}
  async function requestEmailOTP(){throw new Error("Email OTP is not enabled. Use email and password.");}
  async function signInWithEmailOTP(){throw new Error("Email OTP is not enabled. Use email and password.");}
  async function createConversation({title="New conversation",signLanguage="ISL",direction="mixed"}={}) {
    const user=requireUser(), ref=userRef(user.uid).collection("conversations").doc();
    const now=window.firebase.firestore.FieldValue.serverTimestamp();
    await ref.set({owner_id:user.uid,title:String(title).trim().slice(0,160)||"New conversation",sign_language:signLanguage,
      direction,started_at:now,updated_at:now,ended_at:null,metadata:{}});
    return {id:ref.id,title,sign_language:signLanguage,direction,started_at:new Date().toISOString()};
  }
  async function listConversations() {
    const user=requireUser(), snap=await userRef(user.uid).collection("conversations").where("owner_id","==",user.uid).orderBy("updated_at","desc").limit(100).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,started_at:iso(v.started_at),updated_at:iso(v.updated_at),ended_at:iso(v.ended_at)};});
  }
  async function saveMessage({conversationId,content,sender,language="ISL",sequence=0}) {
    const user=requireUser(), conv=userRef(user.uid).collection("conversations").doc(conversationId);
    const ref=conv.collection("messages").doc(), now=window.firebase.firestore.FieldValue.serverTimestamp();
    await ref.set({owner_id:user.uid,content:String(content||"").slice(0,12000),sender:["speaker","system"].includes(sender)?sender:"signer",
      language,sequence:Number(sequence)||0,created_at:now});
    await conv.update({updated_at:now}); return {id:ref.id};
  }
  async function listMessages(conversationId) {
    const user=requireUser(), snap=await userRef(user.uid).collection("conversations").doc(conversationId)
      .collection("messages").where("owner_id","==",user.uid).orderBy("sequence","asc").limit(500).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,created_at:iso(v.created_at)};});
  }
  async function updateConversation(id,{title,endedAt,metadata}={}) {
    const user=requireUser(), patch={updated_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    if(title!==undefined) patch.title=String(title).trim().slice(0,160);
    if(endedAt!==undefined) patch.ended_at=endedAt?new Date(endedAt):null;
    if(metadata!==undefined) patch.metadata=metadata;
    await userRef(user.uid).collection("conversations").doc(id).update(patch);
  }
  async function finishConversation(id){return updateConversation(id,{endedAt:new Date().toISOString()});}
  async function deleteConversation(id) {
    const user=requireUser(), ref=userRef(user.uid).collection("conversations").doc(id);
    while (true) {
      const snap = await ref.collection("messages").where("owner_id", "==", user.uid).limit(400).get();
      if (!snap.size) break;
      const batch = getServices().db.batch();
      snap.docs.forEach((doc) => batch.delete(doc.ref));
      await batch.commit();
    }
    await ref.delete();
  }
  async function savePersonalSign({name,languageCode="ISL",description="",landmarks,landmarkFrames,durationMs,frameRate,trainingVersion=1}) {
    const user=requireUser(), data={landmarks:landmarks||[],landmark_frames:landmarkFrames||[]};checkSize(data,"Training sample");
    const ref=userRef(user.uid).collection("personal_signs").doc();
    await ref.set({owner_id:user.uid,name:String(name||"").trim().slice(0,100),language_code:String(languageCode).toUpperCase(),
      description:String(description||"").slice(0,500),...data,duration_ms:Number(durationMs)||0,frame_rate:Number(frameRate)||0,
      training_version:Number(trainingVersion)||1,is_active:true,created_at:window.firebase.firestore.FieldValue.serverTimestamp(),
      updated_at:window.firebase.firestore.FieldValue.serverTimestamp()});
    return {id:ref.id};
  }
  async function listPersonalSigns() {
    const user=requireUser(),snap=await userRef(user.uid).collection("personal_signs").where("owner_id","==",user.uid).orderBy("created_at","desc").limit(300).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,landmarkFrames:v.landmark_frames||[],languageCode:v.language_code,created_at:iso(v.created_at)};});
  }
  async function updatePersonalSign(id,{name,languageCode,description,landmarks,isActive}={}) {
    const user=requireUser(),p={updated_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    if(name!==undefined)p.name=String(name).trim().slice(0,100);
    if(languageCode!==undefined)p.language_code=String(languageCode).toUpperCase();
    if(description!==undefined)p.description=String(description).slice(0,500);
    if(landmarks!==undefined)p.landmarks=landmarks;
    if(isActive!==undefined)p.is_active=Boolean(isActive);
    await userRef(user.uid).collection("personal_signs").doc(id).update(p);
  }
  async function deletePersonalSign(id){const user=requireUser();await userRef(user.uid).collection("personal_signs").doc(id).delete();}
  async function listPublishedSigns(languageCode="ISL") {
    const snap=await getServices().db.collection("sign_library")
      .where("is_published","==",true)
      .where("language_code","==",String(languageCode||"ISL").toUpperCase())
      .limit(300).get();
    return snap.docs.map(docData);
  }
  async function updateProfile({displayName,signLanguage}={}) {
    const user=requireUser(),p={};
    if(displayName!==undefined){p.display_name=String(displayName).trim().slice(0,100);await user.updateProfile({displayName:p.display_name});}
    if(signLanguage!==undefined)p.sign_language=String(signLanguage).toUpperCase();
    if(Object.keys(p).length)await userRef(user.uid).set(p,{merge:true});
    profileCache[user.uid]={...(profileCache[user.uid]||{}),...p};currentUser=toUser(user);return currentUser;
  }
  async function getPreferences(){const user=requireUser(),snap=await userRef(user.uid).get();return snap.exists?(snap.data().preferences||{}):{};}
  async function savePreferences({preferredLanguage,speechEnabled,speechRate}={}) {
    const user=requireUser(),p={};
    if(preferredLanguage!==undefined)p.preferred_language=preferredLanguage;
    if(speechEnabled!==undefined)p.speech_enabled=Boolean(speechEnabled);
    if(speechRate!==undefined)p.speech_rate=Number(speechRate);
    await userRef(user.uid).set({preferences:p},{merge:true});
  }
  window.SignTalkFirebase=Object.freeze({signUp,signIn,signOut,requestPasswordReset,confirmPasswordReset,confirmEmailVerification,
    resendVerification,onAuthChange,getCurrentUser,requestEmailOTP,signInWithEmailOTP,createConversation,listConversations,
    saveMessage,listMessages,updateConversation,finishConversation,deleteConversation,savePersonalSign,listPersonalSigns,
    listPublishedSigns,updatePersonalSign,deletePersonalSign,updateProfile,getPreferences,savePreferences});
})();
