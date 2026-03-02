# LiveSummary - 直播会议摘要助手

<div align="center">

![LiveSummary Logo](chrome-extension/src/assets/icon48.png)

**Chrome浏览器扩展 - 自动捕获音频、实时转写、AI智能摘要**

[![Chrome Version](https://img.shields.io/badge/Chrome-88%2B-green)](https://www.google.com/chrome/)
[![License](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

</div>

---

## 功能特点

- 🎙️ **音频捕获** - 自动捕获浏览器标签页的音频输出
- 📝 **实时转写** - 使用Web Speech API实时将语音转为文字
- 🤖 **AI摘要** - 支持智谱AI、OpenAI等大模型生成会议摘要
- 💾 **本地存储** - 所有数据安全存储在本地，保护隐私
- 📤 **多格式导出** - 支持PDF、Word、Markdown、纯文本导出
- 🌐 **多语言支持** - 支持中文、英文等多种语言识别
- 🏷️ **智能标签** - 自动提取关键词，支持手动标签分类
- 🔍 **全文搜索** - 快速搜索历史会议记录

---

## 安装指南

### 方式一：开发者模式加载（推荐）

1. **下载源码**
   ```bash
   git clone https://github.com/your-repo/LiveSummary.git
   # 或直接下载ZIP并解压
   ```

2. **打开Chrome扩展管理页面**
   - 在Chrome地址栏输入：`chrome://extensions/`
   - 或通过菜单：更多工具 → 扩展程序

3. **启用开发者模式**
   - 在页面右上角打开"开发者模式"开关

4. **加载扩展**
   - 点击"加载已解压的扩展程序"
   - 选择 `chrome-extension` 文件夹
   - 点击"选择文件夹"

5. **安装完成**
   - 扩展图标将出现在Chrome工具栏中

### 方式二：打包安装

1. 在扩展管理页面点击"打包扩展程序"
2. 选择 `chrome-extension` 文件夹
3. 生成 `.crx` 文件后拖拽到扩展页面安装

---

## 使用说明

### 1. 配置API密钥

首次使用需要配置AI服务的API密钥：

1. 点击扩展图标，然后点击 ⚙️ 设置按钮
2. 选择AI服务商（智谱AI 或 OpenAI）
3. 输入API密钥
4. 点击"测试连接"验证配置
5. 点击"保存设置"

**获取智谱AI密钥**：
- 访问 [智谱AI开放平台](https://open.bigmodel.cn/)
- 注册/登录账号
- 在API密钥管理中创建新密钥

### 2. 开始录制

1. 打开包含音频的网页（如YouTube、在线会议等）
2. 点击扩展图标打开Popup
3. 在下拉列表中选择要录制的标签页
4. 选择识别语言（中文/英文）
5. 点击"开始录制"按钮

### 3. 查看转写

- 录制过程中，转写内容会实时显示在Popup中
- 可以随时查看转写字数和录制时长

### 4. 生成摘要

1. 点击"停止录制"按钮
2. 选择是否生成AI摘要
3. 等待AI处理完成
4. 自动保存到历史记录

### 5. 导出记录

1. 在历史记录页面点击会议条目
2. 在详情页面选择导出格式：
   - 📄 PDF文档
   - 📘 Word文档
   - 📝 Markdown
   - 📋 纯文本

---

## 项目结构

```
LiveSummary/
├── docs/                          # 项目文档
│   ├── PRD.md                     # 产品需求文档
│   ├── Architecture.md            # 技术架构文档
│   ├── spec.md                    # 规格说明文档
│   ├── tasks.md                   # 开发任务清单
│   └── checklist.md               # 质量检查清单
│
└── chrome-extension/              # Chrome扩展
    ├── manifest.json              # 扩展配置文件
    ├── package.json               # 依赖配置
    │
    └── src/
        ├── html/                  # HTML页面
        │   ├── popup.html         # 主界面
        │   ├── options.html       # 设置页面
        │   ├── history.html       # 历史记录
        │   ├── detail.html        # 会议详情
        │   └── offscreen.html     # 后台处理
        │
        ├── js/                    # JavaScript代码
        │   ├── background.js      # Service Worker
        │   ├── popup.js           # Popup逻辑
        │   ├── options.js         # 设置页面逻辑
        │   ├── history.js         # 历史记录逻辑
        │   ├── detail.js          # 详情页逻辑
        │   ├── export.js          # 导出功能
        │   ├── offscreen.js       # 音频处理
        │   └── utils/             # 工具函数
        │       ├── storage.js     # 存储工具
        │       ├── api.js         # API工具
        │       └── format.js      # 格式化工具
        │
        ├── css/                   # 样式文件
        │   ├── common.css         # 公共样式
        │   ├── popup.css          # Popup样式
        │   ├── options.css        # 设置页样式
        │   ├── history.css        # 历史记录样式
        │   └── detail.css         # 详情页样式
        │
        └── assets/                # 资源文件
            ├── icon16.png         # 16x16图标
            ├── icon48.png         # 48x48图标
            ├── icon128.png        # 128x128图标
            ├── icon16-recording.png
            └── icon48-recording.png
```

---

## 技术栈

| 类别 | 技术 |
|------|------|
| 前端框架 | 原生JavaScript (ES6+) |
| UI样式 | CSS3 (CSS Variables) |
| 扩展API | Chrome Extension Manifest V3 |
| 语音识别 | Web Speech API |
| AI摘要 | 智谱AI / OpenAI API |
| 文档导出 | jsPDF / docx.js |
| 数据存储 | chrome.storage.local |

---

## 权限说明

| 权限 | 用途 |
|------|------|
| `activeTab` | 获取当前标签页信息 |
| `tabCapture` | 捕获标签页音频 |
| `storage` | 存储设置和会议记录 |
| `downloads` | 导出文件下载 |
| `notifications` | 录制状态通知 |
| `offscreen` | 后台音频处理 |

---

## 常见问题

### Q: 为什么无法捕获音频？

**A:** 请确保：
1. 目标标签页正在播放音频
2. 标签页在"选择音频源"下拉列表中可见
3. 浏览器版本为Chrome 88或更高

### Q: 语音识别不准确怎么办？

**A:** 请尝试：
1. 确保选择了正确的识别语言
2. 检查网络连接（Web Speech API需要网络）
3. 提高音频播放质量

### Q: API调用失败怎么办？

**A:** 请检查：
1. API密钥是否正确配置
2. API端点是否正确（智谱AI/ OpenAI）
3. 账户余额是否充足

### Q: 支持哪些在线会议平台？

**A:** 理论上支持所有在浏览器中播放音频的平台，包括：
- YouTube
- 腾讯会议网页版
- Zoom网页版
- 钉钉网页版
- 飞书网页版
- Google Meet
- Microsoft Teams网页版

---

## 开发指南

### 本地开发

```bash
# 克隆项目
git clone https://github.com/your-repo/LiveSummary.git
cd LiveSummary

# 在Chrome中加载chrome-extension文件夹
# 修改代码后在扩展管理页面点击刷新即可
```

### 代码规范

- 使用ES6+语法
- 异步操作使用async/await
- 变量命名使用驼峰式
- 函数必须有注释说明

---

## 更新日志

### v1.0.0 (2026-03-01)
- 🎉 首次发布
- ✨ 音频捕获和实时转写功能
- ✨ AI摘要生成（支持智谱AI）
- ✨ 多格式导出（PDF/Word/MD/TXT）
- ✨ 历史记录管理
- ✨ 多语言支持

---

## 许可证

[MIT License](LICENSE)

---

## 贡献

欢迎提交Issue和Pull Request！

---

<div align="center">

**如果觉得有用，请给个 ⭐️ Star！**

</div>
