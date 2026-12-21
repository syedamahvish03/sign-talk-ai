const signupForm = document.getElementById("signup-form");
const loginForm = document.getElementById("login-form");
const logoutButton = document.getElementById("logout-button");

const authScreen = document.getElementById("auth-screen");
const authMessage = document.getElementById("auth-message");

const loginView = document.getElementById("login-view");
const signupView = document.getElementById("signup-view");
const passwordResetView = document.getElementById("password-reset-view");
const resetRequestForm = document.getElementById("password-reset-request-form");
const resetConfirmForm = document.getElementById("password-reset-confirm-form");
const confirmEmailActionButton = document.getElementById("confirm-email-action");
let pendingFirebaseVerificationCode = null;

const showSignupButton = document.getElementById("show-signup");
const showLoginButton = document.getElementById("show-login");
const showResetButton = document.getElementById("show-reset");
const showResendVerificationButton = document.getElementById("show-resend-verification");
const resendVerificationForm = document.getElementById("resend-verification-form");
const showLoginFromResetButton = document.getElementById("show-login-from-reset");

function showAuthMessage(message, isError = false) {
  if (!authMessage) return;
  authMessage.textContent = message;
  authMessage.dataset.state = isError ? "error" : "info";
}
function friendlyAuthError(error) {
  const code = String(error?.code || "");
  if (code === "auth/email-not-verified") return "Your account is created, but your email is not verified yet. Open the verification link sent to your inbox. You can request another link below if needed.";
  if (code === "auth/too-many-requests") {
    return "Firebase has temporarily limited sign-in requests from this device after repeated attempts. Please stop retrying and try again later. This is a temporary security limit, not confirmation that your password is wrong.";
  }
  if (code === "auth/network-request-failed") {
    return "Could not reach Firebase. Check your internet connection and try again.";
  }
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
    return "The email address or password is incorrect. Check both fields and try again.";
  }
  return error?.message || "Sign-in failed. Please try again later.";
}

function showLoginView() {
  if (loginView) {
    loginView.style.display = "block";
  }

  if (signupView) signupView.style.display = "none";
  if (passwordResetView) passwordResetView.style.display = "none";

  showAuthMessage("");
}

function showSignupView() {
  if (loginView) loginView.style.display = "none";
  if (signupView) signupView.style.display = "block";
  if (passwordResetView) passwordResetView.style.display = "none";

  showAuthMessage("");
}

function showPasswordResetView() {
  if (loginView) loginView.style.display = "none";
  if (signupView) signupView.style.display = "none";
  if (passwordResetView) passwordResetView.style.display = "block";
  showAuthMessage("");
}

function usesPocketBaseAuth() { return window.SIGNTALK_CONFIG?.authProvider === "pocketbase"; }
function usesFirebaseAuth() { return window.SIGNTALK_CONFIG?.authProvider === "firebase"; }
function activeAuthBackend() { return usesFirebaseAuth() ? window.SignTalkFirebase : window.SignTalkPocketBase; }

if (showResetButton) showResetButton.hidden = !(usesPocketBaseAuth() || usesFirebaseAuth());
if (showResendVerificationButton) showResendVerificationButton.hidden = true;

async function signUpUser(name, email, password) {
  if (usesFirebaseAuth()) return window.SignTalkFirebase.signUp({name,email,password,signLanguage:document.getElementById("sign-language-select")?.value||"ISL"});
  if (usesPocketBaseAuth()) {
    if (!window.SignTalkPocketBase) throw new Error("PocketBase client is not loaded.");
    return window.SignTalkPocketBase.signUp({ name, email, password });
  }
  const { data, error } = await window.supabaseClient.auth.signUp({
    email,
    password,
    options: {
      data: { display_name: name },
      emailRedirectTo: window.location.origin,
    },
  });
  if (error) throw error;
  return data;
}

