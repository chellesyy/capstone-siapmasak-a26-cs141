FROM node:22-bookworm AS frontend-builder
WORKDIR /app/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
ARG VITE_SIAPMASAK_DATASET=synthetic
ENV VITE_USE_MOCK=false VITE_API_URL=/api/v1
RUN npm run build

FROM node:22-bookworm AS backend-dependencies
WORKDIR /app/backend
COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev

FROM node:22-bookworm-slim
WORKDIR /app/backend
ENV NODE_ENV=production WEB_DIST_DIR=/app/frontend/dist PORT=3000
COPY --chown=node:node backend/ ./
COPY --chown=node:node --from=backend-dependencies /app/backend/node_modules ./node_modules
COPY --chown=node:node --from=frontend-builder /app/frontend/dist /app/frontend/dist
USER node
EXPOSE 3000
CMD ["node", "src/server.js"]
