FROM node:22-bookworm-slim AS build

WORKDIR /app
COPY package.json package-lock.json ./
COPY packages ./packages
RUN npm ci
RUN npm run dashboard:build

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
ENV PORT=3000
WORKDIR /app

COPY --from=build --chown=node:node /app/packages/dashboard/.next/standalone ./
COPY --from=build --chown=node:node /app/packages/dashboard/.next/static ./packages/dashboard/.next/static
USER node
EXPOSE 3000
CMD ["node", "packages/dashboard/server.js"]
