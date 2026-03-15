# ==================== 阶段一：构建 ====================
FROM node:20-alpine AS builder

WORKDIR /app

# 先复制依赖文件，利用 Docker 层缓存
COPY package*.json ./
RUN npm install

# 复制源码
COPY . .

# 确保 node_modules/.bin 有执行权限（防止 Windows 传来的文件权限丢失）
RUN chmod -R +x node_modules/.bin

# 构建生产包（自动读取 .env.production）
RUN npm run build

# ==================== 阶段二：运行 ====================
FROM nginx:alpine

# 复制构建产物到 Nginx 静态目录
COPY --from=builder /app/dist /usr/share/nginx/html

# 复制自定义 Nginx 配置
COPY nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

CMD ["nginx", "-g", "daemon off;"]
