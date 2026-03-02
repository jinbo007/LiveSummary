import FormatUtil from './utils/format.js';

class PopupController {
  constructor() {
    this.isRecording = false;
    this.currentTabId = null;
    this.startTime = null;
    this.transcripts = [];
    this.durationInterval = null;
    this.settings = null;
    
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.bindElements();
    this.bindEvents();
    await this.loadTabs();
    await this.checkRecordingState();
  }

  async loadSettings() {
    const result = await chrome.storage.local.get(['settings']);
    this.settings = result.settings || {
      language: 'zh-CN',
      summaryStyle: 'concise'
    };
    
    const langRadio = document.querySelector(`input[name="language"][value="${this.settings.language}"]`);
    if (langRadio) {
      langRadio.checked = true;
    }
  }

  bindElements() {
    this.tabSelect = document.getElementById('tabSelect');
    this.recordBtn = document.getElementById('recordBtn');
    this.statusText = document.getElementById('statusText');
    this.durationText = document.getElementById('durationText');
    this.transcriptCount = document.getElementById('transcriptCount');
    this.transcriptPreview = document.getElementById('transcriptPreview');
    this.settingsBtn = document.getElementById('settingsBtn');
    this.historyBtn = document.getElementById('historyBtn');
    this.clearPreviewBtn = document.getElementById('clearPreviewBtn');
  }

