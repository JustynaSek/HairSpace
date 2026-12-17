# Stage 1: Build Angular PWA
FROM node:22-slim AS frontend-build
WORKDIR /app/frontend
COPY frontend/package*.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Build Fastify TypeScript backend
FROM node:22-slim AS backend-build
WORKDIR /app/backend
COPY backend/package*.json ./
RUN npm ci
COPY backend/ ./
RUN npm run build

# Stage 3: Minimal production runtime (API + SQLite + static PWA)
FROM node:22-slim AS runtime
WORKDIR /app/backend

ENV NODE_ENV=production
ENV PORT=3000
ENV HOST=0.0.0.0
ENV STATIC_DIR=/app/public
ENV DATABASE_PATH=/data/salon.db

COPY backend/package*.json ./
RUN npm ci --omit=dev

COPY --from=backend-build /app/backend/dist ./dist
COPY --from=frontend-build /app/frontend/dist/frontend/browser /app/public

RUN mkdir -p /data

EXPOSE 3000
CMD ["node", "dist/server.js"]
