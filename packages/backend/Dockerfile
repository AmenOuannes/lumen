FROM node:22-bookworm-slim AS build

RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
RUN npm ci
RUN npx prisma generate --schema packages/backend/prisma/schema.prisma
RUN npm run backend:build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
RUN apt-get update && apt-get install -y --no-install-recommends openssl && rm -rf /var/lib/apt/lists/*
WORKDIR /app

COPY package.json package-lock.json ./
COPY packages/backend/package.json ./packages/backend/package.json
COPY packages/backend/prisma ./packages/backend/prisma
COPY packages/dashboard/package.json ./packages/dashboard/package.json
COPY packages/sdk/package.json ./packages/sdk/package.json
RUN npm ci --omit=dev
RUN npx prisma generate --schema packages/backend/prisma/schema.prisma

COPY --from=build /app/packages/backend/dist ./packages/backend/dist
USER node
EXPOSE 3001
CMD ["sh", "-c", "./node_modules/.bin/prisma migrate deploy --schema packages/backend/prisma/schema.prisma && exec node packages/backend/dist/main.js"]
