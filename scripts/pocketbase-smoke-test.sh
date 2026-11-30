#!/usr/bin/env bash
set -euo pipefail

IMAGE="${1:-sign-talk-ai-pocketbase:ci}"
NAME="sign-talk-ai-pocketbase-smoke"
BASE_URL="http://127.0.0.1:8090"
ADMIN_EMAIL="ci-smoke@example.invalid"
ADMIN_PASSWORD="ci-smoke-password-$(date +%s)-A9!"

cleanup() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
}
trap cleanup EXIT

docker rm -f "$NAME" >/dev/null 2>&1 || true
docker run -d --name "$NAME" -p 8090:10000 -e PB_ENCRYPTION_KEY=0123456789abcdef0123456789abcdef "$IMAGE" >/dev/null

ready=0
for _ in $(seq 1 40); do
  if curl --silent --fail "$BASE_URL/api/health" >/dev/null; then
    ready=1
    break
  fi
  if [ "$(docker inspect -f '{{.State.Running}}' "$NAME" 2>/dev/null || true)" != "true" ]; then
    docker logs "$NAME"
    echo "PocketBase exited before becoming healthy." >&2
    exit 1
  fi
  sleep 1
done

if [ "$ready" != "1" ]; then
  docker logs "$NAME"
  echo "PocketBase health check timed out." >&2
  exit 1
fi

docker exec "$NAME" /pb/pocketbase superuser create "$ADMIN_EMAIL" "$ADMIN_PASSWORD" --dir=/pb/pb_data --encryptionEnv=PB_ENCRYPTION_KEY >/dev/null

TOKEN="$(curl --silent --show-error --fail \
  -X POST "$BASE_URL/api/collections/_superusers/auth-with-password" \
  -H "Content-Type: application/json" \
  -d "{\"identity\":\"$ADMIN_EMAIL\",\"password\":\"$ADMIN_PASSWORD\"}" \
  | node -e 'let s="";process.stdin.on("data",d=>s+=d).on("end",()=>process.stdout.write(JSON.parse(s).token))')"

COLLECTIONS="$(curl --silent --show-error --fail \
  "$BASE_URL/api/collections?page=1&perPage=100" \
  -H "Authorization: $TOKEN")"

for collection in app_users user_preferences conversations conversation_messages personal_signs sign_library; do
  if ! printf '%s' "$COLLECTIONS" | node -e '
    let s="";process.stdin.on("data",d=>s+=d).on("end",()=>{
      const data=JSON.parse(s);
      const found=(data.items||[]).some(item=>item.name===process.argv[1]);
      process.exit(found?0:1);
    })' "$collection"; then
    echo "Expected PocketBase collection missing: $collection" >&2
    exit 1
  fi
done

printf '%s' "$COLLECTIONS" | node scripts/pocketbase-schema-assert.js

PB_TEST_URL="$BASE_URL" PB_ADMIN_TOKEN="$TOKEN" node scripts/pocketbase-access-test.mjs

echo "PocketBase health, schema, access rules, and two-user isolation verified."
