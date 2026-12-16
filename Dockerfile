FROM node:24.22.1-bookworm-slim AS build
WORKDIR /app
RUN corepack enable
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
RUN pnpm install --frozen-lockfile
COPY . .
ARG EMBERFALL_ORIGIN
RUN pnpm build

# Export the same static build for the public host, without the build tools.
FROM scratch AS site
COPY --from=build /app/.work/dist/ /

FROM nginx:1.28-alpine
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/.work/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=15s --timeout=4s --start-period=3s --retries=3 CMD wget -q --spider http://127.0.0.1/ || exit 1
