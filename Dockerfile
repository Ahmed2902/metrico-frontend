FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
# Public build configuration only. Never pass provider/database secrets as build args.
ARG NEXT_PUBLIC_SENTRY_DSN
ARG NEXT_PUBLIC_API_URL=https://api.metrico.live
ARG NEXT_PUBLIC_SITE_URL=https://metrico.live
ARG NEXT_PUBLIC_APP_URL=https://app.metrico.live
ARG NEXT_PUBLIC_SHOPIFY_API_KEY
ARG NEXT_PUBLIC_SUPPORT_EMAIL
ARG NEXT_PUBLIC_SHOPIFY_APP_STORE_URL
ARG NEXT_PUBLIC_ENABLE_TIKTOK=true
ARG NEXT_PUBLIC_ENABLE_REVIEW_TESTING=true
ENV NEXT_PUBLIC_SENTRY_DSN=$NEXT_PUBLIC_SENTRY_DSN NEXT_PUBLIC_API_URL=$NEXT_PUBLIC_API_URL NEXT_PUBLIC_SITE_URL=$NEXT_PUBLIC_SITE_URL NEXT_PUBLIC_APP_URL=$NEXT_PUBLIC_APP_URL NEXT_PUBLIC_SHOPIFY_API_KEY=$NEXT_PUBLIC_SHOPIFY_API_KEY NEXT_PUBLIC_SUPPORT_EMAIL=$NEXT_PUBLIC_SUPPORT_EMAIL NEXT_PUBLIC_SHOPIFY_APP_STORE_URL=$NEXT_PUBLIC_SHOPIFY_APP_STORE_URL NEXT_PUBLIC_ENABLE_TIKTOK=$NEXT_PUBLIC_ENABLE_TIKTOK NEXT_PUBLIC_ENABLE_REVIEW_TESTING=$NEXT_PUBLIC_ENABLE_REVIEW_TESTING NEXT_TELEMETRY_DISABLED=1
RUN test -n "$NEXT_PUBLIC_SHOPIFY_API_KEY" && test -n "$NEXT_PUBLIC_SUPPORT_EMAIL"
RUN npm run build

FROM scratch AS release-artifact
COPY --from=build /app/.next/standalone /standalone
COPY --from=build /app/.next/static /static
COPY --from=build /app/public /public

FROM node:22-bookworm-slim AS runtime
WORKDIR /app
ENV NODE_ENV=production NEXT_TELEMETRY_DISABLED=1 PORT=3000 HOSTNAME=0.0.0.0
COPY --from=release-artifact --chown=node:node /standalone ./
COPY --from=release-artifact --chown=node:node /static ./.next/static
COPY --from=release-artifact --chown=node:node /public ./public
USER node
EXPOSE 3000
HEALTHCHECK --interval=30s --timeout=5s --start-period=30s CMD node -e "fetch('http://127.0.0.1:3000/api/health').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"
CMD ["node", "server.js"]