async function signInUser(email, password) {
  if (usesFirebaseAuth()) return window.SignTalkFirebase.signIn(email,password);
  if (usesPocketBaseAuth()) {
    if (!window.SignTalkPocketBase) throw new Error("PocketBase client is not loaded.");
    return window.SignTalkPocketBase.signIn(email, password);
  }
  const { data, error } = await window.supabaseClient.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

async function requestPasswordResetUser(email) {
  if (usesFirebaseAuth()) return window.SignTalkFirebase.requestPasswordReset(email);
  if (usesPocketBaseAuth()) {
    return window.SignTalkPocketBase.requestPasswordReset(email);
  }
  const { error } = await window.supabaseClient.auth.resetPasswordForEmail(email, {
    redirectTo: window.location.origin,
  });
  if (error) throw error;
}

async function confirmPasswordResetUser(token, password, passwordConfirm) {
  if (usesFirebaseAuth()) return window.SignTalkFirebase.confirmPasswordReset(token,password,passwordConfirm);
  if (usesPocketBaseAuth()) {
    return window.SignTalkPocketBase.confirmPasswordReset(token, password, passwordConfirm);
  }
  if (password !== passwordConfirm) throw new Error("Passwords do not match.");
  const { error } = await window.supabaseClient.auth.updateUser({ password });
  if (error) throw error;
}

async function signOutUser() {
  if (usesFirebaseAuth()) return window.SignTalkFirebase.signOut();
  if (usesPocketBaseAuth()) {
    if (!window.SignTalkPocketBase) throw new Error("PocketBase client is not loaded.");
    window.SignTalkPocketBase.signOut();
    return;
  }
  const { error } = await window.supabaseClient.auth.signOut();
  if (error) throw error;
}

function showApplication(user = null) {
  if (authScreen) {
    authScreen.style.display = "none";
  }

  document.body.classList.add("authenticated");

  if (user) {
    window.currentUser = user;
    console.info("Sign Talk AI account session active.");
  }
}

function showAuthentication() {
  if (authScreen) {
    authScreen.style.display = "flex";
  }

  document.body.classList.remove("authenticated");
}

/* ---------------------------------
   LOGIN / SIGNUP VIEW SWITCHING
--------------------------------- */

if (showSignupButton) {
  showSignupButton.addEventListener("click", () => {
    showSignupView();
  });
}

if (showLoginButton) {
  showLoginButton.addEventListener("click", () => {
    showLoginView();
  });
}

if (showResetButton) showResetButton.addEventListener("click", showPasswordResetView);
if (showLoginFromResetButton) showLoginFromResetButton.addEventListener("click", showLoginView);

/* ---------------------------------
   SIGN UP
--------------------------------- */

if (signupForm) {
  signupForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const name = document.getElementById("signup-name").value.trim();
    const email = document.getElementById("signup-email").value.trim();
    const password = document.getElementById("signup-password").value;
    const confirmPassword = document.getElementById(
      "signup-confirm-password",
    ).value;

    if (password !== confirmPassword) {
      showAuthMessage("Passwords do not match.", true);
      return;
    }

    try {
      showAuthMessage("Creating your account...");

      const result = await signUpUser(name, email, password);
      const signupIssues = [];
      if ((usesPocketBaseAuth() || usesFirebaseAuth()) && result?.verificationSent === false) {
        signupIssues.push("Firebase could not send the verification email because requests may be temporarily limited. Wait before requesting another link.");
      }
      if (usesFirebaseAuth() && result?.profileSaved === false) {
        signupIssues.push("your profile will be completed after verification when you sign in");
      }
      const loginEmail = document.getElementById("login-email");
      if (loginEmail) loginEmail.value = email;
      signupForm.reset();
      showLoginView();
      if (signupIssues.length) {
        showAuthMessage("Your account was created. " + signupIssues.join("; "), true);
        if (showResendVerificationButton) showResendVerificationButton.hidden = false;
      } else {
        showAuthMessage("Account created successfully. A verification link has been sent to " + email + ". Open that email and click the link, then return here to log in.");
      }
    } catch (error) {
      console.error("Signup failed.");
      showAuthMessage(error.message, true);
    }
  });
}

/* ---------------------------------
   LOGIN
--------------------------------- */

