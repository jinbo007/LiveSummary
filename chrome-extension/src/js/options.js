import StorageUtil from './utils/storage.js';
import APIUtil from './utils/api.js';

class OptionsController {
  constructor() {
    this.settings = null;
    this.init();
  }

  async init() {
    await this.loadSettings();
    this.bindElements();
    this.bindEvents();
    this.populateForm();
  }

  async loadSettings() {
    this.settings = await StorageUtil.getSettings();
  }

  bindElements() {
    this.languageSelect = document.getElementById('language');
    this.summaryStyleSelect = document.getElementById('summaryStyle');
    this.themeSelect = document.getElementById('theme');
    this.apiProviderSelect = document.getElementById('apiProvider');
    this.apiKeyInput = document.getElementById('apiKey');
    this.toggleApiKeyBtn = document.getElementById('toggleApiKey');
    this.apiEndpointInput = document.getElementById('apiEndpoint');
    this.apiModelSelect = document.getElementById('apiModel');
    this.testApiBtn = document.getElementById('testApiBtn');
    this.testApiResult = document.getElementById('testApiResult');
    this.autoSaveCheckbox = document.getElementById('autoSave');
    this.saveIntervalInput = document.getElementById('saveInterval');
    this.clearDataBtn = document.getElementById('clearDataBtn');
    this.resetBtn = document.getElementById('resetBtn');
    this.saveBtn = document.getElementById('saveBtn');
  }

  bindEvents() {
    this.toggleApiKeyBtn.addEventListener('click', () => this.toggleApiKeyVisibility());
    this.apiProviderSelect.addEventListener('change', () => this.onProviderChange());
    this.testApiBtn.addEventListener('click', () => this.testApiConnection());
    this.clearDataBtn.addEventListener('click', () => this.clearAllData());
    this.resetBtn.addEventListener('click', () => this.resetSettings());
    this.saveBtn.addEventListener('click', () => this.saveSettings());
  }

  populateForm() {
    this.languageSelect.value = this.settings.language || 'zh-CN';
    this.summaryStyleSelect.value = this.settings.summaryStyle || 'concise';
    this.themeSelect.value = this.settings.theme || 'system';
    this.apiProviderSelect.value = this.settings.apiProvider || 'zhipu';
    this.apiKeyInput.value = this.settings.apiKey || '';
    this.apiEndpointInput.value = this.settings.apiEndpoint || '';
    this.apiModelSelect.value = this.settings.apiModel || 'glm-4-flash';
    this.autoSaveCheckbox.checked = this.settings.autoSave !== false;
    this.saveIntervalInput.value = this.settings.saveInterval || 30;
    
    this.onProviderChange();
  }

  toggleApiKeyVisibility() {
    const type = this.apiKeyInput.type;
    this.apiKeyInput.type = type === 'password' ? 'text' : 'password';
    
    const svg = this.toggleApiKeyBtn.querySelector('svg');
    if (type === 'password') {
      svg.innerHTML = '<path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path><line x1="1" y1="1" x2="23" y2="23"></line>';
    } else {
      svg.innerHTML = '<path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle>';
    }
  }

  onProviderChange() {
    const provider = this.apiProviderSelect.value;
    
    if (provider === 'zhipu') {
      this.apiEndpointInput.placeholder = 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
      if (!this.settings.apiEndpoint || this.settings.apiProvider !== 'zhipu') {
        this.apiEndpointInput.value = '';
      }
      this.updateModelOptions(['glm-4-flash', 'glm-4']);
    } else if (provider === 'openai') {
      this.apiEndpointInput.placeholder = 'https://api.openai.com/v1/chat/completions';
      if (!this.settings.apiEndpoint || this.settings.apiProvider !== 'openai') {
        this.apiEndpointInput.value = '';
      }
      this.updateModelOptions(['gpt-3.5-turbo', 'gpt-4']);
    } else {
      this.apiEndpointInput.placeholder = '自定义API端点';
    }
  }

  updateModelOptions(models) {
    this.apiModelSelect.innerHTML = '';
    models.forEach(model => {
      const option = document.createElement('option');
      option.value = model;
      option.textContent = model;
      this.apiModelSelect.appendChild(option);
    });
  }

  async testApiConnection() {
    this.testApiResult.textContent = '测试中...';
    this.testApiResult.className = 'test-result';
    this.testApiBtn.disabled = true;
    
    try {
      const currentSettings = this.getFormValues();
      await APIUtil.testConnection(currentSettings);
      
      this.testApiResult.textContent = '✓ 连接成功';
      this.testApiResult.className = 'test-result success';
    } catch (error) {
      this.testApiResult.textContent = '✗ ' + error.message;
      this.testApiResult.className = 'test-result error';
    } finally {
      this.testApiBtn.disabled = false;
    }
  }

  async clearAllData() {
    const confirmed = confirm('确定要清除所有数据吗？此操作不可恢复！\n\n这将删除所有会议记录和设置。');
    
    if (confirmed) {
      const doubleConfirm = confirm('再次确认：真的要删除所有数据吗？');
      
      if (doubleConfirm) {
        await StorageUtil.clear();
        alert('所有数据已清除');
        location.reload();
      }
    }
  }

  getFormValues() {
    return {
      language: this.languageSelect.value,
      summaryStyle: this.summaryStyleSelect.value,
      theme: this.themeSelect.value,
      apiProvider: this.apiProviderSelect.value,
      apiKey: this.apiKeyInput.value,
      apiEndpoint: this.apiEndpointInput.value || this.getDefaultEndpoint(),
      apiModel: this.apiModelSelect.value,
      autoSave: this.autoSaveCheckbox.checked,
      saveInterval: parseInt(this.saveIntervalInput.value) || 30
    };
  }

  getDefaultEndpoint() {
    const provider = this.apiProviderSelect.value;
    if (provider === 'zhipu') {
      return 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
    } else if (provider === 'openai') {
      return 'https://api.openai.com/v1/chat/completions';
    }
    return '';
  }

  async saveSettings() {
    try {
      const settings = this.getFormValues();
      await StorageUtil.saveSettings(settings);
      this.settings = settings;
      
      this.saveBtn.textContent = '✓ 已保存';
      setTimeout(() => {
        this.saveBtn.textContent = '保存设置';
      }, 2000);
    } catch (error) {
      alert('保存失败: ' + error.message);
    }
  }

  async resetSettings() {
    const confirmed = confirm('确定要重置为默认设置吗？');
    
    if (confirmed) {
      const defaultSettings = {
        language: 'zh-CN',
        summaryStyle: 'concise',
        theme: 'system',
        apiProvider: 'zhipu',
        apiKey: '',
        apiEndpoint: '',
        apiModel: 'glm-4-flash',
        autoSave: true,
        saveInterval: 30
      };
      
      await StorageUtil.saveSettings(defaultSettings);
      this.settings = defaultSettings;
      this.populateForm();
      
      alert('已重置为默认设置');
    }
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});
