FROM node:26.13.1-bookworm-slim AS base
RUN npm install --global pnpm@12.25.1
WORKDIR /app
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml .npmrc ./

FROM base AS build
RUN pnpm install --frozen-lockfile
COPY tsconfig.json tsconfig.build.json nest-cli.json ./
COPY src ./src
RUN pnpm build

FROM base AS prod-deps
# --ignore-scripts: "prepare" runs husky, which is not installed with --prod
RUN pnpm install --frozen-lockfile --prod --ignore-scripts

FROM node:26.13.1-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY --from=prod-deps /app/node_modules ./node_modules
COPY --from=build /app/dist ./dist
COPY --from=build /app/src/database/migrations ./src/database/migrations
COPY package.json ./
USER node
EXPOSE 4000
CMD ["node", "dist/main.js"]