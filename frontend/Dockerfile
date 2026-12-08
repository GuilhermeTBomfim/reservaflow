FROM node:22.22.0-alpine

WORKDIR /app
RUN chown node:node /app
USER node
COPY --chown=node:node package*.json ./
RUN npm ci
COPY --chown=node:node . .
RUN npm run build

EXPOSE 5173
CMD ["npm", "exec", "--", "vite", "preview", "--host", "0.0.0.0", "--port", "5173", "--strictPort"]
