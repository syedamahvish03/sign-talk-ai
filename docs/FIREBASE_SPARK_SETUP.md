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

**Authentication requirement to resolve before cutover:** this Firebase implementation uses an email/password credential followed by an email verification link. Firebase's built-in Email/Password provider does not issue the numeric email OTP required by the original master plan. A verification link is not a numeric OTP. Do not treat this setup as satisfying numeric OTP. The feature branch's current Firebase login uses email/password, and numeric email OTP remains a release blocker. Production has not been changed; do not cut over until a compliant OTP design is implemented and tested or the product owner explicitly approves a documented requirement change.

## Create Firestore

1. Open **Build → Firestore Database → Create database**.
2. Select production mode.
3. Choose a region close to your users (for example, Mumbai/India if available). Firestore location cannot be changed after creation.
4. From the repository root, deploy the included rules and indexes with Firebase CLI:
   `firebase deploy --only firestore:rules,firestore:indexes`
5. Confirm the project selected in Firebase CLI is the same project created above.

The rules keep each user's profile, conversations, messages, and personal signs inside that user's own account path. An unverified account can create only its minimal profile record so signup can send a verification email; it cannot read its profile or access private data until Firebase marks its email as verified. The public sign library is read-only and only published records are readable by visitors.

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
