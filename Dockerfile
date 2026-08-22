# Multi-stage Dockerfile for EduCity (Vite + Express)
# Stage 1: Build client and server
FROM node:20-alpine AS builder

WORKDIR /app

# Copy root and server manifests
COPY package*.json ./
COPY server/package*.json ./server/

# Install all dependencies
RUN npm ci
RUN cd server && npm ci

# Copy source code
COPY . .

# Build Vite frontend and Express TypeScript server
RUN npm run build
RUN cd server && npm run build

# Stage 2: Production runner
FROM node:20-alpine AS runner

WORKDIR /app

ENV NODE_ENV=production
ENV PORT=8080

# Copy manifests and install production dependencies
COPY package*.json ./
COPY server/package*.json ./server/
RUN cd server && npm ci --omit=dev

# Copy built artifacts
COPY --from=builder /app/dist ./dist
COPY --from=builder /app/server/dist ./server/dist

EXPOSE 8080

CMD ["node", "server/dist/index.js"]
