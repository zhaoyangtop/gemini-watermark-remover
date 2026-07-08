# Gemini Watermark Remover

> 自动移除 Gemini AI 生成图像中的水印 · Chrome 浏览器扩展

## 功能简介

这是一个 Chrome 浏览器扩展，安装后可以自动移除 **Gemini (gemini.google.com)** AI 生成图像中的水印。扩展会在 Gemini 页面加载时自动运行，当你在 Gemini 中生成图片后，水印会被自动移除，让你获得干净的原始图像。

## 技术原理

扩展通过以下方式实现水印移除：

1. **DOM 注入** — 扩展作为 content script 注入到 Gemini 页面中（`run_at: document_start`），直接运行在 `MAIN` 世界中，可以访问页面的原始 JavaScript 上下文
2. **图像检测** — 自动识别 Gemini 页面中的 AI 生成图像元素（通过 `generated-image` 容器和 `googleusercontent.com` 图片源 URL 特征）
3. **水印定位** — 利用多种检测策略定位水印区域，包括：
   - 标准空间匹配（Spatial Score + Gradient Score）
   - 自适应水印检测（Adaptive Detection）
   - 嵌入 Alpha 蒙版匹配（Embedded Alpha Maps）
4. **画布处理** — 使用 Canvas API 在像素级别移除水印，支持多种 slot（preview / full），保留高画质
5. **Blob 替换** — 将处理后的图像替换回页面，保持原始分辨率和格式

## 支持的操作

- ✅ 预览模式下的水印移除
- ✅ 全屏 / 展开模式下的水印移除
- ✅ 复制到剪贴板时自动去除水印
- ✅ 下载时自动去除水印
- ✅ 保持原始图像质量

## 安装方法

### 开发者模式安装

1. 下载本仓库代码到本地
2. 打开 Chrome 浏览器，进入 `chrome://extensions/`
3. 开启右上角的「开发者模式」
4. 点击「加载已解压的扩展程序」
5. 选择本仓库的根目录，完成安装
6. 打开 [gemini.google.com](https://gemini.google.com) 即可使用

### 打包安装

1. 在 `chrome://extensions/` 页面点击「打包扩展程序」
2. 选择本仓库根目录，生成 `.crx` 文件
3. 将 `.crx` 文件拖入 Chrome 浏览器即可安装

## 项目结构

```
├── manifest.json      # Chrome 扩展清单文件
├── content.js         # 核心脚本（注入到 Gemini 页面）
├── icon16.png         # 16x16 图标
├── icon48.png         # 48x48 图标
├── icon128.png        # 128x128 图标
└── README.md          # 本说明文件
```

## 技术细节

### 图像检测策略

| 策略 | 检测依据 | 触发条件 |
|------|---------|---------|
| 标准匹配 | Spatial Score ≥ 0.3, Gradient Score ≥ 0.12 | 默认策略 |
| 强梯度匹配 | Spatial Score ≥ 0.295, Gradient Score ≥ 0.45 | 高对比度水印 |
| 自适应匹配 | Confidence ≥ 0.5, Size 40-192px | 不确定区域 |
| 归因验证 | 多重验证 + 抑制增益 | 已有水印元数据 |

### 核心模块

- `canvasBlob` — Canvas 到 Blob 的转换工具
- `watermarkDecisionPolicy` — 水印检测决策策略
- `urlUtils` — Gemini 图片 URL 解析与分类
- `imageSessionStore` — 图片会话状态管理
- `domAdapter` — DOM 元素适配器
- `embeddedAlphaMaps` — 嵌入式 Alpha 蒙版数据
- `originalBlob` — 原始图像 Blob 获取策略

## 注意事项

- 本扩展仅适用于 **Gemini (gemini.google.com)** 页面
- 仅处理 Gemini AI 生成的图像（`googleusercontent.com` 来源）
- 不影响用户上传的图片或非 Gemini 生成的图像
- 如遇 Gemini 页面更新，扩展可能需要相应更新

## 许可证

仅供个人学习使用。

---

Made with ❤️