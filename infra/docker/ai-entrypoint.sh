#!/bin/sh
set -e

if [ -n "${REDIS_HOST:-}" ]; then
  python /usr/local/bin/wait-for.py "${REDIS_HOST}" "${REDIS_PORT:-6379}" 60
fi

exec "$@"
