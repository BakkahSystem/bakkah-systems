# نستخدم إصدار Node 20 الأحدث
FROM node:20-alpine

# إضافة المكتبة اللي Next.js بيحتاجها عشان البناء السريع
RUN apk add --no-cache libc6-compat

WORKDIR /app

COPY package*.json ./

RUN npm install

COPY . .

# إيقاف تتبع البيانات الخاص بـ Next.js لتسريع العملية
ENV NEXT_TELEMETRY_DISABLED=1

RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]