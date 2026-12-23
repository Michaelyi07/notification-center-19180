# Fallback container image (optional — the plain npm install && npm start path
# on Node >= 18 is the primary way to run this repo).
# MongoDB is an external dependency: pass MONGODB_URI pointing at a reachable
# mongod, e.g.
#   docker build -t notification-center . && docker run -p 4180:4180 \
#     -e MONGODB_URI=mongodb://host.docker.internal:27017/notification_center \
#     notification-center
FROM node:20
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
EXPOSE 4180
CMD ["node", "server.js"]
