FROM node:22-alpine AS base
RUN corepack enable && corepack prepare pnpm@10.28.2 --activate
WORKDIR /app

COPY package.json pnpm-workspace.yaml tsconfig.base.json ./
COPY packages/ packages/
COPY apps/api/ apps/api/

RUN pnpm install --filter @doorstep/api...
RUN pnpm --filter @doorstep/api... build

WORKDIR /app/apps/api
ENV NODE_ENV=production
EXPOSE 3001
CMD ["sh", "-c", "if [ -n \"$DATABASE_URL\" ]; then node dist/src/database/migrate.js; fi && node dist/src/main.js"]
