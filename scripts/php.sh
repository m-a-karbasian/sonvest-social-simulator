#!/bin/sh
# Runs a PHP script with PHP from PHP_BIN (environment, or the settings files in SH_PHP_CONFIG, default simulator.env)
# or php on PATH.   Usage: sh scripts/php.sh script.php [args]
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
if [ -z "$PHP_BIN" ]; then
  for f in ${SH_PHP_CONFIG:-simulator.env}; do
    if [ -z "$PHP_BIN" ] && [ -f "$ROOT/$f" ]; then
      PHP_BIN="$(sed -n 's/^PHP_BIN=//p' "$ROOT/$f" | tail -n 1)"
    fi
  done
fi
PHP_BIN="${PHP_BIN:-php}"
if ! command -v "$PHP_BIN" >/dev/null 2>&1; then
  echo "ERROR: PHP was not found. Install PHP 8.x or set PHP_BIN in ${SH_PHP_CONFIG:-simulator.env}." >&2
  exit 1
fi
exec "$PHP_BIN" "$@"
