/* Public client configuration. Firebase web config is public by design; never put service-account keys here. */
window.SIGNTALK_CONFIG = Object.freeze({
  authProvider: "supabase", // Change to "firebase" only after Firebase project setup and tests.
  firebaseConfig: null, // Populate with the Firebase Web App config from Project settings.
  pocketbaseUrl: "",
  includeLegacyGestures: true,
});
