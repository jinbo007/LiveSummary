# LiveSummary 技术架构设计文档

## 文档信息
- **版本**: 1.0.0
- **创建日期**: 2026-03-01
- **架构类型**: Chrome扩展 + 后端服务

---

## 1. 系统架构概览

### 1.1 整体架构图

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              LiveSummary 系统架构                             │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                             │
│  ┌──────────────────────────────────────────────────────────────────────┐  │
│  │                        Chrome Extension                               │  │
│  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐ │  │
│  │  │   Popup     │  │  Content    │  │ Background  │  │  Options    │ │  │
│  │  │     UI      │  │   Script    │  │   Service   │  │    Page     │ │  │
│  │  └──────┬──────┘  └──────┬──────┘  └──────┬──────┘  └─────────────┘ │  │
│  │         │                │                │                          │  │
│  │         └────────────────┼────────────────┘                          │  │
│  │                          │                                           │  │
│  │  ┌───────────────────────▼───────────────────────────────────────┐  │  │
│  │  │                    Core Modules                                │  │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐           │  │  │
│  │  │  │   Audio     │  │    STT      │  │  Summary    │           │  │  │
│  │  │  │   Capture   │  │   Engine    │  │   Engine    │           │  │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘           │  │  │
│  │  │  ┌─────────────┐  ┌─────────────┐  ┌─────────────┐           │  │  │
│  │  │  │   Storage   │  │   Export    │  │    Search   │           │  │  │
│  │  │  │   Manager   │  │   Service   │  │   Engine    │           │  │  │
│  │  │  └─────────────┘  └─────────────┘  └─────────────┘           │  │  │
│  │  └───────────────────────────────────────────────────────────────┘  │  │
│  └──────────────────────────────────────────────────────────────────────┘  │
│                                    │                                        │
│                          ┌─────────▼─────────┐                             │
│                          │   External APIs   │                             │
│                          │  ┌─────────────┐  │                             │
│                          │  │ Web Speech  │  │                             │
│                          │  │     API     │  │                             │
│                          │  └─────────────┘  │                             │
│                          │  ┌─────────────┐  │                             │
│                          │  │  OpenAI API │  │                             │
│                          │  │   (GPT-4)   │  │                             │
│                          │  └─────────────┘  │                             │
│                          │  ┌─────────────┐  │                             │
│                          │  │ Chrome APIs │  │                             │
│                          │  └─────────────┘  │                             │
│                          └───────────────────┘                             │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## 2. Chrome扩展架构

### 2.1 Manifest V3 配置

```json
{
  "manifest_version": 3,
  "name": "LiveSummary",
  "version": "1.0.0",
  "permissions": [
    "activeTab",
    "tabCapture",
    "storage",
    "downloads",
    "notifications"
  ],
  "background": {
    "service_worker": "background.js"
  }
}
```

### 2.2 组件设计

#### 2.2.1 Popup UI
```
┌─────────────────────────────────┐
│        LiveSummary              │
├─────────────────────────────────┤
│  ┌───────────────────────────┐  │
│  │    Audio Source Select    │  │
│  │    [Tab Dropdown]         │  │
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │    Language Settings      │  │
│  │    ○ Chinese  ○ English   │  │
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │  [▶ Start]  [⏸ Pause]    │  │
│  │         [⏹ Stop]          │  │
│  └───────────────────────────┘  │
│                                 │
│  ┌───────────────────────────┐  │
│  │    Status: ● Recording    │  │
│  │    Duration: 00:15:32     │  │
│  └───────────────────────────┘  │
│                                 │
│  [📄 View Transcript]           │
│  [📝 Generate Summary]          │
│  [⚙ Settings]                   │
└─────────────────────────────────┘
```

