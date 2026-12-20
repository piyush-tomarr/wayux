# One image for every layout. MODULES decides what a container runs.
FROM node:26-alpine
WORKDIR /app
ENV NODE_ENV=production
COPY package.json package-lock.json ./
RUN npm ci --omit=dev
COPY *.ts ./
USER node
EXPOSE 3000 9090
# No npm here: node has to get SIGTERM itself.
CMD ["node", "main.ts"]
