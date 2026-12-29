FROM node:22-alpine
WORKDIR /app

COPY backend/package*.json ./backend/
RUN npm --prefix ./backend ci --omit=dev

COPY backend ./backend
COPY zkp/build ./zkp/build
COPY zkp/keys ./zkp/keys

WORKDIR /app/backend
RUN mkdir -p uploads/licences uploads/ai-scans logs

EXPOSE 5000
HEALTHCHECK --interval=30s --timeout=5s --start-period=15s --retries=3 \
  CMD wget -qO- http://127.0.0.1:5000/api/v1/health || exit 1

CMD ["node", "src/server.js"]
