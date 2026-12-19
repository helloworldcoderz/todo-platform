FROM node:22-alpine AS build
WORKDIR /app
RUN corepack enable
COPY package.json ./
COPY .yarnrc.yml ./
COPY yarn.lock ./
RUN corepack yarn install --immutable
COPY . .
RUN corepack yarn build

FROM nginx:1.27-alpine
COPY nginx/default.conf /etc/nginx/conf.d/default.conf
COPY --chmod=755 nginx/40-todo-ui-config.sh /docker-entrypoint.d/40-todo-ui-config.sh
COPY --from=build /app/dist /usr/share/nginx/html
EXPOSE 80
