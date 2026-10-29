# 1. التحديث لنسخة Node 22 عشان تحذير Supabase يختفي
FROM node:22-alpine

RUN apk add --no-cache libc6-compat
WORKDIR /app
COPY package*.json ./
RUN npm install
COPY . .

ENV NEXT_TELEMETRY_DISABLED=1

# 2. توفير المتغيرات العامة للسيرفر وقت البناء عشان Next.js ميقعش
ENV NEXT_PUBLIC_SUPABASE_URL="https://gfczpdoewlzjgmhjsgmj.supabase.co"
ENV NEXT_PUBLIC_SUPABASE_ANON_KEY="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImdmY3pwZG9ld2x6amdtaGpzZ21qIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTA4ODQ1ODYsImV4cCI6MjEwNjQ2MDU4Nn0.-5VKnXfPsLRJZB512A52c6xLOYHDPgkIbDNIlCUfqzw"

RUN npm run build
EXPOSE 3000
CMD ["npm", "start"]