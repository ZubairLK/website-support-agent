FROM node:24-alpine AS builder
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY build.mjs ./
COPY widget ./widget
COPY examples ./examples
RUN npm run build

FROM node:24-alpine
WORKDIR /app
COPY --from=builder /app/dist ./dist
COPY server ./server
USER node
ENV NODE_ENV=production
CMD ["node","server/index.mjs"]
