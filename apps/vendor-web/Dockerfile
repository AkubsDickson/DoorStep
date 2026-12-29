FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ packages/
COPY apps/vendor-web/ apps/vendor-web/

RUN pnpm install --filter @doorstep/vendor-web...
RUN pnpm --filter @doorstep/vendor-web... build

WORKDIR /app/apps/vendor-web
ENV NODE_ENV=production
EXPOSE 3002
CMD ["pnpm", "start"]
