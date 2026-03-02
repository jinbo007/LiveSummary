import StorageUtil from './utils/storage.js';
import FormatUtil from './utils/format.js';
import ExportService from './export.js';

class DetailController {
  constructor() {
    this.meeting = null;
    this.meetingId = null;
    this.init();
  }

  async init() {
    this.meetingId = this.getMeetingIdFromUrl();
    
    if (!this.meetingId) {
      alert('未找到会议记录');
      this.goBack();
      return;
    }
    
    await this.loadMeeting();
    
    if (!this.meeting) {
      alert('会议记录不存在');
      this.goBack();
      return;
    }
    
    this.bindElements();
    this.bindEvents();
    this.renderMeeting();
  }

  getMeetingIdFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return params.get('id');
  }

  async loadMeeting() {
    const meetings = await StorageUtil.getMeetings();
    this.meeting = meetings.find(m => m.id === this.meetingId);
  }

  bindElements() {
    this.backBtn = document.getElementById('backBtn');
    this.meetingTitle = document.getElementById('meetingTitle');
    this.meetingDate = document.getElementById('meetingDate');
    this.meetingDuration = document.getElementById('meetingDuration');
    this.meetingUrl = document.getElementById('meetingUrl');
    this.tagsContainer = document.getElementById('tagsContainer');
    this.summaryContent = document.getElementById('summaryContent');
    this.keywordsContent = document.getElementById('keywordsContent');
    this.transcriptContent = document.getElementById('transcriptContent');
    this.exportBtn = document.getElementById('exportBtn');
    this.copyBtn = document.getElementById('copyBtn');
    
    this.tabBtns = document.querySelectorAll('.tab-btn');
    this.tabContents = document.querySelectorAll('.tab-content');
    this.exportItems = document.querySelectorAll('.dropdown-item[data-format]');
  }

  bindEvents() {
    this.backBtn.addEventListener('click', () => this.goBack());
    this.copyBtn.addEventListener('click', () => this.copyToClipboard());
    
    this.tabBtns.forEach(btn => {
      btn.addEventListener('click', () => this.switchTab(btn.dataset.tab));
    });
    
    this.exportItems.forEach(item => {
      item.addEventListener('click', () => this.exportTo(item.dataset.format));
    });
  }

  renderMeeting() {
    document.title = `${this.meeting.title || '会议详情'} - LiveSummary`;
    
    this.meetingTitle.textContent = this.meeting.title || '未命名会议';
    this.meetingDate.textContent = FormatUtil.formatDateTime(this.meeting.startTime);
    this.meetingDuration.textContent = FormatUtil.formatDuration(this.meeting.duration || 0);
    
    if (this.meeting.url) {
      this.meetingUrl.href = this.meeting.url;
      this.meetingUrl.textContent = FormatUtil.truncateText(this.meeting.url, 50);
    } else {
      this.meetingUrl.parentElement.style.display = 'none';
    }
    
    this.renderTags();
    this.renderStructuredSummary();
    this.renderTranscript();
  }

  renderTags() {
    const keywords = this.meeting.summary?.keywords || this.meeting.tags || [];
    
    if (keywords.length === 0) {
      this.tagsContainer.style.display = 'none';
      return;
    }
    
    this.tagsContainer.innerHTML = keywords.map(kw => 
      `<span class="tag">#${FormatUtil.escapeHtml(kw)}</span>`
    ).join('');
  }

  renderStructuredSummary() {
    const summary = this.meeting.summary;
    
    if (!summary) {
      this.summaryContent.innerHTML = '<div class="empty-state">暂无摘要，请先生成摘要</div>';
      this.keywordsContent.innerHTML = '';
      return;
    }

    let html = '';

    if (summary.metadata) {
      html += `
        <div class="summary-metadata">
          ${summary.metadata.topic ? `<span class="meta-item"><strong>主题:</strong> ${FormatUtil.escapeHtml(summary.metadata.topic)}</span>` : ''}
          ${summary.metadata.difficulty ? `<span class="meta-item"><strong>难度:</strong> ${FormatUtil.escapeHtml(summary.metadata.difficulty)}</span>` : ''}
        </div>
      `;
    }

    if (summary.abstract) {
      html += `
        <section class="summary-section">
          <h3>📋 摘要</h3>
          <div class="section-content abstract">${FormatUtil.escapeHtml(summary.abstract)}</div>
        </section>
      `;
    }

    if (summary.background) {
      html += `
        <section class="summary-section">
          <h3>📖 背景与上下文</h3>
          <div class="section-content">${FormatUtil.escapeHtml(summary.background)}</div>
        </section>
      `;
    }

    if (summary.sections && summary.sections.length > 0) {
      html += `
        <section class="summary-section">
          <h3>📚 内容章节</h3>
          <div class="sections-list">
      `;
      summary.sections.forEach((section, idx) => {
        html += `
          <div class="content-section">
            <h4>${idx + 1}. ${FormatUtil.escapeHtml(section.title)}</h4>
            <div class="section-content">${FormatUtil.escapeHtml(section.content)}</div>
            ${section.keyTakeaways && section.keyTakeaways.length > 0 ? `
              <div class="key-takeaways">
                <strong>要点:</strong>
                <ul>
                  ${section.keyTakeaways.map(t => `<li>${FormatUtil.escapeHtml(t)}</li>`).join('')}
                </ul>
              </div>
            ` : ''}
          </div>
        `;
      });
      html += `</div></section>`;
    }

    if (summary.keyPoints && summary.keyPoints.length > 0) {
      html += `
        <section class="summary-section">
          <h3>💡 核心观点</h3>
          <div class="keypoints-list">
      `;
      summary.keyPoints.forEach(kp => {
        html += `
          <div class="keypoint-card">
            <div class="keypoint-title">${FormatUtil.escapeHtml(kp.point)}</div>
            ${kp.explanation ? `<div class="keypoint-explanation">${FormatUtil.escapeHtml(kp.explanation)}</div>` : ''}
            ${kp.evidence ? `<div class="keypoint-evidence"><strong>论据:</strong> ${FormatUtil.escapeHtml(kp.evidence)}</div>` : ''}
          </div>
        `;
      });
      html += `</div></section>`;
    }

    if (summary.conclusions && summary.conclusions.length > 0) {
      html += `
        <section class="summary-section">
          <h3>🎯 结论</h3>
          <ul class="conclusions-list">
            ${summary.conclusions.map(c => `<li>${FormatUtil.escapeHtml(c)}</li>`).join('')}
          </ul>
        </section>
      `;
    }

    if (summary.actionItems && summary.actionItems.length > 0) {
      html += `
        <section class="summary-section">
          <h3>✅ 后续行动</h3>
          <div class="action-items">
      `;
      summary.actionItems.forEach(action => {
        html += `
          <div class="action-item">
            <span class="action-checkbox">☐</span>
            <div class="action-content">
              <strong>${FormatUtil.escapeHtml(action.action)}</strong>
              ${action.details ? `<p>${FormatUtil.escapeHtml(action.details)}</p>` : ''}
            </div>
          </div>
        `;
      });
      html += `</div></section>`;
    }

    if (summary.glossary && summary.glossary.length > 0) {
      html += `
        <section class="summary-section">
          <h3>📖 术语表</h3>
          <div class="glossary-list">
      `;
      summary.glossary.forEach(item => {
        html += `
          <div class="glossary-item">
            <dt>${FormatUtil.escapeHtml(item.term)}</dt>
            <dd>${FormatUtil.escapeHtml(item.definition)}</dd>
          </div>
        `;
      });
      html += `</div></section>`;
    }

    if (summary.furtherReading && summary.furtherReading.length > 0) {
      html += `
        <section class="summary-section">
          <h3>🔗 延伸学习</h3>
          <ul class="further-reading">
            ${summary.furtherReading.map(r => `<li>${FormatUtil.escapeHtml(r)}</li>`).join('')}
          </ul>
        </section>
      `;
    }

    if (!html) {
      html = `<div class="simple-summary">${FormatUtil.escapeHtml(summary.summary || summary.abstract || '暂无摘要内容')}</div>`;
    }

    this.summaryContent.innerHTML = html;

    if (summary.keywords && summary.keywords.length > 0) {
      this.keywordsContent.innerHTML = `
        <div class="keywords-section">
          <h3>🏷️ 关键词</h3>
          <div class="keywords-list">
            ${summary.keywords.map(kw => `<span class="keyword-tag">${FormatUtil.escapeHtml(kw)}</span>`).join('')}
          </div>
        </div>
      `;
    } else {
      this.keywordsContent.innerHTML = '';
    }
  }

  renderTranscript() {
    const transcript = this.meeting.transcript || [];
    
    if (transcript.length === 0) {
      this.transcriptContent.innerHTML = '<p class="empty-state">暂无转写内容</p>';
      return;
    }
    
    const startTime = this.meeting.startTime;
    
    this.transcriptContent.innerHTML = transcript.map((segment, index) => {
      const timestamp = FormatUtil.formatTimestamp(segment.timestamp, startTime);
      return `
        <div class="transcript-segment" data-index="${index}">
          <span class="transcript-timestamp">${timestamp}</span>
          <span class="transcript-text">${FormatUtil.escapeHtml(segment.text)}</span>
        </div>
      `;
    }).join('');
  }

  switchTab(tabName) {
    this.tabBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });
    
    this.tabContents.forEach(content => {
      content.classList.toggle('active', content.id === `${tabName}Tab`);
    });
  }

  async copyToClipboard() {
    const summary = this.meeting.summary || {};
    let text = `# ${this.meeting.title || '会议纪要'}\n\n`;
    text += `**日期:** ${FormatUtil.formatDateTime(this.meeting.startTime)}\n`;
    text += `**时长:** ${FormatUtil.formatDuration(this.meeting.duration || 0)}\n\n`;
    
    if (summary.abstract) {
      text += `## 摘要\n\n${summary.abstract}\n\n`;
    }
    
    if (summary.background) {
      text += `## 背景与上下文\n\n${summary.background}\n\n`;
    }
    
    if (summary.sections && summary.sections.length > 0) {
      text += `## 内容章节\n\n`;
      summary.sections.forEach((section, idx) => {
        text += `### ${idx + 1}. ${section.title}\n\n${section.content}\n\n`;
        if (section.keyTakeaways && section.keyTakeaways.length > 0) {
          text += `**要点:**\n`;
          section.keyTakeaways.forEach(t => {
            text += `- ${t}\n`;
          });
          text += '\n';
        }
      });
    }
    
    if (summary.keyPoints && summary.keyPoints.length > 0) {
      text += `## 核心观点\n\n`;
      summary.keyPoints.forEach(kp => {
        text += `### ${kp.point}\n`;
        if (kp.explanation) text += `${kp.explanation}\n`;
        if (kp.evidence) text += `**论据:** ${kp.evidence}\n`;
        text += '\n';
      });
    }
    
    if (summary.conclusions && summary.conclusions.length > 0) {
      text += `## 结论\n\n`;
      summary.conclusions.forEach(c => {
        text += `- ${c}\n`;
      });
      text += '\n';
    }
    
    if (summary.actionItems && summary.actionItems.length > 0) {
      text += `## 后续行动\n\n`;
      summary.actionItems.forEach(action => {
        text += `- [ ] ${action.action}`;
        if (action.details) text += ` - ${action.details}`;
        text += '\n';
      });
      text += '\n';
    }
    
    if (summary.glossary && summary.glossary.length > 0) {
      text += `## 术语表\n\n`;
      summary.glossary.forEach(item => {
        text += `- **${item.term}**: ${item.definition}\n`;
      });
      text += '\n';
    }
    
    if (summary.keywords && summary.keywords.length > 0) {
      text += `## 关键词\n\n${summary.keywords.join(', ')}\n`;
    }
    
    try {
      await navigator.clipboard.writeText(text);
      this.copyBtn.textContent = '✓ 已复制';
      setTimeout(() => {
        this.copyBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
            <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
          </svg>
          复制
        `;
      }, 2000);
    } catch (error) {
      alert('复制失败: ' + error.message);
    }
  }

  async exportTo(format) {
    try {
      this.exportBtn.disabled = true;
      this.exportBtn.innerHTML = '导出中...';
      
      await ExportService.export(this.meeting, format);
      
      this.exportBtn.innerHTML = '✓ 导出成功';
      setTimeout(() => {
        this.exportBtn.innerHTML = `
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
            <polyline points="7 10 12 15 17 10"></polyline>
            <line x1="12" y1="15" x2="12" y2="3"></line>
          </svg>
          导出
        `;
        this.exportBtn.disabled = false;
      }, 2000);
    } catch (error) {
      alert('导出失败: ' + error.message);
      this.exportBtn.innerHTML = `
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="7 10 12 15 17 10"></polyline>
          <line x1="12" y1="15" x2="12" y2="3"></line>
        </svg>
        导出
      `;
      this.exportBtn.disabled = false;
    }
  }

  goBack() {
    window.location.href = chrome.runtime.getURL('src/html/history.html');
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new DetailController();
});
