FROM nginx:1.30-alpine-slim
RUN apk upgrade --no-cache && \
    printf 'server {\n  listen 80;\n  root /usr/share/nginx/html;\n  index index.html;\n  etag off;\n  add_header Cache-Control "no-store, no-cache, must-revalidate, proxy-revalidate, max-age=0";\n}\n' > /etc/nginx/conf.d/default.conf
COPY web_dist /usr/share/nginx/html
EXPOSE 80

