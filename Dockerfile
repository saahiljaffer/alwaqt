FROM node:24-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci --ignore-scripts
COPY vite.config.mts tsconfig.json ./
COPY src ./src
RUN npm run build:api && npm prune --omit=dev --ignore-scripts

FROM node:24-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production HOST=0.0.0.0 PORT=3002
COPY --from=build /app/node_modules ./node_modules
COPY --from=build /app/dist/api ./dist/api
COPY package.json server.mjs prayertimes.db ./
COPY drizzle ./drizzle
USER node
CMD ["node", "server.mjs"]
