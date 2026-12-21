# Firebase Spark setup for Sign Talk AI

This project is prepared for Firebase's no-cost Spark plan. Do not upgrade to Blaze or add a billing account for this setup.

## Create the Firebase project

1. Open https://console.firebase.google.com/ and create a project named **Sign Talk AI** (or another project name you prefer).
2. Google Analytics is optional; you can disable it.
3. In Project settings, add a **Web app**. Register it as Sign Talk AI.
4. Copy the Firebase web app configuration object. It contains public client configuration only; do not copy a service-account JSON or private key.

## Enable authentication

1. Open **Build → Authentication → Get started**.
2. Open **Sign-in method** and enable **Email/Password**.
3. In Authentication settings, add the Netlify production domain and any preview domain you use under **Authorized domains**.
4. Keep email verification enabled in the app. Unverified accounts cannot sign in to the application; the resend-verification action is available on the login screen.

5. Configure the app as the custom email action handler for both **Email address verification** and **Password reset** templates. In each template's action URL settings, use the app's HTTPS origin (for example, `https://YOUR-NETLIFY-SITE.netlify.app/`). The app reads Firebase's `mode` and `oobCode` query parameters to complete these actions. Add the same origin under Authorized domains. Do not change the existing production template URL until the Firebase project and private test flow have been verified and the production cutover is explicitly approved.

**Accepted authentication flow:** email/password sign-in, email verification through a Firebase email action link, and password recovery through a Firebase password-reset link sent to the address entered by the user. Numeric email OTP is not required for this release. The app handles Firebase action links through the configured HTTPS app origin; verify both link types end-to-end using a test account before cutover.

## Create Firestore

1. Open **Build → Firestore Database → Create database**.
2. Select production mode.
3. Choose a region close to your users (for example, Mumbai/India if available). Firestore location cannot be changed after creation.
4. The feature branch includes a `.firebaserc` default alias pinned to `signtalk-ai-d570c`. The automated `test:firebase-project-config` check confirms that the CLI alias, browser `projectId`, and `firebase.json` rules/index paths agree. For a future, explicitly approved deployment, run from the repository root:
   `npx firebase-tools deploy --project signtalk-ai-d570c --only firestore:rules,firestore:indexes`
   Do not run this command during verification or without explicit production/backend deployment approval.
5. Confirm the project selected in Firebase CLI is the same project created above.

The checked-in rules keep each user's profile, conversations, messages, and personal signs inside that user's own account path. Emulator authorization tests cover verified/unverified access, cross-account denial, owner checks, conversation/message ownership, personal-sign privacy, and published-only public-library reads. Passing emulator tests confirms the checked-in rules behavior, not that these exact rules are currently published in the live Firebase project. An unverified account can create only its minimal profile record so signup can send a verification email; it cannot read its profile or access private data until Firebase marks its email as verified. The public sign library is read-only and only published records are readable by visitors.

## Add the web configuration

The feature branch currently has `authProvider: "firebase"` and the Firebase Web App client configuration in `sign-talk-config.js`. Confirm the project ID and app ID match the Firebase Console before testing. Do not copy a service-account JSON or private key into this file.

If the Firebase project is ever recreated, update this file with the new Web App configuration and keep the change on the feature branch until verification and explicit production-cutover approval.

Example shape (illustrative placeholders only):

```js
firebaseConfig: {
  apiKey: "YOUR_WEB_APP_API_KEY",
  authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
  projectId: "YOUR_PROJECT_ID",
  storageBucket: "YOUR_PROJECT_ID.firebasestorage.app",
  messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
  appId: "YOUR_WEB_APP_ID"
}
```

The web config is designed to be public. Never put a Firebase Admin SDK private key, service-account JSON, or other server secret in this file.

## Free-plan boundaries

- Keep the project on **Spark**.
- Do not enable billing or upgrade to Blaze.
- Firestore and Authentication have free quotas and rate limits. This app stores text and hand-landmark coordinates only; it does not upload camera frames or microphone recordings.
- If a free quota is exceeded, the affected Firebase service can be throttled or paused until the quota resets. It must not trigger paid usage because billing remains disabled.

## Current state and safe cutover

The feature branch currently selects the configured Firebase project. This does not change the production branch or the live Netlify site, which remain on the existing production configuration. Firestore rules/indexes deployment, email action-handler customization, real email delivery, and end-to-end account testing still require verification. Deployment/cutover must be approved separately.


## Account deletion and legacy-provider retirement

- Firebase account deletion is implemented in the browser adapter with current-password reauthentication before any destructive work.
- The deletion flow removes owned Firestore conversation messages before their parent conversations, then personal signs and the user profile, and deletes the Firebase Authentication user last.
- Published shared sign-library documents are deliberately retained.
- Cleanup is retryable: if Firestore cleanup fails, Firebase Authentication is not deleted, allowing the owner to sign in and retry. If Authentication deletion itself fails after data cleanup, the user may need to sign in again and contact support; no rollback of already deleted data is possible.
- The account settings UI requires the current password, the exact word DELETE, and a final browser confirmation. It is enabled only for the Firebase provider.
- Automated tests verify the destructive-operation ordering and confirmation gates. They are static safety checks, not an end-to-end test against a live Firebase account.
- Legacy Supabase is no longer the active account/database provider and its inactive project was not migrated. Legacy Supabase records and Netlify Blob gesture keys are not included in Firebase account deletion. The project owner has confirmed that legacy data is not needed; do not reconnect or import it. Retire/delete the inactive legacy project and its Blob store separately only after confirming no other app or deploy uses them.
- No production deployment or live account deletion has been performed.
