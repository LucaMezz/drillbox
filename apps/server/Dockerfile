FROM node:26-slim AS builder
RUN npm install -g pnpm@12
WORKDIR /app

COPY . .
RUN --mount=type=cache,target=/pnpm-store pnpm install --store-dir /pnpm-store

ENV NODE_ENV=production
RUN cd apps/server && pnpm run build

FROM node:26-slim AS runner
WORKDIR /app
ENV NODE_ENV=production
COPY --from=builder /app /app

EXPOSE 3000

WORKDIR /app/apps/server
# Run as the image's unprivileged user
USER node
CMD ["node", "dist/index.mjs"]
