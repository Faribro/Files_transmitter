# ==============================================================================
# Enterprise Multi-Stage Hardened Dockerfile for Next.js Standalone PWA
# Both stages use bookworm-slim (Debian/glibc) to match better-sqlite3 native addon
# ==============================================================================

# --- Build Stage (Debian/glibc — must match runner to avoid musl/glibc mismatch) ---
FROM docker.io/library/node:20-bookworm-slim AS builder
# Build tools needed to compile better-sqlite3 native addon against glibc
RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 make g++ && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .
ENV NEXT_TELEMETRY_DISABLED=1
RUN npm run build

# --- Production Runtime Stage (Debian/glibc — same libc as builder) ---
# IMPORTANT: must stay bookworm-slim (glibc). better-sqlite3 .node binary
# is glibc-linked. Alpine (musl) has no ld-linux-x86-64.so.2 and will fail.
FROM docker.io/library/node:20-bookworm-slim AS runner
WORKDIR /app

ENV NODE_ENV=production
ENV NEXT_TELEMETRY_DISABLED=1
ENV PORT=3000
ENV HOSTNAME="0.0.0.0"

# Establish unprivileged system user boundaries
RUN groupadd --system --gid 1001 nodejs && \
    useradd --system --uid 1001 -g nodejs nextjs

# Copy compiled standalone bundle
COPY --from=builder /app/public ./public
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

# Copy native node_modules so better-sqlite3 .node binary is available at runtime
# (Next.js standalone bundles JS but not native addons)
COPY --from=builder --chown=nextjs:nodejs /app/node_modules ./node_modules

USER nextjs
EXPOSE 3000

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD node -e "require('http').get('http://127.0.0.1:3000/manifest.webmanifest', (r) => {if (r.statusCode !== 200) process.exit(1);})"

CMD ["node", "server.js"]
