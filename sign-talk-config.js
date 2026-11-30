/* Public client configuration.
 * Keep Supabase selected until the PocketBase service is deployed and verified.
 * The PocketBase URL is public API configuration, never a secret.
 */
window.SIGNTALK_CONFIG = Object.freeze({
  authProvider: "supabase",
  pocketbaseUrl: "",
  includeLegacyGestures: true, // Set false after legacy signs are imported and reviewed.
});
