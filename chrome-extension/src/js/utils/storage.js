const StorageUtil = {
  async get(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(keys, (result) => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve(result);
        }
      });
    });
  },

  async set(data) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.set(data, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  },

  async remove(keys) {
    return new Promise((resolve, reject) => {
      chrome.storage.local.remove(keys, () => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  },

  async clear() {
    return new Promise((resolve, reject) => {
      chrome.storage.local.clear(() => {
        if (chrome.runtime.lastError) {
          reject(chrome.runtime.lastError);
        } else {
          resolve();
        }
      });
    });
  },

  async getSettings() {
    const result = await this.get(['settings']);
    return result.settings || {
      language: 'zh-CN',
      summaryStyle: 'concise',
      apiProvider: 'zhipu',
      apiKey: '',
      apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      apiModel: 'glm-4-flash',
      autoSave: true,
      saveInterval: 30,
      theme: 'system'
    };
  },

  async saveSettings(settings) {
    await this.set({ settings });
  },

  async getMeetings() {
    const result = await this.get(['meetings']);
    return result.meetings || [];
  },

  async saveMeeting(meeting) {
    const meetings = await this.getMeetings();
    const newMeeting = {
      ...meeting,
      id: meeting.id || Date.now().toString(),
      createdAt: meeting.createdAt || Date.now()
    };
    meetings.unshift(newMeeting);
    await this.set({ meetings });
    return newMeeting;
  },

  async updateMeeting(id, updates) {
    const meetings = await this.getMeetings();
    const index = meetings.findIndex(m => m.id === id);
    if (index !== -1) {
      meetings[index] = { ...meetings[index], ...updates };
      await this.set({ meetings });
      return meetings[index];
    }
    return null;
  },

  async deleteMeeting(id) {
    const meetings = await this.getMeetings();
    const filtered = meetings.filter(m => m.id !== id);
    await this.set({ meetings: filtered });
  },

  async searchMeetings(query) {
    const meetings = await this.getMeetings();
    const lowerQuery = query.toLowerCase();
    return meetings.filter(m => 
      m.title?.toLowerCase().includes(lowerQuery) ||
      m.summary?.summary?.toLowerCase().includes(lowerQuery) ||
      m.transcript?.some(t => t.text.toLowerCase().includes(lowerQuery))
    );
  },

  async getMeetingsByDateRange(startDate, endDate) {
    const meetings = await this.getMeetings();
    return meetings.filter(m => {
      const meetingDate = new Date(m.startTime);
      return meetingDate >= startDate && meetingDate <= endDate;
    });
  },

  async getAllTags() {
    const meetings = await this.getMeetings();
    const tags = new Set();
    meetings.forEach(m => {
      (m.tags || []).forEach(tag => tags.add(tag));
    });
    return Array.from(tags);
  }
};

export default StorageUtil;