  bindEvents() {
    this.recordBtn.addEventListener('click', () => this.toggleRecording());
    this.settingsBtn.addEventListener('click', () => this.openSettings());
    this.historyBtn.addEventListener('click', () => this.openHistory());
    this.clearPreviewBtn.addEventListener('click', () => this.clearPreview());
    
    document.querySelectorAll('input[name="language"]').forEach(radio => {
      radio.addEventListener('change', (e) => this.updateLanguage(e.target.value));
    });

    this.tabSelect.addEventListener('change', (e) => {
      this.currentTabId = parseInt(e.target.value);
    });

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.type === 'STATE_UPDATE') {
        this.handleStateUpdate(message.state);
      } else if (message.type === 'TRANSCRIPT_UPDATE') {
        this.addTranscript(message);
      }
      sendResponse({ success: true });
      return true;
    });
  }

  async loadTabs() {
    const tabs = await chrome.tabs.query({ 
      windowType: 'normal',
      currentWindow: true
    });
    
    this.tabSelect.innerHTML = '';
    
    const eligibleTabs = tabs.filter(tab => 
      tab.url && 
      !tab.url.startsWith('chrome://') && 
      !tab.url.startsWith('chrome-extension://')
    );
    
    if (eligibleTabs.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = '没有可录制的标签页';
      option.disabled = true;
      option.selected = true;
      this.tabSelect.appendChild(option);
      this.recordBtn.disabled = true;
      return;
    }
    
    eligibleTabs.forEach(tab => {
      const option = document.createElement('option');
      option.value = tab.id;
      option.textContent = this.getTabDisplayName(tab);
      if (tab.audible) {
        option.textContent += ' 🔊';
      }
      this.tabSelect.appendChild(option);
    });
    
    this.currentTabId = eligibleTabs[0].id;
    this.recordBtn.disabled = false;
  }

  getTabDisplayName(tab) {
    let name = tab.title || tab.url || '未知页面';
    if (name.length > 40) {
      name = name.substring(0, 40) + '...';
    }
    return name;
  }

  async checkRecordingState() {
    try {
      const response = await chrome.runtime.sendMessage({ type: 'GET_STATE' });
      if (response.success && response.data) {
        this.handleStateUpdate(response.data);
      }
    } catch (error) {
      console.error('Failed to get state:', error);
    }
  }

  handleStateUpdate(state) {
    this.isRecording = state.isRecording;
    this.startTime = state.startTime;
    this.transcripts = state.transcripts || [];
    
    this.updateUI();
    
    if (this.isRecording && this.startTime) {
      this.startDurationTimer();
    } else {
      this.stopDurationTimer();
    }
    
    this.renderTranscripts();
  }

  async toggleRecording() {
    if (this.isRecording) {
      await this.stopRecording();
    } else {
      await this.startRecording();
    }
  }

  async startRecording() {
    if (!this.currentTabId) {
      alert('请先选择一个标签页');
      return;
    }

    const selectedLang = document.querySelector('input[name="language"]:checked')?.value || 'zh-CN';
    await chrome.storage.local.set({ 
      settings: { ...this.settings, language: selectedLang }
    });

    try {
      this.recordBtn.disabled = true;
      this.recordBtn.innerHTML = '<span class="btn-icon loading">⏳</span><span class="btn-text">启动中...</span>';
      
      const response = await chrome.runtime.sendMessage({
        type: 'START_RECORDING',
        tabId: this.currentTabId
      });
      
      if (response.success) {
        this.isRecording = true;
        this.startTime = Date.now();
        this.transcripts = [];
        this.updateUI();
        this.startDurationTimer();
        this.clearPreview();
      } else {
        throw new Error(response.error || '启动录制失败');
      }
    } catch (error) {
      console.error('Start recording error:', error);
      alert('启动录制失败: ' + error.message);
      this.resetRecordButton();
    }
  }

  async stopRecording() {
    try {
      this.recordBtn.disabled = true;
      this.recordBtn.innerHTML = '<span class="btn-icon loading">⏳</span><span class="btn-text">停止中...</span>';
      
      const response = await chrome.runtime.sendMessage({ type: 'STOP_RECORDING' });
      
      if (response.success) {
        this.isRecording = false;
        this.stopDurationTimer();
        
        const result = response.data;
        if (result && result.transcripts && result.transcripts.length > 0) {
          await this.showSummaryDialog(result);
        }
        
        this.updateUI();
        await this.loadTabs();
      } else {
        throw new Error(response.error || '停止录制失败');
      }
    } catch (error) {
      console.error('Stop recording error:', error);
      alert('停止录制失败: ' + error.message);
    }
  }

  async showSummaryDialog(recordingResult) {
    const shouldGenerate = confirm(`录制完成！共 ${recordingResult.transcripts.length} 条转写记录。\n\n是否生成AI摘要？`);
    
    if (shouldGenerate) {
      try {
        this.recordBtn.innerHTML = '<span class="btn-icon loading">⏳</span><span class="btn-text">生成摘要中...</span>';
        
        const response = await chrome.runtime.sendMessage({
          type: 'GENERATE_SUMMARY',
          transcript: recordingResult.transcripts
        });
        
        if (response.success) {
          const meeting = {
            title: response.data.title || FormatUtil.generateTitle(recordingResult.tabUrl, recordingResult.transcripts),
            url: recordingResult.tabUrl || '',
            startTime: recordingResult.startTime,
            endTime: recordingResult.endTime,
            duration: recordingResult.duration,
            transcript: recordingResult.transcripts,
            summary: response.data,
            tags: response.data.keywords || []
          };
          
          await chrome.runtime.sendMessage({
            type: 'SAVE_MEETING',
            meeting: meeting
          });
          
          alert('摘要生成成功！');
          this.openHistory();
        } else {
          throw new Error(response.error || '生成摘要失败');
        }
      } catch (error) {
        console.error('Generate summary error:', error);
        alert('生成摘要失败: ' + error.message);
        
        const meeting = {
          title: FormatUtil.generateTitle(recordingResult.tabUrl, recordingResult.transcripts),
          url: recordingResult.tabUrl || '',
          startTime: recordingResult.startTime,
          endTime: recordingResult.endTime,
          duration: recordingResult.duration,
          transcript: recordingResult.transcripts,
          summary: null,
          tags: []
        };
        
        await chrome.runtime.sendMessage({
          type: 'SAVE_MEETING',
          meeting: meeting
        });
      }
    } else {
      const meeting = {
        title: FormatUtil.generateTitle(recordingResult.tabUrl, recordingResult.transcripts),
        url: recordingResult.tabUrl || '',
        startTime: recordingResult.startTime,
        endTime: recordingResult.endTime,
        duration: recordingResult.duration,
        transcript: recordingResult.transcripts,
        summary: null,
        tags: []
      };
      
      await chrome.runtime.sendMessage({
        type: 'SAVE_MEETING',
        meeting: meeting
      });
    }
    
    this.resetRecordButton();
  }

  updateUI() {
    if (this.isRecording) {
      this.recordBtn.className = 'btn btn-primary btn-lg recording';
      this.recordBtn.innerHTML = '<span class="btn-icon">⏹</span><span class="btn-text">停止录制</span>';
      this.recordBtn.disabled = false;
      this.tabSelect.disabled = true;
      this.statusText.innerHTML = '<span class="status-dot status-dot-recording"></span>录制中';
    } else {
      this.resetRecordButton();
      this.tabSelect.disabled = false;
      this.statusText.innerHTML = '<span class="status-dot status-dot-idle"></span>就绪';
      this.durationText.textContent = '00:00:00';
    }
  }

  resetRecordButton() {
    this.recordBtn.className = 'btn btn-primary btn-lg';
    this.recordBtn.innerHTML = '<span class="btn-icon">▶</span><span class="btn-text">开始录制</span>';
    this.recordBtn.disabled = false;
  }

  startDurationTimer() {
    this.stopDurationTimer();
    this.durationInterval = setInterval(() => {
      if (this.startTime) {
        const duration = Date.now() - this.startTime;
        this.durationText.textContent = FormatUtil.formatDuration(duration);
      }
    }, 1000);
  }

  stopDurationTimer() {
    if (this.durationInterval) {
      clearInterval(this.durationInterval);
      this.durationInterval = null;
    }
  }

  addTranscript(data) {
    if (!this.isRecording) return;
    
    this.transcripts.push(data);
    this.renderTranscripts();
  }

  renderTranscripts() {
    const count = this.transcripts.reduce((sum, t) => sum + FormatUtil.getWordCount(t.text), 0);
    this.transcriptCount.textContent = `${count} 字`;
    
    const placeholder = this.transcriptPreview.querySelector('.placeholder-text');
    if (placeholder) {
      placeholder.remove();
    }
    
    this.transcriptPreview.innerHTML = '';
    
    const recentTranscripts = this.transcripts.slice(-20);
    
    recentTranscripts.forEach(t => {
      const div = document.createElement('div');
      div.className = `transcript-item ${t.isFinal ? '' : 'interim'}`;
      
      const time = document.createElement('span');
      time.className = 'transcript-time';
      time.textContent = FormatUtil.formatTime(t.timestamp);
      
      const text = document.createElement('span');
      text.className = 'transcript-text';
      text.textContent = t.text;
      
      div.appendChild(time);
      div.appendChild(text);
      this.transcriptPreview.appendChild(div);
    });
    
    this.transcriptPreview.scrollTop = this.transcriptPreview.scrollHeight;
  }

  clearPreview() {
    this.transcriptPreview.innerHTML = '<p class="placeholder-text">转写内容将在这里显示...</p>';
    this.transcriptCount.textContent = '0 字';
  }

  async updateLanguage(lang) {
    this.settings = { ...this.settings, language: lang };
    await chrome.storage.local.set({ settings: this.settings });
    
    if (this.isRecording) {
      await chrome.runtime.sendMessage({
        type: 'UPDATE_LANGUAGE',
        language: lang
      });
    }
  }

  openSettings() {
    chrome.runtime.openOptionsPage();
  }

  openHistory() {
    chrome.tabs.create({ url: chrome.runtime.getURL('src/html/history.html') });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
