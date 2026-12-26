# 知己 ZHIJI 后端生产镜像（多阶段构建 + 非 root 运行 + 内置健康检查）
FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build

FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production
ENV HOST=0.0.0.0
ENV PORT=8787

COPY package*.json ./
RUN npm ci --omit=dev && mkdir -p /app/data/blobs && chown -R node:node /app
COPY --from=builder --chown=node:node /app/dist ./dist

USER node
EXPOSE 8787

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1:8787/api/v1/health || exit 1

CMD ["node", "dist/index.js"]
