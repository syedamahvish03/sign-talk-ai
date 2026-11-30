const signupForm = document.getElementById("signup-form");
const loginForm = document.getElementById("login-form");
const logoutButton = document.getElementById("logout-button");

const authScreen = document.getElementById("auth-screen");
const authMessage = document.getElementById("auth-message");

const loginView = document.getElementById("login-view");
const signupView = document.getElementById("signup-view");

const showSignupButton = document.getElementById("show-signup");
const showLoginButton = document.getElementById("show-login");

function showAuthMessage(message, isError = false) {
  if (!authMessage) return;

  authMessage.textContent = message;
  authMessage.style.color = isError ? "crimson" : "inherit";
}

function showLoginView() {
  if (loginView) {
    loginView.style.display = "block";
  }

  if (signupView) {
    signupView.style.display = "none";
  }

  showAuthMessage("");
}

function showSignupView() {
  if (loginView) {
    loginView.style.display = "none";
  }

  if (signupView) {
    signupView.style.display = "block";
  }

  showAuthMessage("");
}

function usesPocketBaseAuth() {
  return window.SIGNTALK_CONFIG?.authProvider === "pocketbase";
}

async function signUpUser(name, email, password) {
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
  if (usesPocketBaseAuth()) {
    if (!window.SignTalkPocketBase) throw new Error("PocketBase client is not loaded.");
    return window.SignTalkPocketBase.signIn(email, password);
  }
  const { data, error } = await window.supabaseClient.auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data;
}

async function signOutUser() {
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
    console.log("✅ Current Sign Talk AI user:", {
      id: user.id,
      email: user.email,
      name: user.user_metadata?.display_name || "",
    });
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

      await signUpUser(name, email, password);

      showAuthMessage(
        "Account created. Check your email to verify your account.",
      );
    } catch (error) {
      console.error("Signup error:", error);
      showAuthMessage(error.message, true);
    }
  });
}

/* ---------------------------------
   LOGIN
--------------------------------- */

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = document.getElementById("login-email").value.trim();
    const password = document.getElementById("login-password").value;

    try {
      showAuthMessage("Signing you in...");

      const data = await signInUser(email, password);

      showApplication(data.user);
    } catch (error) {
      console.error("Login error:", error);
      showAuthMessage(error.message, true);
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
      console.error("Logout error:", error);
      showAuthMessage(error.message, true);
    }
  });
}

/* ---------------------------------
   AUTH STATE
--------------------------------- */

if (usesPocketBaseAuth()) {
  if (window.SignTalkPocketBase) {
    window.SignTalkPocketBase.onAuthChange((user) => {
      if (user) showApplication(user);
      else {
        window.currentUser = null;
        showAuthentication();
      }
      window.dispatchEvent(new CustomEvent("sign-talk-auth-change", { detail: { user } }));
    });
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
