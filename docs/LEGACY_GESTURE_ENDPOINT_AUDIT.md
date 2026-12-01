# Legacy Netlify gesture endpoint security audit

## Scope

This review covers the existing `/.netlify/functions/get-gestures` and `/.netlify/functions/update-gesture` endpoints and their use by the current browser training flow.

## Findings

- The gesture library is intentionally readable without authentication so the existing recognizer can load shared samples.
- **High priority: shared writes are currently unauthenticated.** Anyone who can reach the public `update-gesture` endpoint can add or replace shared gesture samples. Client-side login checks are not an authorization boundary because the endpoint does not validate a signed-in user's token.
- The write endpoint previously accepted unbounded request bodies and names, had no library-size ceiling, and returned internal storage error details to callers.
- The shared library contains normalized hand-landmark coordinates, not camera frames or microphone recordings. Treat these coordinates as user-contributed data, not trusted sign-language content.

## Changes made on the feature branch

- Added a 16 KiB request-body ceiling, including a post-read byte-length check.
- Added strict JSON parsing and a 1–100 character gesture-name limit.
- Preserved the exact 21 finite-number landmark validation.
- Added a 1,000-entry ceiling while still allowing an existing name to be replaced.
- Removed internal storage error details from API responses and logs.
- Kept the existing route and payload shape so the current training client remains compatible.

## Remaining release blocker

The endpoint is **still not authenticated** after these input-hardening changes. Do not treat the validation limits as access control. Before deploying a build that exposes this endpoint, replace shared writes with an authenticated server-side flow that verifies the user's identity and enforces per-user or reviewed-admin permissions. The current browser code's signed-in state alone is not sufficient.

Keep the legacy read path and stored Blob data intact until a verified replacement library and migration are ready. Do not disable or delete the endpoint as part of this audit because that would break the current legacy training path. No production Netlify function was changed by this feature-branch commit.
