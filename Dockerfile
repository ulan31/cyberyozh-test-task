# syntax=docker/dockerfile:1

# ---- Base -------------------------------------------------------------------
FROM node:24-alpine AS base
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ---- Dependencies -----------------------------------------------------------
FROM base AS deps
# Required by some native/optional packages on musl (e.g. sharp, swc).
RUN apk add --no-cache libc6-compat
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ---- Build ------------------------------------------------------------------
FROM base AS builder
ARG NEXT_PUBLIC_SITE_URL=http://localhost:3000
ARG JSONPLACEHOLDER_API_URL=https://jsonplaceholder.typicode.com
ENV NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL \
    JSONPLACEHOLDER_API_URL=$JSONPLACEHOLDER_API_URL
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# Cache Components + generateStaticParams prerender all 100 post pages, 100
# comment pages, OG images and the RSS/sitemap routes at build time, so the
# upstream API must be reachable during the build (GETs retry three times).
RUN npm run build

# ---- Runtime ----------------------------------------------------------------
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    HOSTNAME=0.0.0.0

RUN addgroup --system --gid 1001 nodejs \
 && adduser --system --uid 1001 nextjs

WORKDIR /app

# Static assets + self-contained standalone server (output: 'standalone').
COPY --from=builder --chown=nextjs:nodejs /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:3000/api/health >/dev/null || exit 1

CMD ["node", "server.js"]
