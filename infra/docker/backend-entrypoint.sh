#!/bin/sh
set -e

node /usr/local/bin/wait-for.js "${POSTGRES_HOST:-postgres}" "${POSTGRES_PORT:-5432}" 60000
node /usr/local/bin/wait-for.js "${REDIS_HOST:-redis}" "${REDIS_PORT:-6379}" 60000

if [ "${RUN_MIGRATIONS:-false}" = "true" ]; then
  npx typeorm migration:run -d dist/data-source.js
fi

exec "$@"
