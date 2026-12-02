FROM node:24-slim
WORKDIR /app
# commit.txt* : optional, written by Cloud Build
COPY package.json package-lock.json commit.txt* ./
RUN npm ci
COPY tsconfig.json ./
COPY src ./src
RUN npm run build
ENV NODE_ENV=production
EXPOSE 8080
CMD ["node", "dist/index.js"]
