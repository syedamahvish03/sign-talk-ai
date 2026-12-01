# Legacy Netlify gesture endpoint security audit

## Scope

This review covers the existing `/.netlify/functions/get-gestures` and `/.netlify/functions/update-gesture` endpoints and their browser training flow.

## Security changes on the feature branch

- The write endpoint now requires a bearer token and verifies it server-side against the existing Supabase Auth `/auth/v1/user` endpoint. It does not trust a client-supplied user ID.
- Trained samples are stored under a user-specific Netlify Blobs key (`users/{verified-user-id}/gestures`), not in the shared library. Each account can save up to 200 samples.
- Authenticated reads combine the public legacy seed library with only the signed-in user's private samples. Unauthenticated reads continue to return the legacy public seed library for backward-compatible recognition.
- The write endpoint retains a 16 KiB request limit, 1–100 character names, exactly 21 finite-number points, strict JSON parsing, and generic error responses.
- Both endpoints are method-restricted and avoid exposing internal storage or authentication error details.
- When the configured provider is Supabase, the browser obtains its active Supabase session token for private reads and writes. When Firebase is selected, personal-sign reads and writes use the Firebase adapter and Firestore instead. The browser never sends a client-supplied owner ID.

## Required Netlify function environment

These variables are required only if the Supabase compatibility provider remains enabled and the legacy private-write route is used. They are not required by the Firebase personal-sign Firestore path. Before deploying with Supabase compatibility enabled, configure these environment variables for Netlify Functions:

- `SUPABASE_URL`: the existing Supabase project URL.
- `SUPABASE_PUBLISHABLE_KEY`: the existing Supabase publishable key.

These values are already used by the browser's Supabase client; the server function needs them to validate access tokens. They must be configured in the Netlify environment before this code is deployed. Do not place a service-role key in browser code or use it for this flow.

## Data compatibility and migration

- Existing shared samples under the `gestures` Blob key remain untouched and readable.
- New training samples are private to the authenticated account and are not added to the shared seed library.
- The current browser recognizer receives both the shared legacy samples and the signed-in user's private samples.
- Existing shared samples should be reviewed before any future public sign-library import; normalized coordinates are user-contributed data, not automatically verified sign-language content.

## Remaining release checks

- Test valid and invalid bearer tokens against a configured Supabase project.
- Verify two test accounts cannot read or overwrite each other's private sample keys.
- Verify sign-out removes access to private samples while public legacy samples remain readable.
- If retaining the Supabase compatibility provider, configure the two Netlify environment variables before deployment.
- Keep the existing Netlify Blobs store and shared seed data until migration and rollback are verified.

No production function, Netlify setting, live deployment, or production branch was changed during this feature-branch work. Deployment and production cutover still require explicit approval.
