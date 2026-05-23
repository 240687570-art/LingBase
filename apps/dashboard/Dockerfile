FROM node:24-alpine AS deps
WORKDIR /app
COPY package.json package-lock.json tsconfig.base.json ./
COPY apps/dashboard/package.json apps/dashboard/package.json
COPY packages/sdk-js/package.json packages/sdk-js/package.json
COPY packages/shared/package.json packages/shared/package.json
RUN npm ci

FROM deps AS build
WORKDIR /app
ARG VITE_LINGBASE_API_URL=/api
ENV VITE_LINGBASE_API_URL=${VITE_LINGBASE_API_URL}
COPY apps/dashboard apps/dashboard
COPY packages packages
RUN npm run build --workspace @lingbase/dashboard

FROM nginx:1.27-alpine AS runner
COPY --from=build /app/apps/dashboard/dist /usr/share/nginx/html
COPY infra/production/dashboard.nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
