FROM node:24-bookworm-slim AS build
WORKDIR /app
ARG VITE_API_BASE_URL=
ARG VITE_REALTIME_ENABLED=false
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ENV VITE_REALTIME_ENABLED=${VITE_REALTIME_ENABLED}
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:stable-alpine AS runtime
ENV PORT=80
ENV NGINX_ENVSUBST_FILTER=^PORT$
COPY nginx.conf.template /etc/nginx/templates/default.conf.template
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 CMD-SHELL wget -q -O /dev/null "http://127.0.0.1:$${PORT:-80}/" || exit 1
