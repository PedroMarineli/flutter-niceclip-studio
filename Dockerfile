FROM nginx:1.25-alpine
COPY web_dist /usr/share/nginx/html
EXPOSE 80

