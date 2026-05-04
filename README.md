# AIMerge - 多模型 AI 工作台

一个基于 Electron + Vue 3 的 Windows 桌面应用，支持在一个窗口中同时访问多个在线 AI 模型。

## ✨ 功能特性

- **多模型并行**：同时打开 DeepSeek、Kimi、豆包、Qwen、ChatGPT、Claude 等 AI 模型
- **灵活分屏**：支持左右、上下、单窗、四格四种布局模式
- **可调节面板**：拖拽分隔条自由调整各面板大小
- **会话持久化**：每个模型独立 session，登录状态自动保存
- **自定义模型**：支持添加任意 Web 端 AI 模型
- **暗色主题**：精心设计的深色界面，适合长时间使用

## 🚀 快速开始

### 安装依赖

```bash
npm install
```

### 开发模式

```bash
npm run dev
```

### 构建打包

```bash
npm run dist
```

## 🏗️ 技术栈

| 技术 | 用途 |
|------|------|
| Electron | 桌面应用框架 |
| Vue 3 | 前端 UI 框架 |
| TypeScript | 类型安全 |
| Tailwind CSS | 样式系统 |
| Pinia | 状态管理 |
| Vite | 构建工具 |

## 📂 项目结构

```
src/
├── main/                 # Electron 主进程
│   ├── index.ts          # 窗口创建、安全策略、session 管理
│   └── preload.ts        # 预加载脚本
├── renderer/             # Vue 渲染进程
│   ├── App.vue           # 根组件
│   ├── components/
│   │   ├── TopBar.vue    # 顶部导航栏（分屏切换、窗口控制）
│   │   ├── SplitLayout.vue # 分屏布局管理器
│   │   ├── ModelPanel.vue  # 模型面板（webview 容器）
│   │   └── ModelBar.vue    # 底部模型选择栏
│   ├── stores/
│   │   ├── layout.ts     # 布局状态管理
│   │   └── models.ts     # 模型列表管理
│   └── types/
│       └── index.ts      # 类型定义
```

## 🎯 预置模型

| 模型 | 网址 |
|------|------|
| DeepSeek | chat.deepseek.com |
| Kimi | kimi.moonshot.cn |
| 豆包 | www.doubao.com |
| Qwen | tongyi.aliyun.com |
| ChatGPT | chat.openai.com |
| Claude | claude.ai |

## 📝 注意事项

- 首次使用需要在各模型的 webview 中登录
- 登录状态会自动持久化，下次启动无需重新登录
- 四格模式下内存占用较高，建议 8GB+ 内存
- 部分模型可能需要科学上网才能访问