#### 2.2.2 Content Script (Side Panel)
```
┌─────────────────────────────────────────────────┐
│  LiveSummary - Meeting Notes        [─] [□] [×] │
├─────────────────────────────────────────────────┤
│  📌 Meeting: Product Review Meeting             │
│  📅 Date: 2026-03-01 14:30                      │
│  ⏱ Duration: 45:23                              │
├─────────────────────────────────────────────────┤
│  ┌─────────────────────────────────────────┐    │
│  │ 📝 SUMMARY                               │    │
│  │                                          │    │
│  │ This meeting covered the Q1 product      │    │
│  │ roadmap review, including feature        │    │
│  │ prioritization and timeline updates...   │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  ┌─────────────────────────────────────────┐    │
│  │ 🔑 KEY POINTS                            │    │
│  │                                          │    │
│  │ • Feature A delayed to Q2                │    │
│  │ • New integration with Service B         │    │
│  │ • Budget approved for team expansion     │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  ┌─────────────────────────────────────────┐    │
│  │ 📜 TRANSCRIPT                            │    │
│  │                                          │    │
│  │ [00:00:05] Speaker 1: Good afternoon...  │    │
│  │ [00:00:12] Speaker 2: Thanks for...      │    │
│  │ [00:00:45] Speaker 1: Let's start...     │    │
│  └─────────────────────────────────────────┘    │
│                                                 │
│  [📤 Export PDF] [📤 Export Word] [📋 Copy]    │
└─────────────────────────────────────────────────┘
```

---

## 3. 核心模块设计

### 3.1 音频捕获模块 (AudioCapture)

```typescript
interface AudioCaptureConfig {
  sampleRate: number;
  channels: number;
  mimeType: string;
}

class AudioCapture {
  private mediaRecorder: MediaRecorder | null = null;
  private audioContext: AudioContext | null = null;
  private audioChunks: Blob[] = [];

  async startCapture(tabId: number): Promise<void>;
  pauseCapture(): void;
  resumeCapture(): void;
  stopCapture(): Promise<Blob>;
  getAudioStream(): MediaStream;
}
```

### 3.2 语音识别引擎 (STTEngine)

```typescript
interface STTConfig {
  language: 'zh-CN' | 'en-US' | 'ja-JP' | 'ko-KR';
  continuous: boolean;
  interimResults: boolean;
}

interface TranscriptionResult {
  text: string;
  confidence: number;
  timestamp: number;
  speaker?: string;
  isFinal: boolean;
}

class STTEngine {
  private recognition: SpeechRecognition | null = null;
  private onResult: (result: TranscriptionResult) => void;

  initialize(config: STTConfig): void;
  start(stream: MediaStream): void;
  stop(): void;
  setLanguage(lang: string): void;
}
```

### 3.3 摘要生成引擎 (SummaryEngine)

```typescript
interface SummaryConfig {
  maxLength: number;
  style: 'concise' | 'detailed' | 'bullet-points';
  includeKeywords: boolean;
  includeTimestamps: boolean;
}

interface MeetingSummary {
  title: string;
  summary: string;
  keyPoints: string[];
  keywords: string[];
  actionItems: string[];
  participants: string[];
  duration: number;
  timestamp: number;
}

class SummaryEngine {
  private apiKey: string;
  private model: string;

  async generateSummary(transcript: string, config: SummaryConfig): Promise<MeetingSummary>;
  async extractKeywords(text: string): Promise<string[]>;
  async identifySpeakers(segments: TranscriptSegment[]): Promise<SpeakerInfo[]>;
  async generateActionItems(text: string): Promise<string[]>;
}
```

### 3.4 存储管理器 (StorageManager)

```typescript
interface MeetingRecord {
  id: string;
  title: string;
  date: number;
  duration: number;
  transcript: TranscriptSegment[];
  summary: MeetingSummary;
  tags: string[];
  audioBlob?: Blob;
}

class StorageManager {
  private dbName: string = 'livesummary_db';
  private db: IDBDatabase | null = null;

  async initialize(): Promise<void>;
  async saveMeeting(record: MeetingRecord): Promise<string>;
  async getMeeting(id: string): Promise<MeetingRecord | null>;
  async getAllMeetings(): Promise<MeetingRecord[]>;
  async deleteMeeting(id: string): Promise<void>;
  async searchMeetings(query: string): Promise<MeetingRecord[]>;
  async getMeetingsByTag(tag: string): Promise<MeetingRecord[]>;
}
```

### 3.5 导出服务 (ExportService)

```typescript
interface ExportOptions {
  format: 'pdf' | 'docx' | 'md' | 'txt';
  includeTranscript: boolean;
  includeSummary: boolean;
  includeTimestamps: boolean;
  includeAudio: boolean;
}

class ExportService {
  async exportToPDF(record: MeetingRecord, options: ExportOptions): Promise<Blob>;
  async exportToWord(record: MeetingRecord, options: ExportOptions): Promise<Blob>;
  async exportToMarkdown(record: MeetingRecord, options: ExportOptions): Promise<string>;
  async exportToText(record: MeetingRecord, options: ExportOptions): Promise<string>;
  download(blob: Blob, filename: string): void;
}
```

