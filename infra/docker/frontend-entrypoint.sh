#!/bin/sh
set -e

if [ -n "${BACKEND_HOST:-}" ]; then
  node /usr/local/bin/wait-for.js "${BACKEND_HOST}" "${BACKEND_PORT:-4000}" 60000
fi

exec "$@"
