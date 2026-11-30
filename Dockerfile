FROM alpine:3.22

ARG PB_VERSION=0.40.6
ARG PB_SHA256=0e1f609158ed945f809f8a02ae012aa0427129c66ebb63c1aee76f2c0309373f

RUN apk add --no-cache ca-certificates unzip \
    && wget -O /tmp/pocketbase.zip "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" \
    && echo "${PB_SHA256}  /tmp/pocketbase.zip" | sha256sum -c - \
    && unzip /tmp/pocketbase.zip -d /pb/ \
    && rm /tmp/pocketbase.zip

WORKDIR /pb

COPY pb_migrations /pb/pb_migrations

EXPOSE 10000

CMD ["sh", "-c", "/pb/pocketbase serve --http=0.0.0.0:${PORT:-10000} --dir=/pb/pb_data --migrationsDir=/pb/pb_migrations --encryptionEnv=PB_ENCRYPTION_KEY --origins=${POCKETBASE_ALLOWED_ORIGINS:-https://gesturetalk-ai.netlify.app}"]
