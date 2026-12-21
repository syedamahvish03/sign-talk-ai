/* Firebase Spark adapter for Sign Talk AI. */
(() => {
  "use strict";
  let app, auth, db, currentUser = null, profileCache = {}, authStateVersion = 0;
  const userRef = (uid) => getServices().db.collection("users").doc(uid || requireUser().uid);
  function getServices() {
    const config = window.SIGNTALK_CONFIG?.firebaseConfig;
    if (!config?.apiKey || !config?.authDomain || !config?.projectId || !config?.appId) throw new Error("Firebase web app configuration is incomplete. Add apiKey, authDomain, projectId, and appId.");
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
  async function readAllPages(query, uid) {
    const records = [];
    let cursor = null;
    while (true) {
      if (requireUser().uid !== uid) throw new Error("Data export cancelled because the signed-in account changed.");
      let pageQuery = query.limit(400);
      if (cursor) pageQuery = pageQuery.startAfter(cursor);
      const page = await pageQuery.get();
      records.push(...page.docs);
      if (page.size < 400) break;
      cursor = page.docs[page.docs.length - 1];
    }
    if (requireUser().uid !== uid) throw new Error("Data export cancelled because the signed-in account changed.");
    return records;
  }
  function checkSize(value, label) {
    if (new TextEncoder().encode(JSON.stringify(value)).length > 700000)
      throw new Error(label + " is too large. Reduce the number of training frames.");
  }
  function normalizeSignLanguage(value) {
    const language = String(value || "ISL").trim().toUpperCase();
    if (!["ISL", "ASL", "BSL"].includes(language))
      throw new Error("Choose ISL, ASL, or BSL.");
    return language;
  }
  function validLandmarkPoint(point) {
    return Boolean(point && Number.isFinite(point.x) && Number.isFinite(point.y)
      && point.x >= -1 && point.x <= 1 && point.y >= -1 && point.y <= 1);
  }
  function validLandmarkFrame(frame) {
    return Array.isArray(frame) && frame.length === 21 && frame.every(validLandmarkPoint);
  }
  async function signUp({name,email,password,signLanguage="ISL"}) {
    const {auth}=getServices();
    const cleanName=String(name||"").trim();
    const cleanEmail=String(email||"").trim().toLowerCase();
    const cleanPassword=String(password||"");
    const language=String(signLanguage||"ISL").toUpperCase();
    if(!cleanName||cleanName.length>100||!cleanEmail) throw new Error("Enter a valid name and email address.");
    if(cleanPassword.length<8) throw new Error("Password must contain at least 8 characters.");
    if(!["ISL","ASL","BSL"].includes(language)) throw new Error("Choose ISL, ASL, or BSL.");
    const credential=await auth.createUserWithEmailAndPassword(cleanEmail,cleanPassword);
    const user=credential.user;
    const profile={display_name:cleanName,sign_language:language,
      created_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    let profileSaved=true;
    try {
      await user.updateProfile({displayName:cleanName});
    } catch(error) {
      // Firestore still receives the requested display name below.
      console.warn("Account display name update is pending.");
    }
    try {
      await userRef(user.uid).set(profile,{merge:true});
      profileCache[user.uid]=profile;
    } catch(error) {
      // Do not strand a newly created account: verification can complete first,
      // and ensureProfile() repairs the profile on the next verified sign-in.
      console.warn("Account profile setup is pending.");
      profileSaved=false;
      profileCache[user.uid]={display_name:cleanName,sign_language:language};
    }
    currentUser=null;
    let verificationSent=true;
    try { await user.sendEmailVerification({url:window.location.origin}); }
    catch(error) { console.warn("Verification email could not be sent.", error?.code || "unknown"); verificationSent=false; }
    // Keep newly registered users on the login screen until they verify and sign in deliberately.
    try { await auth.signOut(); }
    catch(error) { console.warn("New account session could not be closed automatically."); }
    return {user:toUser(user,profileCache[user.uid]||profile),verificationSent,profileSaved};
  }
  async function ensureProfile(user) {
    const ref=userRef(user.uid);
    const snap=await ref.get();
    if(snap.exists) {
      profileCache[user.uid]=snap.data()||{};
      return profileCache[user.uid];
    }
    const fallbackName=String(user.displayName||user.email?.split("@")[0]||"Sign Talk User").trim().slice(0,100)||"Sign Talk User";
    const profile={display_name:fallbackName,sign_language:"ISL",
      created_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    await ref.set(profile,{merge:true});
    profileCache[user.uid]={display_name:fallbackName,sign_language:"ISL"};
    return profileCache[user.uid];
  }
  async function signIn(email,password) {
    const {auth}=getServices();
    const credential=await auth.signInWithEmailAndPassword(String(email).trim().toLowerCase(),password);
    if (!credential.user.emailVerified) { const error = new Error("Please verify your email address before signing in."); error.code = "auth/email-not-verified"; throw error; }
    await ensureProfile(credential.user);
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
    const auth = getServices().auth;
    await auth.applyActionCode(code);
    const user = auth.currentUser;
    if (user) {
      await user.reload();
      // Refresh the ID token so Firestore sees the updated email_verified claim.
      await user.getIdToken(true);
      if (user.emailVerified) {
        await ensureProfile(user);
        currentUser = toUser(user);
      } else {
        currentUser = null;
      }
    } else {
      currentUser = null;
    }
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
      const version = ++authStateVersion;
      if(!user || !user.emailVerified){currentUser=null;callback(null);return;}
      try {
        await ensureProfile(user);
        if(version!==authStateVersion)return;
      } catch(error) {
        if(version!==authStateVersion)return;
        currentUser=null;
        console.error("Could not load account profile.");
        callback(null);
        return;
      }
      if(version!==authStateVersion || auth.currentUser?.uid!==user.uid)return;
      currentUser=toUser(user);callback(currentUser);
    });
  }
  function getCurrentUser(){
    const user=getServices().auth.currentUser;
    if(!user?.emailVerified || currentUser?.uid!==user.uid)return null;
    return currentUser;
  }
  async function requestEmailOTP(){throw new Error("Email OTP is not enabled. Use email and password.");}
  async function signInWithEmailOTP(){throw new Error("Email OTP is not enabled. Use email and password.");}
  async function saveConversation({title="New conversation",signLanguage="ISL",direction="mixed",messages=[]}={}) {
    const user=requireUser();
    const cleanTitle=String(title||"").trim().slice(0,160)||"New conversation";
    const language=normalizeSignLanguage(signLanguage);
    if(!["mixed","speech_to_text","sign_to_text"].includes(direction))
      throw new Error("Invalid conversation direction.");
    if(!Array.isArray(messages)||messages.length<1||messages.length>499)
      throw new Error("A conversation must contain 1–499 messages to save atomically.");
    const prepared=messages.map((message,index)=>{
      const content=String(message?.content||"").trim();
      const sender=message?.sender;
      const messageLanguage=String(message?.language||language).trim();
      if(!content||content.length>12000) throw new Error("Each message must contain 1–12,000 characters.");
      if(!["signer","speaker","system"].includes(sender)) throw new Error("Invalid conversation message sender.");
      if(messageLanguage.length<2||messageLanguage.length>12) throw new Error("Message language must be a valid 2–12 character language code.");
      return {owner_id:user.uid,content,sender,language:messageLanguage,sequence:index+1,
        created_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    });
    const payloadBytes=new TextEncoder().encode(JSON.stringify(prepared.map(({created_at,...message})=>message))).length;
    if(payloadBytes>8*1024*1024)
      throw new Error("Conversation is too large for one safe database write. Save a shorter session.");
    const ref=userRef(user.uid).collection("conversations").doc();
    const now=window.firebase.firestore.FieldValue.serverTimestamp();
    const batch=getServices().db.batch();
    batch.set(ref,{owner_id:user.uid,title:cleanTitle,sign_language:language,direction,
      started_at:now,updated_at:now,ended_at:now,metadata:{}});
    prepared.forEach(message=>batch.set(ref.collection("messages").doc(),message));
    await batch.commit();
    return {id:ref.id,title:cleanTitle,sign_language:language,direction,started_at:new Date().toISOString()};
  }
  async function createConversation({title="New conversation",signLanguage="ISL",direction="mixed"}={}) {
    const user=requireUser(), ref=userRef(user.uid).collection("conversations").doc();
    const cleanTitle=String(title||"").trim().slice(0,160)||"New conversation";
    const language=normalizeSignLanguage(signLanguage);
    if(!["mixed","speech_to_text","sign_to_text"].includes(direction))
      throw new Error("Invalid conversation direction.");
    const now=window.firebase.firestore.FieldValue.serverTimestamp();
    await ref.set({owner_id:user.uid,title:cleanTitle,sign_language:language,
      direction,started_at:now,updated_at:now,ended_at:null,metadata:{}});
    return {id:ref.id,title:cleanTitle,sign_language:language,direction,started_at:new Date().toISOString()};
  }
  async function listConversations() {
    const user=requireUser(), snap=await userRef(user.uid).collection("conversations").where("owner_id","==",user.uid).orderBy("updated_at","desc").limit(100).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,started_at:iso(v.started_at),updated_at:iso(v.updated_at),ended_at:iso(v.ended_at)};});
  }
  async function listAllConversations() {
    const user=requireUser();
    const query=userRef(user.uid).collection("conversations")
      .where("owner_id","==",user.uid).orderBy("updated_at","desc");
    const docs=await readAllPages(query,user.uid);
    return docs.map(doc=>{const v=docData(doc);return {...v,started_at:iso(v.started_at),updated_at:iso(v.updated_at),ended_at:iso(v.ended_at)};});
  }
  async function saveMessage({conversationId,content,sender,language="ISL",sequence=0}) {
    const user=requireUser(), text=String(content||"").trim();
    const cleanLanguage=String(language||"").trim();
    const cleanSequence=Number(sequence);
    if(!text||text.length>12000) throw new Error("Message must contain 1–12,000 characters.");
    if(!["signer","speaker","system"].includes(sender)) throw new Error("Invalid conversation message sender.");
    if(cleanLanguage.length<2||cleanLanguage.length>12) throw new Error("Message language must be a valid 2–12 character language code.");
    if(!Number.isSafeInteger(cleanSequence)||cleanSequence<0||cleanSequence>1000000)
      throw new Error("Message sequence must be a whole number between 0 and 1,000,000.");
    if(typeof conversationId!=="string"||!conversationId.trim()) throw new Error("A conversation is required.");
    const conv=userRef(user.uid).collection("conversations").doc(conversationId);
    const ref=conv.collection("messages").doc(), now=window.firebase.firestore.FieldValue.serverTimestamp();
    await ref.set({owner_id:user.uid,content:text,sender,language:cleanLanguage,sequence:cleanSequence,created_at:now});
    await conv.update({updated_at:now}); return {id:ref.id};
  }
  async function listMessages(conversationId) {
    const user=requireUser(), snap=await userRef(user.uid).collection("conversations").doc(conversationId)
      .collection("messages").where("owner_id","==",user.uid).orderBy("sequence","asc").limit(500).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,created_at:iso(v.created_at)};});
  }
  async function listAllMessages(conversationId) {
    if(typeof conversationId!=="string"||!conversationId.trim()) throw new Error("A conversation is required.");
    const user=requireUser();
    const query=userRef(user.uid).collection("conversations").doc(conversationId)
      .collection("messages").where("owner_id","==",user.uid).orderBy("sequence","asc");
    const docs=await readAllPages(query,user.uid);
    return docs.map(doc=>{const v=docData(doc);return {...v,created_at:iso(v.created_at)};});
  }
  async function updateConversation(id,{title,endedAt,metadata}={}) {
    const user=requireUser(), patch={updated_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    if(typeof id!=="string"||!id.trim()) throw new Error("A conversation is required.");
    if(title!==undefined) {
      const cleanTitle=String(title).trim();
      if(!cleanTitle||cleanTitle.length>160) throw new Error("Conversation title must contain 1–160 characters.");
      patch.title=cleanTitle;
    }
    if(endedAt!==undefined) {
      const date=endedAt?new Date(endedAt):null;
      if(date && Number.isNaN(date.getTime())) throw new Error("Invalid conversation end time.");
      patch.ended_at=date;
    }
    if(metadata!==undefined) {
      if(!metadata||typeof metadata!=="object"||Array.isArray(metadata)||
        Object.keys(metadata).some(key=>key!=="source")||
        (metadata.source!==undefined&&(typeof metadata.source!=="string"||metadata.source.length>50)))
        throw new Error("Conversation metadata contains unsupported fields.");
      patch.metadata=metadata;
    }
    if(Object.keys(patch).length===1) throw new Error("No conversation changes supplied.");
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
  async function deleteAccount(password) {
    const { auth, db } = getServices();
    const user = requireUser();
    const uid = user.uid;
    if (!user.emailVerified || !user.email) throw new Error("A verified email account is required to delete this account.");
    if (typeof password !== "string" || !password) throw new Error("Enter your current password to confirm account deletion.");
    if (auth.currentUser?.uid !== uid) throw new Error("Account deletion cancelled because the signed-in account changed.");

    // Reauthenticate before deleting any data so an expired session cannot cause avoidable partial deletion.
    const credential = window.firebase.auth.EmailAuthProvider.credential(user.email, password);
    await user.reauthenticateWithCredential(credential);
    const assertSameAccount = () => {
      if (auth.currentUser?.uid !== uid) throw new Error("Account deletion stopped because the signed-in account changed. Sign in again to retry.");
    };
    const deleteOwnedQuery = async (query) => {
      while (true) {
        assertSameAccount();
        const page = await query.limit(400).get();
        if (!page.size) break;
        const batch = db.batch();
        page.docs.forEach((doc) => batch.delete(doc.ref));
        await batch.commit();
      }
    };

    try {
      // Delete every nested message before its parent conversation; Firestore does not cascade deletes.
      const conversationsRef = userRef(uid).collection("conversations");
      while (true) {
        assertSameAccount();
        const page = await conversationsRef.where("owner_id", "==", uid).limit(100).get();
        if (!page.size) break;
        for (const conversation of page.docs) {
          assertSameAccount();
          await deleteOwnedQuery(conversation.ref.collection("messages").where("owner_id", "==", uid));
          assertSameAccount();
          await conversation.ref.delete();
        }
      }

      assertSameAccount();
      await deleteOwnedQuery(userRef(uid).collection("personal_signs").where("owner_id", "==", uid));
      assertSameAccount();
      await userRef(uid).delete();
      assertSameAccount();
      await user.delete();
      currentUser = null;
      delete profileCache[uid];
      return { success: true };
    } catch (error) {
      // Leave Authentication intact on a Firestore failure so the owner can sign in and retry.
      throw new Error("Account deletion is incomplete. Your sign-in account was kept so you can retry safely. Details: " + (error?.message || "database cleanup failed"));
    }
  }

  async function savePersonalSign({name,languageCode="ISL",description="",landmarks,landmarkFrames,durationMs,frameRate,trainingVersion=1}) {
    const user=requireUser();
    const cleanName=String(name||"").trim(), cleanLanguage=normalizeSignLanguage(languageCode);
    if(!cleanName||cleanName.length>100) throw new Error("Sign name must be 1–100 characters.");
    if(!validLandmarkFrame(landmarks))
      throw new Error("A personal sign must contain 21 wrist-relative landmarks with x/y coordinates from -1 to 1.");
    if(landmarkFrames!==undefined&&(!Array.isArray(landmarkFrames)||landmarkFrames.length<2||landmarkFrames.length>60||
      landmarkFrames.some(frame=>!validLandmarkFrame(frame))))
      throw new Error("Movement samples must contain 2–60 frames of 21 wrist-relative landmarks (x/y from -1 to 1).");
    const data={landmarks,landmark_frames:landmarkFrames||[]};checkSize(data,"Training sample");
    const ref=userRef(user.uid).collection("personal_signs").doc();
    await ref.set({owner_id:user.uid,name:cleanName,language_code:cleanLanguage,
      description:String(description||"").slice(0,500),...data,duration_ms:Number(durationMs)||0,frame_rate:Number(frameRate)||0,
      training_version:Number(trainingVersion)||1,is_active:true,created_at:window.firebase.firestore.FieldValue.serverTimestamp(),
      updated_at:window.firebase.firestore.FieldValue.serverTimestamp()});
    return {id:ref.id};
  }
  async function listPersonalSigns() {
    const user=requireUser(),snap=await userRef(user.uid).collection("personal_signs").where("owner_id","==",user.uid).orderBy("created_at","desc").limit(300).get();
    return snap.docs.map(doc=>{const v=docData(doc);return {...v,landmarkFrames:v.landmark_frames||[],languageCode:v.language_code,created_at:iso(v.created_at)};});
  }
  async function listAllPersonalSigns() {
    const user=requireUser();
    const query=userRef(user.uid).collection("personal_signs")
      .where("owner_id","==",user.uid).orderBy("created_at","desc");
    const docs=await readAllPages(query,user.uid);
    return docs.map(doc=>{const v=docData(doc);return {...v,landmarkFrames:v.landmark_frames||[],languageCode:v.language_code,created_at:iso(v.created_at)};});
  }
  async function updatePersonalSign(id,{name,languageCode,description,landmarks,isActive}={}) {
    const user=requireUser(),p={updated_at:window.firebase.firestore.FieldValue.serverTimestamp()};
    if(name!==undefined){
      const cleanName=String(name).trim();
      if(!cleanName||cleanName.length>100)throw new Error("Sign name must be 1–100 characters.");
      p.name=cleanName;
    }
    if(languageCode!==undefined)p.language_code=normalizeSignLanguage(languageCode);
    if(description!==undefined)p.description=String(description).slice(0,500);
    if(landmarks!==undefined){
      if(!validLandmarkFrame(landmarks))
        throw new Error("A personal sign must contain exactly 21 wrist-relative landmarks with x/y coordinates from -1 to 1.");
      checkSize({landmarks},"Training sample");
      p.landmarks=landmarks;
    }
    if(isActive!==undefined)p.is_active=Boolean(isActive);
    if(Object.keys(p).length===1)throw new Error("No personal-sign changes supplied.");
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
    if(displayName!==undefined){
      p.display_name=String(displayName).trim();
      if(!p.display_name||p.display_name.length>100)throw new Error("Display name must be 1–100 characters.");
      await user.updateProfile({displayName:p.display_name});
    }
    if(signLanguage!==undefined)p.sign_language=normalizeSignLanguage(signLanguage);
    if(Object.keys(p).length)await userRef(user.uid).set(p,{merge:true});
    profileCache[user.uid]={...(profileCache[user.uid]||{}),...p};currentUser=toUser(user);return currentUser;
  }
  async function getPreferences(){const user=requireUser(),snap=await userRef(user.uid).get();return snap.exists?(snap.data().preferences||{}):{};}
  async function savePreferences({preferredLanguage,speechEnabled,speechRate}={}) {
    const user=requireUser(),p={};
    if(preferredLanguage!==undefined){
      const value=String(preferredLanguage).trim();
      if(!/^[a-z]{2,3}(?:-[a-z0-9]{2,8})?$/i.test(value)) throw new Error("Invalid preferred language code.");
      p.preferred_language=value;
    }
    if(speechEnabled!==undefined)p.speech_enabled=Boolean(speechEnabled);
    if(speechRate!==undefined){
      const rate=Number(speechRate);
      if(!Number.isFinite(rate)||rate<0.5||rate>2) throw new Error("Speech rate must be between 0.5 and 2.");
      p.speech_rate=rate;
    }
    await userRef(user.uid).set({preferences:p},{merge:true});
  }
  window.SignTalkFirebase=Object.freeze({signUp,signIn,signOut,requestPasswordReset,confirmPasswordReset,confirmEmailVerification,
    resendVerification,onAuthChange,getCurrentUser,requestEmailOTP,signInWithEmailOTP,createConversation,saveConversation,listConversations,listAllConversations,
    saveMessage,listMessages,listAllMessages,updateConversation,finishConversation,deleteConversation,savePersonalSign,listPersonalSigns,listAllPersonalSigns,
    listPublishedSigns,updatePersonalSign,deletePersonalSign,updateProfile,getPreferences,savePreferences,deleteAccount});
})();
