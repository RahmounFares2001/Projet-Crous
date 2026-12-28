FROM node:22-alpine

WORKDIR /app

RUN apk add --no-cache openssl

COPY package*.json ./
RUN npm ci

COPY prisma ./prisma
COPY prisma7.config.ts tsconfig*.json nest-cli.json ./
COPY src ./src

RUN npx prisma generate --config prisma7.config.ts && npm run build

EXPOSE 3000

CMD ["sh", "-c", "if [ -d prisma/migrations ] && [ \"$(ls -A prisma/migrations)\" ]; then npx prisma migrate deploy --config prisma7.config.ts; else npx prisma db push --config prisma7.config.ts; fi && node dist/main.js"]
