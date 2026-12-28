FROM node:22-alpine AS builder

WORKDIR /app

COPY package*.json ./
RUN npm ci

COPY . .

ARG VITE_USE_MOCK=false
ENV VITE_USE_MOCK=$VITE_USE_MOCK

RUN npm run build

FROM nginx:alpine

COPY nginx.conf /etc/nginx/conf.d/default.conf
COPY 99-print-url.sh /docker-entrypoint.d/99-print-url.sh
RUN chmod +x /docker-entrypoint.d/99-print-url.sh
COPY --from=builder /app/dist /usr/share/nginx/html

EXPOSE 80