---

## 4. 数据流设计

### 4.1 实时转写数据流

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   Browser    │    │   Audio      │    │    STT       │
│     Tab      │───▶│   Capture    │───▶│   Engine     │
│  (Audio)     │    │  (MediaStream)│    │ (Web Speech) │
└──────────────┘    └──────────────┘    └──────┬───────┘
                                               │
                                               ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│    Popup     │    │   Storage    │    │  Transcript  │
│     UI       │◀───│   Manager    │◀───│   Result     │
│  (Display)   │    │  (IndexedDB) │    │   (Text)     │
└──────────────┘    └──────────────┘    └──────────────┘
```

### 4.2 摘要生成数据流

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│  Transcript  │    │   Summary    │    │   OpenAI     │
│    Data      │───▶│   Engine     │───▶│    API       │
│  (IndexedDB) │    │              │    │   (GPT-4)    │
└──────────────┘    └──────────────┘    └──────┬───────┘
                                               │
                                               ▼
┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│    Side      │    │   Storage    │    │   Summary    │
│   Panel UI   │◀───│   Manager    │◀───│   Result     │
│  (Display)   │    │  (IndexedDB) │    │   (JSON)     │
└──────────────┘    └──────────────┘    └──────────────┘
```

---

## 5. API设计

### 5.1 OpenAI API 集成

```typescript
interface OpenAIRequest {
  model: 'gpt-4' | 'gpt-3.5-turbo';
  messages: Array<{
    role: 'system' | 'user' | 'assistant';
    content: string;
  }>;
  temperature: number;
  max_tokens: number;
}

const SYSTEM_PROMPT = `You are an expert meeting summarizer. 
Given a meeting transcript, generate:
1. A concise summary (2-3 sentences)
2. Key points (3-5 bullet points)
3. Action items (if any)
4. Keywords/tags

Format the response as JSON.`;
```

### 5.2 Chrome APIs 使用

```typescript
// Tab Capture
chrome.tabCapture.capture({
  audio: true,
  video: false
}, (stream) => {
  // Process audio stream
});

// Storage
chrome.storage.local.set({ key: value });
chrome.storage.local.get(['key'], (result) => {});

// Notifications
chrome.notifications.create({
  type: 'basic',
  title: 'Meeting Recorded',
  message: 'Your meeting transcript is ready.'
});
```

---

## 6. 安全设计

### 6.1 API密钥存储
- 使用chrome.storage.local加密存储
- 不在代码中硬编码
- 支持用户自定义API端点

### 6.2 数据安全
- 所有数据本地存储
- 可选端到端加密
- 不发送数据到第三方服务器(除AI API外)

### 6.3 权限最小化
- 仅请求必要权限
- 使用activeTab而非永久标签页权限
- 用户明确授权后才开始捕获

---

## 7. 性能优化

### 7.1 音频处理优化
- Web Audio API进行音频预处理
- 降噪和增益控制
- 音频分块处理

### 7.2 存储优化
- IndexedDB批量操作
- 音频文件压缩存储
- 增量更新机制

### 7.3 UI响应优化
- 虚拟滚动处理长文本
- Web Worker处理重型任务
- 防抖和节流处理频繁更新

---

## 8. 错误处理

### 8.1 错误类型
```typescript
enum ErrorType {
  AUDIO_CAPTURE_FAILED = 'AUDIO_CAPTURE_FAILED',
  STT_NOT_SUPPORTED = 'STT_NOT_SUPPORTED',
  API_ERROR = 'API_ERROR',
  STORAGE_ERROR = 'STORAGE_ERROR',
  EXPORT_ERROR = 'EXPORT_ERROR'
}

class LiveSummaryError extends Error {
  type: ErrorType;
  details?: any;
  recoverable: boolean;
}
```

### 8.2 恢复策略
- 自动重试机制
- 降级方案(Web Speech API不可用时提示用户)
- 数据自动备份
- 崩溃恢复

---

## 9. 扩展性设计

### 9.1 插件架构
- 可插拔的STT引擎
- 可配置的AI后端
- 自定义导出格式

### 9.2 未来扩展
- 团队协作功能
- 云端存储集成
- 多语言实时翻译
- 语音命令控制
