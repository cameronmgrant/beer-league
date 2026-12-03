# syntax=docker/dockerfile:1
# Match the Node major version your codespace and CI use (check with: node -v).
ARG NODE_VERSION=24

FROM node:${NODE_VERSION}-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY tsconfig.json tsconfig.build.json ./
COPY src ./src
RUN npm run build

FROM node:${NODE_VERSION}-bookworm-slim AS runtime
ENV NODE_ENV=production \
    PHOTO_STORAGE_DIR=/data/photos
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/dist ./dist
COPY drizzle ./drizzle
# The app runs as an ordinary user, so the photo folder must belong to that user.
RUN mkdir -p /data/photos && chown -R node:node /data /app
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=20s \
  CMD node -e "fetch('http://localhost:'+(process.env.PORT||3000)+'/api/v1/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
# One copy of the app runs at a time (photos live on one disk), so migrating at start is safe.
CMD ["sh", "-c", "node dist/scripts/migrate.js && node dist/server.js"]