if (loginForm) {
  const loginSubmitButton = loginForm.querySelector('button[type="submit"]');
  let loginRequestPending = false;
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (loginRequestPending) return;

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;
    loginRequestPending = true;
    if (loginSubmitButton) loginSubmitButton.disabled = true;
    try {
      showAuthMessage("Signing you in...");
      const data = await signInUser(email, password);
      showApplication(data.user);
    } catch (error) {
      console.warn("Login request was not completed.", error?.code || "unknown");
      showAuthMessage(friendlyAuthError(error), true);
      if (error?.code === "auth/email-not-verified" && showResendVerificationButton) showResendVerificationButton.hidden = false;
    } finally {
      loginRequestPending = false;
      if (loginSubmitButton) loginSubmitButton.disabled = false;
    }
  });
}

/* ---------------------------------
   LOGOUT
--------------------------------- */

if (logoutButton) {
  logoutButton.addEventListener("click", async () => {
    try {
      await signOutUser();
      showAuthentication();
    } catch (error) {
      console.error("Logout failed.");
      showAuthMessage(error.message, true);
    }
  });
}

if (showResendVerificationButton && resendVerificationForm) {
  showResendVerificationButton.addEventListener("click", () => {
    const isOpen = !resendVerificationForm.hidden;
    resendVerificationForm.hidden = isOpen;
    showResendVerificationButton.setAttribute("aria-expanded", String(!isOpen));
    if (!isOpen) {
      const loginEmail = document.getElementById("login-email")?.value || "";
      const resendEmail = document.getElementById("resend-verification-email");
      if (resendEmail) {
        resendEmail.value = loginEmail;
        resendEmail.focus();
      }
    }
  });

  resendVerificationForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("resend-verification-email").value.trim();
    try {
      showAuthMessage("Requesting a new verification link…");
      await activeAuthBackend().resendVerification(email);
      showAuthMessage("If this account needs verification, a new link has been sent.");
      resendVerificationForm.reset();
      resendVerificationForm.hidden = true;
      showResendVerificationButton.setAttribute("aria-expanded", "false");
    } catch (error) {
      showAuthMessage(error.message || "Could not request a verification email.", true);
    }
  });
}

if (resetRequestForm) {
  resetRequestForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const email = document.getElementById("reset-request-email").value.trim();
    try {
      showAuthMessage("Requesting a secure reset link…");
      await requestPasswordResetUser(email);
      showAuthMessage("If an account exists for that email, a password-reset link has been sent.");
    } catch (error) {
      console.error("Password reset request failed.");
      showAuthMessage(error.message || "Could not request a password reset.", true);
    }
  });
}

if (resetConfirmForm) {
  resetConfirmForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    const token = document.getElementById("reset-token").value.trim();
    const password = document.getElementById("reset-new-password").value;
    const confirmPassword = document.getElementById("reset-confirm-password").value;
    if (password !== confirmPassword) {
      showAuthMessage("Passwords do not match.", true);
      return;
    }
    try {
      showAuthMessage("Updating your password…");
      await confirmPasswordResetUser(token, password, confirmPassword);
      clearAuthActionQuery();
      showLoginView();
      showAuthMessage("Password updated. You can now sign in.");
    } catch (error) {
      console.error("Password reset confirmation failed.");
      showAuthMessage(error.message || "Could not update the password.", true);
    }
  });
}

function clearAuthActionQuery() {
  const url = new URL(window.location.href);
  url.searchParams.delete("token");
  url.searchParams.delete("type");
  url.searchParams.delete("mode");
  url.searchParams.delete("oobCode");
  window.history.replaceState({}, document.title, url.pathname + url.search + url.hash);
}

if (confirmEmailActionButton) {
  confirmEmailActionButton.addEventListener("click", async () => {
    if (!pendingFirebaseVerificationCode) return;
    confirmEmailActionButton.disabled = true;
    showAuthMessage("Verifying your email address…");
    try {
      await window.SignTalkFirebase.confirmEmailVerification(pendingFirebaseVerificationCode);
      pendingFirebaseVerificationCode = null;
      confirmEmailActionButton.hidden = true;
      clearAuthActionQuery();
      showLoginView();
      showAuthMessage("Email verified. You can now sign in.");
    } catch (error) {
      showAuthMessage(error.message || "Email verification link is invalid or expired.", true);
      confirmEmailActionButton.disabled = false;
    }
  });
}

