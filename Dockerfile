# Base image bisa diganti, mis. mirror: --build-arg NODE_IMAGE=public.ecr.aws/docker/library/node:24-slim
ARG NODE_IMAGE=node:24-slim

# Tahap 1: pasang dependensi dan bangun antarmuka web ke dist/.
FROM ${NODE_IMAGE} AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY tsconfig.json ./
COPY apps apps
COPY packages packages
COPY fixtures fixtures
COPY migrations migrations
COPY tests tests
RUN npm run build && npm prune --omit=dev --no-audit --no-fund

# Tahap 2: image produksi, hanya kode server dan dependensi runtime.
FROM ${NODE_IMAGE}
ENV NODE_ENV=production \
    NODE_NO_WARNINGS=1 \
    HOST=0.0.0.0 \
    PORT=8787 \
    DATA_DIR=/data
WORKDIR /app
COPY --from=build /app/package.json ./
COPY --from=build /app/node_modules node_modules
COPY --from=build /app/dist dist
COPY apps/api apps/api
COPY apps/server apps/server
COPY apps/web/public/_headers apps/web/public/_headers
COPY packages packages
COPY fixtures fixtures
COPY migrations migrations
RUN mkdir -p /data && chown node:node /data
USER node
VOLUME /data
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:'+process.env.PORT+'/api/health').then(r=>process.exit(r.ok?0:1),()=>process.exit(1))"
CMD ["node", "apps/server/main.ts"]
