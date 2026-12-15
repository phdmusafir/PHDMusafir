# The PHDMusafir API: Express + Mongoose, images processed with sharp.
FROM node:22-alpine

ENV NODE_ENV=production
WORKDIR /app

# Dependencies first, so code changes don't reinstall them
COPY package.json package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

COPY . .

# Uploaded images; a folder on the VPS is mounted here (see docker-compose.yml)
RUN mkdir -p /app/uploads && chown node:node /app/uploads
ENV UPLOAD_DIR=/app/uploads

USER node
EXPOSE 5000

# Healthy only once MongoDB is connected (see /api/health in server.js)
HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=5 \
  CMD wget -qO- http://127.0.0.1:5000/api/health > /dev/null || exit 1

CMD ["node", "server.js"]
