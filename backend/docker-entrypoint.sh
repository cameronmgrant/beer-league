#!/bin/sh
set -e

# Started as root: give the photo folder to the app user, then continue as that user.
# Mounted disks usually arrive owned by root, which would stop the app from saving photos.
if [ "$(id -u)" = "0" ]; then
  : "${PHOTO_STORAGE_DIR:=/data/photos}"
  mkdir -p "$PHOTO_STORAGE_DIR"
  chown node:node "$PHOTO_STORAGE_DIR"
  exec setpriv --reuid=node --regid=node --init-groups "$0" "$@"
fi

# One copy of the app runs at a time (photos live on one disk), so migrating at start is safe.
node dist/scripts/migrate.js
exec node dist/server.js