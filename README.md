# CodeCollab OJ - 在线实时协作评测系统前端

基于 Vue 3 + TypeScript 的在线实时协作评测系统前端项目。

## 功能特性

- ✅ **Monaco Editor 代码编辑器**：禁用代码补全，模拟真实面试环境
- ✅ **实时协作编辑**：基于 WebSocket 的多人在线协作编程
- ✅ **题目展示**：Markdown 格式的题目内容展示
- ✅ **代码提交与判题**：支持代码提交和判题结果实时显示
- ✅ **AI 辅助诊断**：代码错误时的 AI 智能诊断功能
- ✅ **协作房间**：创建协作房间，多人实时协同编程

## 技术栈

- **框架**: Vue 3 + TypeScript
- **构建工具**: Vite
- **编辑器**: Monaco Editor
- **UI 组件库**: Arco Design Vue
- **状态管理**: Pinia
- **路由**: Vue Router
- **实时通信**: Socket.IO Client
- **HTTP 客户端**: Axios

## 项目结构

```
src/
├── components/          # 组件
│   └── CodeEditor.vue   # Monaco Editor 代码编辑器组件
├── views/               # 页面视图
│   ├── Home.vue         # 首页（题目列表）
│   ├── Problem.vue       # 题目详情页
│   └── CollaborationRoom.vue  # 协作房间页
├── stores/              # Pinia 状态管理
│   └── user.ts          # 用户状态
├── utils/               # 工具函数
│   ├── api.ts           # API 接口
│   └── websocket.ts     # WebSocket 服务
├── router/              # 路由配置
│   └── index.ts
├── App.vue              # 根组件
└── main.ts              # 入口文件
```

## 安装与运行

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

访问 http://localhost:3000

### 构建生产版本

```bash
npm run build
```

### 预览生产构建

```bash
npm run preview
```

## 功能说明

### 1. 首页（Home）
- 显示题目列表
- 展示题目统计信息（提交数、通过数、通过率）
- 点击题目卡片进入题目详情页

### 2. 题目详情页（Problem）
- 左侧：题目内容（Markdown 格式）
- 右侧：代码编辑器
- 支持选择编程语言（Java、C++、Python）
- 代码提交和判题结果显示
- AI 诊断功能（当代码运行失败时）
- 创建协作房间功能

### 3. 协作房间（CollaborationRoom）
- 多人实时协作编辑代码
- 显示在线用户列表
- 代码变更实时同步
- 支持代码提交和判题

## 配置说明

### API 代理配置

在 `vite.config.ts` 中配置了 API 代理：

- `/api` → `http://localhost:8080`
- `/ws` → `ws://localhost:8080`

### Monaco Editor 配置

编辑器已配置为：
- 禁用代码补全（`quickSuggestions: false`）
- 禁用自动格式化
- 保留语法高亮
- 深色主题（`vs-dark`）

## 开发注意事项

1. **后端服务**：需要后端服务运行在 `http://localhost:8080`
2. **WebSocket 服务**：需要 WebSocket 服务支持实时协作功能
3. **API 接口**：根据实际后端接口调整 `src/utils/api.ts` 中的接口定义

## 后续开发计划

- [ ] 实现代码版本回放功能
- [ ] 添加代码冲突处理（OT 算法）
- [ ] 实现光标位置实时显示
- [ ] 添加代码批注功能
- [ ] 优化 AI 诊断的流式输出
- [ ] 添加用户认证功能
- [ ] 实现教师端监控面板

## 许可证

MIT

