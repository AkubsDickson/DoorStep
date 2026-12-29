FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ packages/
COPY apps/admin/ apps/admin/

RUN pnpm install --filter @doorstep/admin...
RUN pnpm --filter @doorstep/admin... build

WORKDIR /app/apps/admin
ENV NODE_ENV=production
EXPOSE 3000
CMD ["pnpm", "start"]