async function handleAuthEmailToken() {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const type = (params.get("type") || "").toLowerCase();

  // Firebase action links use oobCode/mode rather than the legacy token/type pair.
  // Handle them before the legacy token guard so verification and password reset work.
  if (usesFirebaseAuth() && params.get("oobCode")) {
    const code=params.get("oobCode"), mode=(params.get("mode")||"").toLowerCase();
    try {
      if(mode==="verifyemail"){
        pendingFirebaseVerificationCode=null;
        if(confirmEmailActionButton) confirmEmailActionButton.hidden=true;
        showLoginView();
        showAuthMessage("Verifying your email address…");
        await window.SignTalkFirebase.confirmEmailVerification(code);
        clearAuthActionQuery();
        showLoginView();
        showAuthMessage("Your email is verified successfully. You can now log in.");
      }
      else if(mode==="resetpassword"){
        pendingFirebaseVerificationCode=null;
        if(confirmEmailActionButton)confirmEmailActionButton.hidden=true;
        showPasswordResetView();
        document.getElementById("reset-token").value=code;
        resetConfirmForm.style.display="flex";
        showAuthMessage("Enter your new password to complete the reset.");
      }
      else {
        pendingFirebaseVerificationCode=null;
        if(confirmEmailActionButton)confirmEmailActionButton.hidden=true;
        showLoginView();
        showAuthMessage("Unsupported account action.",true);
      }
    } catch(error){
      pendingFirebaseVerificationCode=null;
      if(confirmEmailActionButton)confirmEmailActionButton.hidden=true;
      showLoginView();
      showAuthMessage(error.message||"Account link is invalid or expired.",true);
    }
    return;
  }

  if (!token) return;

  if (["verify", "verification", "email-verification"].includes(type)) {
    if (!usesPocketBaseAuth()) {
      showLoginView();
      showAuthMessage("This verification link belongs to the previous account provider.", true);
      return;
    }
    try {
      showAuthMessage("Verifying your email address…");
      await activeAuthBackend().confirmEmailVerification(token);
      clearAuthActionQuery();
      showLoginView();
      showAuthMessage("Email verified. You can now sign in.");
    } catch (error) {
      showLoginView();
      showAuthMessage(error.message || "Email verification link is invalid or expired.", true);
    }
    return;
  }

  showPasswordResetView();
  const tokenInput = document.getElementById("reset-token");
  if (tokenInput) tokenInput.value = token;
  if (resetConfirmForm) resetConfirmForm.style.display = "flex";
  showAuthMessage("Enter your new password to complete the reset.");
}

handleAuthEmailToken();

/* ---------------------------------
   AUTH STATE
--------------------------------- */

if (usesPocketBaseAuth() || usesFirebaseAuth()) {
  const backend = activeAuthBackend();
  if (backend) {
    try {
      backend.onAuthChange((user) => {
        if (user) showApplication(user);
        else {
          window.currentUser = null;
          showAuthentication();
        }
        window.dispatchEvent(new CustomEvent("sign-talk-auth-change", { detail: { user } }));
      });
    } catch (error) {
      showAuthentication();
      showAuthMessage(error.message || "The selected account service is not configured.", true);
    }
  } else {
    showAuthentication();
    showAuthMessage("The account service is not available. Please try again later.", true);
  }
} else if (window.supabaseClient?.auth) {
  window.supabaseClient.auth.onAuthStateChange((event, session) => {
    if (session?.user) showApplication(session.user);
    else {
      window.currentUser = null;
      showAuthentication();
    }
    window.dispatchEvent(new CustomEvent("sign-talk-auth-change", { detail: { user: session?.user || null } }));
  });
} else {
  showAuthentication();
  showAuthMessage("The account service is not configured.", true);
}
