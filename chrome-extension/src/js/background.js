let recordingState = {
  isRecording: false,
  currentTabId: null,
  startTime: null,
  transcripts: [],
  tabTitle: null,
  tabUrl: null
};

async function hasOffscreenDocument() {
  const contexts = await chrome.runtime.getContexts({
    contextTypes: ['OFFSCREEN_DOCUMENT']
  });
  return contexts.length > 0;
}

async function setupOffscreenDocument() {
  if (await hasOffscreenDocument()) {
    return;
  }
  
  await chrome.offscreen.createDocument({
    url: 'src/html/offscreen.html',
    reasons: ['USER_MEDIA', 'AUDIO_PLAYBACK'],
    justification: 'Audio capture and speech recognition processing'
  });
}

async function closeOffscreenDocument() {
  if (await hasOffscreenDocument()) {
    await chrome.offscreen.closeDocument();
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  handleMessage(message, sender, sendResponse);
  return true;
});

async function handleMessage(message, sender, sendResponse) {
  try {
    switch (message.type) {
      case 'START_RECORDING':
        await startRecording(message.tabId);
        sendResponse({ success: true });
        break;
        
      case 'STOP_RECORDING':
        const result = await stopRecording();
        sendResponse({ success: true, data: result });
        break;
        
      case 'GET_STATE':
        sendResponse({ 
          success: true, 
          data: {
            ...recordingState,
            duration: recordingState.startTime 
              ? Date.now() - recordingState.startTime 
              : 0
          }
        });
        break;
        
      case 'TRANSCRIPT_UPDATE':
        if (recordingState.isRecording) {
          recordingState.transcripts.push({
            text: message.text,
            timestamp: message.timestamp,
            isFinal: message.isFinal,
            confidence: message.confidence
          });
          broadcastState();
        }
        sendResponse({ success: true });
        break;
        
      case 'GET_TRANSCRIPTS':
        sendResponse({ 
          success: true, 
          data: recordingState.transcripts 
        });
        break;
        
      case 'GENERATE_SUMMARY':
        const summary = await generateSummary(message.transcript);
        sendResponse({ success: true, data: summary });
        break;
        
      case 'SAVE_MEETING':
        const savedMeeting = await saveMeeting(message.meeting);
        sendResponse({ success: true, data: savedMeeting });
        break;
        
      case 'GET_MEETINGS':
        const meetings = await getMeetings();
        sendResponse({ success: true, data: meetings });
        break;
        
      case 'DELETE_MEETING':
        await deleteMeeting(message.id);
        sendResponse({ success: true });
        break;
        
      case 'UPDATE_LANGUAGE':
        await updateLanguage(message.language);
        sendResponse({ success: true });
        break;
        
      case 'GET_SETTINGS':
        const settingsResult = await chrome.storage.local.get(['settings']);
        console.log('GET_SETTINGS called, result:', settingsResult);
        sendResponse({ success: true, data: settingsResult.settings || {} });
        break;
        
      default:
        sendResponse({ success: false, error: 'Unknown message type' });
    }
  } catch (error) {
    console.error('Error handling message:', error);
    sendResponse({ success: false, error: error.message });
  }
}

async function startRecording(tabId) {
  if (recordingState.isRecording) {
    throw new Error('Already recording');
  }
  
  await setupOffscreenDocument();
  
  const tab = await chrome.tabs.get(tabId);
  
  recordingState = {
    isRecording: true,
    currentTabId: tabId,
    startTime: Date.now(),
    transcripts: [],
    tabTitle: tab.title,
    tabUrl: tab.url
  };
  
  chrome.action.setIcon({
    path: {
      "16": "src/assets/icon16-recording.png",
      "48": "src/assets/icon48-recording.png"
    }
  });
  
  chrome.action.setBadgeText({ text: 'REC' });
  chrome.action.setBadgeBackgroundColor({ color: '#EF4444' });
  
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'src/assets/icon48.png',
    title: 'LiveSummary',
    message: '开始录制: ' + (tab.title || '未知页面')
  });
  
  setTimeout(async () => {
    try {
      const streamId = await chrome.tabCapture.getMediaStreamId({
        targetTabId: tabId
      });
      
      const settings = await chrome.storage.local.get(['settings']);
      const language = settings.settings?.language || 'zh-CN';
      
      await chrome.runtime.sendMessage({
        type: 'START_AUDIO_CAPTURE',
        streamId: streamId,
        language: language
      });
    } catch (error) {
      console.error('Error starting audio capture:', error);
      recordingState.isRecording = false;
      chrome.action.setIcon({
        path: {
          "16": "src/assets/icon16.png",
          "48": "src/assets/icon48.png"
        }
      });
      chrome.action.setBadgeText({ text: '' });
    }
  }, 100);
}

async function stopRecording() {
  if (!recordingState.isRecording) {
    throw new Error('Not recording');
  }
  
  const result = {
    transcripts: [...recordingState.transcripts],
    duration: Date.now() - recordingState.startTime,
    tabTitle: recordingState.tabTitle,
    tabUrl: recordingState.tabUrl,
    startTime: recordingState.startTime,
    endTime: Date.now()
  };
  
  try {
    await chrome.runtime.sendMessage({
      type: 'STOP_AUDIO_CAPTURE'
    });
  } catch (e) {
    console.log('Offscreen document may already be closed');
  }
  
  recordingState = {
    isRecording: false,
    currentTabId: null,
    startTime: null,
    transcripts: [],
    tabTitle: null,
    tabUrl: null
  };
  
  chrome.action.setIcon({
    path: {
      "16": "src/assets/icon16.png",
      "48": "src/assets/icon48.png"
    }
  });
  
  chrome.action.setBadgeText({ text: '' });
  
  chrome.notifications.create({
    type: 'basic',
    iconUrl: 'src/assets/icon48.png',
    title: 'LiveSummary',
    message: '录制完成，共 ' + result.transcripts.length + ' 条转写'
  });
  
  return result;
}

