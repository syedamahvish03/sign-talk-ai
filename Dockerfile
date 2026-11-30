FROM alpine:3.22

ARG PB_VERSION=0.40.6

RUN apk add --no-cache ca-certificates unzip \
    && wget -O /tmp/pocketbase.zip "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" \
    && unzip /tmp/pocketbase.zip -d /pb/ \
    && rm /tmp/pocketbase.zip

WORKDIR /pb

COPY pb_migrations /pb/pb_migrations

EXPOSE 10000

CMD ["sh", "-c", "/pb/pocketbase serve --http=0.0.0.0:${PORT:-10000} --dir=/pb/pb_data --migrationsDir=/pb/pb_migrations --encryptionEnv=PB_ENCRYPTION_KEY --origins=${POCKETBASE_ALLOWED_ORIGINS:-https://gesturetalk-ai.netlify.app}"]
