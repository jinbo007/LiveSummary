import StorageUtil from './utils/storage.js';
import FormatUtil from './utils/format.js';

class HistoryController {
  constructor() {
    this.meetings = [];
    this.filteredMeetings = [];
    this.init();
  }

  async init() {
    this.bindElements();
    this.bindEvents();
    await this.loadMeetings();
    await this.loadTags();
  }

  bindElements() {
    this.backBtn = document.getElementById('backBtn');
    this.searchInput = document.getElementById('searchInput');
    this.filterDate = document.getElementById('filterDate');
    this.filterTag = document.getElementById('filterTag');
    this.meetingList = document.getElementById('meetingList');
  }

  bindEvents() {
    this.backBtn.addEventListener('click', () => this.goBack());
    this.searchInput.addEventListener('input', () => this.filterMeetings());
    this.filterDate.addEventListener('change', () => this.filterMeetings());
    this.filterTag.addEventListener('change', () => this.filterMeetings());
  }

  async loadMeetings() {
    this.meetings = await StorageUtil.getMeetings();
    this.filteredMeetings = [...this.meetings];
    this.renderMeetings();
  }

  async loadTags() {
    const tags = await StorageUtil.getAllTags();
    this.filterTag.innerHTML = '<option value="all">全部标签</option>';
    tags.forEach(tag => {
      const option = document.createElement('option');
      option.value = tag;
      option.textContent = tag;
      this.filterTag.appendChild(option);
    });
  }

  filterMeetings() {
    const searchQuery = this.searchInput.value.toLowerCase().trim();
    const dateFilter = this.filterDate.value;
    const tagFilter = this.filterTag.value;
    
    let filtered = [...this.meetings];
    
    if (searchQuery) {
      filtered = filtered.filter(m => 
        m.title?.toLowerCase().includes(searchQuery) ||
        m.summary?.summary?.toLowerCase().includes(searchQuery) ||
        m.transcript?.some(t => t.text.toLowerCase().includes(searchQuery))
      );
    }
    
    if (dateFilter !== 'all') {
      const now = new Date();
      let startDate;
      
      switch (dateFilter) {
        case 'today':
          startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
          break;
        case 'week':
          startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          break;
        case 'month':
          startDate = new Date(now.getFullYear(), now.getMonth(), 1);
          break;
      }
      
      if (startDate) {
        filtered = filtered.filter(m => new Date(m.startTime) >= startDate);
      }
    }
    
    if (tagFilter !== 'all') {
      filtered = filtered.filter(m => m.tags?.includes(tagFilter));
    }
    
    this.filteredMeetings = filtered;
    this.renderMeetings();
  }

  renderMeetings() {
    if (this.filteredMeetings.length === 0) {
      this.meetingList.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">📭</div>
          <p>暂无会议记录</p>
          <p class="empty-hint">开始录制一场直播会议吧</p>
        </div>
      `;
      return;
    }
    
    this.meetingList.innerHTML = '';
    
    this.filteredMeetings.forEach(meeting => {
      const card = this.createMeetingCard(meeting);
      this.meetingList.appendChild(card);
    });
  }

  createMeetingCard(meeting) {
    const card = document.createElement('div');
    card.className = 'meeting-card';
    card.dataset.id = meeting.id;
    
    const dateStr = FormatUtil.formatDateTime(meeting.startTime);
    const durationStr = FormatUtil.formatDuration(meeting.duration || 0);
    const summaryText = meeting.summary?.summary 
      ? FormatUtil.truncateText(meeting.summary.summary, 100) 
      : '暂无摘要';
    
    const tagsHtml = (meeting.tags || []).slice(0, 3).map(tag => 
      `<span class="tag">#${tag}</span>`
    ).join('');
    
    card.innerHTML = `
      <div class="meeting-card-header">
        <h3 class="meeting-card-title">${FormatUtil.escapeHtml(meeting.title || '未命名会议')}</h3>
      </div>
      <div class="meeting-card-meta">
        <span>${dateStr}</span>
        <span>${durationStr}</span>
      </div>
      ${tagsHtml ? `<div class="meeting-card-tags">${tagsHtml}</div>` : ''}
      <p class="meeting-card-summary">${FormatUtil.escapeHtml(summaryText)}</p>
      <div class="meeting-card-actions">
        <button class="btn btn-secondary btn-sm view-btn">查看</button>
        <button class="btn btn-secondary btn-sm delete-btn">删除</button>
      </div>
    `;
    
    card.querySelector('.view-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.viewMeeting(meeting.id);
    });
    
    card.querySelector('.delete-btn').addEventListener('click', (e) => {
      e.stopPropagation();
      this.deleteMeeting(meeting.id);
    });
    
    card.addEventListener('click', () => this.viewMeeting(meeting.id));
    
    return card;
  }

  viewMeeting(id) {
    const url = chrome.runtime.getURL(`src/html/detail.html?id=${id}`);
    window.location.href = url;
  }

  async deleteMeeting(id) {
    const confirmed = confirm('确定要删除这条会议记录吗？');
    
    if (confirmed) {
      await StorageUtil.deleteMeeting(id);
      await this.loadMeetings();
      await this.loadTags();
    }
  }

  goBack() {
    window.history.back();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  new HistoryController();
});
