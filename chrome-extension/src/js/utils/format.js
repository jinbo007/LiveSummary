const FormatUtil = {
  formatDuration(ms) {
    const seconds = Math.floor(ms / 1000);
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
    return `${minutes}:${secs.toString().padStart(2, '0')}`;
  },

  formatDateTime(timestamp) {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    
    return `${year}-${month}-${day} ${hours}:${minutes}`;
  },

  formatDate(timestamp) {
    const date = new Date(timestamp);
    const year = date.getFullYear();
    const month = (date.getMonth() + 1).toString().padStart(2, '0');
    const day = date.getDate().toString().padStart(2, '0');
    
    return `${year}-${month}-${day}`;
  },

  formatTime(timestamp) {
    const date = new Date(timestamp);
    const hours = date.getHours().toString().padStart(2, '0');
    const minutes = date.getMinutes().toString().padStart(2, '0');
    
    return `${hours}:${minutes}`;
  },

  formatTimestamp(timestamp, startTime) {
    const elapsed = timestamp - startTime;
    return this.formatDuration(elapsed);
  },

  truncateText(text, maxLength = 100) {
    if (!text || text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  },

  generateTitle(url, transcript) {
    try {
      const urlObj = new URL(url);
      const domain = urlObj.hostname.replace('www.', '');
      const firstWords = transcript?.[0]?.text?.split(' ').slice(0, 5).join(' ') || '';
      return `${domain} - ${firstWords.substring(0, 30)}`.trim();
    } catch {
      return transcript?.[0]?.text?.substring(0, 50) || '会议记录';
    }
  },

  getWordCount(text) {
    if (!text) return 0;
    return text.replace(/\s+/g, '').length;
  },

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  },

  sanitizeFilename(name) {
    return name.replace(/[<>:"/\\|?*]/g, '_').substring(0, 200);
  },

  generateFilename(title, format) {
    const sanitized = this.sanitizeFilename(title);
    const date = this.formatDate(Date.now()).replace(/-/g, '');
    return `LiveSummary_${date}_${sanitized}.${format}`;
  }
};

export default FormatUtil;