function broadcastState() {
  chrome.runtime.sendMessage({
    type: 'STATE_UPDATE',
    state: {
      ...recordingState,
      duration: recordingState.startTime ? Date.now() - recordingState.startTime : 0
    }
  }).catch(() => {});
}

async function generateSummary(transcript) {
  const result = await chrome.storage.local.get(['settings']);
  const settings = result.settings || {};
  
  const apiKey = settings.apiKey;
  const apiEndpoint = settings.apiEndpoint || 'https://open.bigmodel.cn/api/paas/v4/chat/completions';
  const apiModel = settings.apiModel || 'glm-4-flash';
  const summaryStyle = settings.summaryStyle || 'concise';
  
  if (!apiKey) {
    throw new Error('请先在设置中配置API密钥');
  }
  
  const text = transcript.filter(t => t.isFinal).map(t => t.text).join(' ');
  
  if (!text || text.length < 10) {
    throw new Error('转写内容太少，无法生成摘要');
  }
  
  const stylePrompts = {
    concise: '请生成简洁的会议摘要，控制在200字以内，突出核心内容。',
    detailed: '请生成详细的会议摘要，包含主要讨论点、决策和结论。',
    bullets: '请以要点列表形式总结会议内容，提取3-5个关键要点。'
  };
  
  const systemPrompt = `你是一个专业的会议记录助手，擅长总结会议内容、提取关键信息。
请根据用户提供的会议转写内容，生成结构化的会议摘要。

要求：
1. 摘要应该客观准确，保留重要信息
2. 提取会议中的关键要点
3. 识别会议涉及的关键词和主题
4. 返回JSON格式结果`;

  const userPrompt = `${stylePrompts[summaryStyle]}

会议内容：
${text}

请以JSON格式返回，格式如下：
{
  "title": "会议标题（简短概括）",
  "summary": "会议摘要内容",
  "keyPoints": ["要点1", "要点2", "要点3"],
  "keywords": ["关键词1", "关键词2", "关键词3"]
}`;

  const response = await fetch(apiEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`
    },
    body: JSON.stringify({
      model: apiModel,
      messages: [
        {
          role: 'system',
          content: systemPrompt
        },
        {
          role: 'user',
          content: userPrompt
        }
      ],
      temperature: 0.7,
      max_tokens: 2000
    })
  });
  
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw new Error(error.error?.message || `API请求失败: ${response.status}`);
  }
  
  const data = await response.json();
  const content = data.choices?.[0]?.message?.content;
  
  if (!content) {
    throw new Error('API返回内容为空');
  }
  
  try {
    const jsonMatch = content.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      const parsed = JSON.parse(jsonMatch[0]);
      return {
        title: parsed.title || '会议摘要',
        summary: parsed.summary || content,
        keyPoints: Array.isArray(parsed.keyPoints) ? parsed.keyPoints : [],
        keywords: Array.isArray(parsed.keywords) ? parsed.keywords : []
      };
    }
  } catch (e) {
    console.warn('Failed to parse JSON result:', e);
  }
  
  return {
    title: '会议摘要',
    summary: content,
    keyPoints: [],
    keywords: []
  };
}

async function saveMeeting(meeting) {
  const result = await chrome.storage.local.get(['meetings']);
  const meetings = result.meetings || [];
  
  const newMeeting = {
    ...meeting,
    id: meeting.id || Date.now().toString(),
    createdAt: meeting.createdAt || Date.now()
  };
  
  meetings.unshift(newMeeting);
  
  await chrome.storage.local.set({ meetings });
  
  return newMeeting;
}

async function getMeetings() {
  const result = await chrome.storage.local.get(['meetings']);
  return result.meetings || [];
}

async function deleteMeeting(id) {
  const result = await chrome.storage.local.get(['meetings']);
  const meetings = result.meetings || [];
  
  const filtered = meetings.filter(m => m.id !== id);
  await chrome.storage.local.set({ meetings: filtered });
}

async function updateLanguage(language) {
  try {
    await chrome.runtime.sendMessage({
      type: 'UPDATE_LANGUAGE',
      language: language
    });
  } catch (e) {
    console.log('Failed to update language in offscreen document');
  }
}

chrome.commands.onCommand.addListener(async (command) => {
  if (command === 'start-recording') {
    if (recordingState.isRecording) {
      await stopRecording();
    } else {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tab) {
        await startRecording(tab.id);
      }
    }
  }
});

chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.set({
    settings: {
      language: 'zh-CN',
      summaryStyle: 'concise',
      apiProvider: 'zhipu',
      apiKey: '',
      apiEndpoint: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
      apiModel: 'glm-4-flash',
      autoSave: true,
      saveInterval: 30,
      theme: 'system'
    }
  });
});

chrome.tabs.onRemoved.addListener(async (tabId) => {
  if (recordingState.isRecording && recordingState.currentTabId === tabId) {
    await stopRecording();
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'src/assets/icon48.png',
      title: 'LiveSummary',
      message: '标签页已关闭，录制已停止'
    });
  }
});
