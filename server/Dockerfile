FROM node:22-bookworm-slim

ENV DEBIAN_FRONTEND=noninteractive

RUN apt-get update && apt-get install -y --no-install-recommends \
    python3 python3-venv python3-pip openssl libgomp1 libatomic1 ca-certificates \
    && rm -rf /var/lib/apt/lists/*

# Python + Playwright + LightGBM environment for ai-service
WORKDIR /app/ai-service
COPY ai-service/requirements.txt ./requirements.txt
RUN python3 -m venv /opt/ai-venv \
    && /opt/ai-venv/bin/pip install --no-cache-dir -r requirements.txt \
    && /opt/ai-venv/bin/playwright install chromium \
    && /opt/ai-venv/bin/playwright install-deps chromium

COPY ai-service ./

# NestJS + Prisma backend
WORKDIR /app/server
COPY server/package*.json ./
RUN npm ci

COPY server/prisma ./prisma
COPY server/prisma7.config.ts server/tsconfig*.json server/nest-cli.json ./
COPY server/src ./src

RUN npx prisma generate --config prisma7.config.ts && npm run build

EXPOSE 3000

CMD ["sh", "-c", "if [ -d prisma/migrations ] && [ \"$(ls -A prisma/migrations)\" ]; then npx prisma migrate deploy --config prisma7.config.ts; else npx prisma db push --config prisma7.config.ts; fi && node dist/main.js"]
