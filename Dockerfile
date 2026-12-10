FROM node:22-alpine AS builder
WORKDIR /app

# Railway otomatis meneruskan service Variables ke Docker build ARG
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_ANON_KEY
ARG VITE_VAPID_PUBLIC_KEY
ARG VITE_API_URL=""
ARG VITE_APK_DOWNLOAD_URL="https://github.com/Joo-Geovanie/kalakas/releases/latest/download/KalaKas.apk"

ENV VITE_SUPABASE_URL=$VITE_SUPABASE_URL
ENV VITE_SUPABASE_ANON_KEY=$VITE_SUPABASE_ANON_KEY
ENV VITE_VAPID_PUBLIC_KEY=$VITE_VAPID_PUBLIC_KEY
ENV VITE_API_URL=$VITE_API_URL
ENV VITE_APK_DOWNLOAD_URL=$VITE_APK_DOWNLOAD_URL

COPY package.json package-lock.json ./
COPY web/package.json ./web/
COPY server/package.json ./server/

RUN npm ci --include=dev

COPY . .
RUN npm run build

FROM node:22-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY web/package.json ./web/
COPY server/package.json ./server/

RUN npm ci --omit=dev

COPY --from=builder /app/web/dist ./web/dist
COPY --from=builder /app/server/dist ./server/dist

EXPOSE 3001
CMD ["node", "server/dist/index.js"]
