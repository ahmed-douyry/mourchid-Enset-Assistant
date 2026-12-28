FROM node:26-alpine@sha256:5f34ae846dc28d3666d2929d94301a3cf79ca946c36f467525ee869dfb171e33 AS builder
WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package.json package-lock.json ./
RUN npm ci
COPY --chown=node:node . .

ARG VITE_API_BASE_URL=http://localhost:8000
ARG VITE_KEYCLOAK_URL=http://localhost:8080
ARG VITE_KEYCLOAK_REALM=mourchid
ARG VITE_KEYCLOAK_CLIENT_ID=mourchid-web
RUN npm run build

FROM nginx/nginx-unprivileged:alpine-slim@sha256:41186d0f4620ce732fbd36d2119ddc33df5b8e608cebbda849bf46ffbbfa2eaa
COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=builder /app/dist /usr/share/nginx/html
USER 101
EXPOSE 8080
