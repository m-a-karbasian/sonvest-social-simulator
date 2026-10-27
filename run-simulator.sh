#!/bin/sh
# Starts the standalone Social Content Preview at http://localhost:8081/ (only PHP 8 needed; no WordPress or
# database). Settings: simulator.env. Options: --no-browser --port=8082 --host=localhost --check. Stop with Ctrl+C.
DIR="$(cd "$(dirname "$0")" && pwd)"
SH_PHP_CONFIG="simulator.env" exec sh "$DIR/scripts/php.sh" "$DIR/scripts/simulator.php" "$@"
