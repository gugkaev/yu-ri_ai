
FROM node:18-slim AS base
RUN apt-get update && apt-get install -y --no-install-recommends tini && rm -rf /var/lib/apt/lists/*

# Build stage: install deps and build in ONE stage to avoid native binding issues
# (@tailwindcss/oxide native Rust binary requires glibc — node:18-slim uses Debian/glibc)
FROM base AS builder
WORKDIR /app

COPY package.json ./
RUN npm install
# Explicitly install the linux-x64-gnu native binary for @tailwindcss/oxide.
# npm sometimes skips optional platform-specific deps (npm bug #4828).
# We read the oxide version already installed and install the matching binary directly.
RUN OXIDE_VER=$(node -e "console.log(require('./node_modules/@tailwindcss/oxide/package.json').version)") && \
    npm install --no-save "@tailwindcss/oxide-linux-x64-gnu@$OXIDE_VER"

COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# Build arguments
ARG NEXT_PUBLIC_API_BASE_URL
ARG BACKEND_PROXY_URL

ENV NEXT_PUBLIC_API_BASE_URL=$NEXT_PUBLIC_API_BASE_URL
ENV BACKEND_PROXY_URL=$BACKEND_PROXY_URL

RUN npm run build

# Production image, copy all the files and run next

FROM base AS runner
WORKDIR /app

ENV NODE_ENV production
ENV NEXT_TELEMETRY_DISABLED 1
ENV TMPDIR /tmp
ENV XDG_CACHE_HOME /tmp/.cache
ENV OTEL_SDK_DISABLED true
ENV DISABLE_OTEL true
ENTRYPOINT ["/usr/bin/tini", "--"]

RUN groupadd --system --gid 1001 nodejs
RUN useradd --system --uid 1001 --gid nodejs nextjs

COPY --from=builder /app/public ./public

# Set the correct permission for prerender cache
RUN mkdir -p .next /tmp/.cache
RUN chown nextjs:nodejs .next /tmp /tmp/.cache

# Automatically leverage output traces to reduce image size
# https://nextjs.org/docs/advanced-features/output-file-tracing
COPY --from=builder --chown=nextjs:nodejs /app/.next/standalone ./
COPY --from=builder --chown=nextjs:nodejs /app/.next/static ./.next/static

USER nextjs

EXPOSE 3000

ENV PORT 3000
# set hostname to localhost
ENV HOSTNAME "0.0.0.0"

CMD ["node", "server.js"]
