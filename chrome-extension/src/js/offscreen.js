let audioContext = null;
let mediaStream = null;
let isRecording = false;
let recordingStartTime = null;
let audioElement = null;
let sourceNode = null;
let audioBufferList = [];
let bufferSize = 4096;
let scriptProcessor = null;

const CHUNK_DURATION = 10000;

function sendStatus(text) {
  console.log('Status:', text);
  chrome.runtime.sendMessage({
    type: 'TRANSCRIPT_UPDATE',
    text: text,
    timestamp: Date.now(),
    isFinal: true
  }).catch(e => console.error('Failed to send status:', e));
}

async function startAudioCapture(streamId) {
  sendStatus('[正在初始化音频捕获...]');
  
  try {
    mediaStream = await navigator.mediaDevices.getUserMedia({
      audio: {
        mandatory: {
          chromeMediaSource: 'tab',
          chromeMediaSourceId: streamId
        }
      },
      video: false
    });
    
    sendStatus('[已获取音频流，正在设置播放...]');
    
    audioElement = document.createElement('audio');
    audioElement.srcObject = mediaStream;
    audioElement.volume = 1;
    document.body.appendChild(audioElement);
    
    await audioElement.play().catch(e => {
      console.log('Audio play warning:', e);
      sendStatus('[警告: 音频播放可能受限]');
    });
    
    audioContext = new AudioContext({ sampleRate: 16000 });
    sourceNode = audioContext.createMediaStreamSource(mediaStream);
    
    const actualSampleRate = audioContext.sampleRate;
    console.log('Requested sample rate: 16000, Actual sample rate:', actualSampleRate);
    sendStatus('[音频采样率: ' + actualSampleRate + 'Hz]');
    
    audioBufferList = [];
    
    scriptProcessor = audioContext.createScriptProcessor(bufferSize, 1, 1);
    sourceNode.connect(scriptProcessor);
    scriptProcessor.connect(audioContext.destination);
    
    let chunkStartTime = Date.now();
    
    scriptProcessor.onaudioprocess = (e) => {
      const inputData = e.inputBuffer.getChannelData(0);
      const newData = new Float32Array(inputData.length);
      for (let i = 0; i < inputData.length; i++) {
        newData[i] = inputData[i];
      }
      audioBufferList.push(newData);
      
      if (Date.now() - chunkStartTime >= CHUNK_DURATION && audioBufferList.length > 0) {
        const buffersToProcess = [...audioBufferList];
        audioBufferList = [];
        chunkStartTime = Date.now();
        
        const audioBlob = createWavFromBuffers(buffersToProcess, audioContext.sampleRate);
        processAudioChunk(audioBlob);
      }
    };
    
    isRecording = true;
    recordingStartTime = Date.now();
    
    sendStatus('[开始录制，等待音频数据...(10秒后开始处理)]');
    
    chrome.runtime.sendMessage({
      type: 'AUDIO_CAPTURE_STARTED',
      timestamp: Date.now()
    }).catch(() => {});
    
    return true;
  } catch (error) {
    console.error('Failed to start audio capture:', error);
    sendStatus('[启动失败: ' + error.message + ']');
    throw error;
  }
}

function createWavFromBuffers(buffers, sampleRate) {
  const numChannels = 1;
  const bitsPerSample = 16;
  const bytesPerSample = bitsPerSample / 8;
  
  const totalSamples = buffers.reduce((acc, buf) => acc + buf.length, 0);
  const dataSize = totalSamples * bytesPerSample;
  const fileSize = 36 + dataSize;
  
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);
  
  let offset = 0;
  
  writeString(view, offset, 'RIFF');
  offset += 4;
  view.setUint32(offset, fileSize, true);
  offset += 4;
  writeString(view, offset, 'WAVE');
  offset += 4;
  writeString(view, offset, 'fmt ');
  offset += 4;
  view.setUint32(offset, 16, true);
  offset += 4;
  view.setUint16(offset, 1, true);
  offset += 2;
  view.setUint16(offset, numChannels, true);
  offset += 2;
  view.setUint32(offset, sampleRate, true);
  offset += 4;
  view.setUint32(offset, sampleRate * numChannels * bytesPerSample, true);
  offset += 4;
  view.setUint16(offset, numChannels * bytesPerSample, true);
  offset += 2;
  view.setUint16(offset, bitsPerSample, true);
  offset += 2;
  writeString(view, offset, 'data');
  offset += 4;
  view.setUint32(offset, dataSize, true);
  offset += 4;
  
  for (const buffer of buffers) {
    for (let i = 0; i < buffer.length; i++) {
      const sample = Math.max(-1, Math.min(1, buffer[i]));
      const intSample = sample < 0 ? sample * 0x8000 : sample * 0x7FFF;
      view.setInt16(offset, intSample, true);
      offset += 2;
    }
  }
  
  const blob = new Blob([arrayBuffer], { type: 'audio/wav' });
  
  console.log('WAV created:', {
    totalSamples,
    sampleRate,
    duration: totalSamples / sampleRate,
    dataSize,
    blobSize: blob.size,
    blobType: blob.type
  });
  
  return blob;
}

function writeString(view, offset, string) {
  for (let i = 0; i < string.length; i++) {
    view.setUint8(offset + i, string.charCodeAt(i));
  }
}

async function getSettings() {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({ type: 'GET_SETTINGS' }, (response) => {
      if (response && response.success) {
        resolve(response.data);
      } else {
        reject(new Error('Failed to get settings'));
      }
    });
  });
}

async function processAudioChunk(audioBlob) {
  const duration = audioBlob.size / (16000 * 2);
  sendStatus('[收到音频: ' + Math.round(audioBlob.size/1024) + 'KB, 约' + Math.round(duration) + '秒]');
  
  if (audioBlob.size < 1000) {
    sendStatus('[音频数据太小，可能没有捕获到声音]');
    return;
  }
  
  try {
    const arrayBuffer = await audioBlob.arrayBuffer();
    const view = new DataView(arrayBuffer);
    
    const riff = String.fromCharCode(view.getUint8(0), view.getUint8(1), view.getUint8(2), view.getUint8(3));
    const wave = String.fromCharCode(view.getUint8(8), view.getUint8(9), view.getUint8(10), view.getUint8(11));
    const fmt = String.fromCharCode(view.getUint8(12), view.getUint8(13), view.getUint8(14), view.getUint8(15));
    
    console.log('WAV header check:', { riff, wave, fmt });
    
    if (riff !== 'RIFF' || wave !== 'WAVE' || fmt !== 'fmt ') {
      sendStatus('[WAV头格式错误: ' + riff + '/' + wave + '/' + fmt + ']');
      return;
    }
    
    const audioFormat = view.getUint16(20, true);
    const numChannels = view.getUint16(22, true);
    const sampleRate = view.getUint32(24, true);
    const bitsPerSample = view.getUint16(34, true);
    const dataSize = view.getUint32(40, true);
    
    const actualDuration = dataSize / (sampleRate * numChannels * (bitsPerSample / 8));
    
    console.log('WAV format:', { audioFormat, numChannels, sampleRate, bitsPerSample, dataSize, actualDuration });
    sendStatus('[WAV: ' + sampleRate + 'Hz, ' + bitsPerSample + 'bit, ' + numChannels + 'ch, ' + Math.round(actualDuration) + 's]');
    
    if (audioFormat !== 1) {
      sendStatus('[错误: 音频格式不是PCM(1), 而是' + audioFormat + ']');
      return;
    }
    
  } catch (e) {
    console.error('WAV validation error:', e);
    sendStatus('[WAV验证错误: ' + e.message + ']');
    return;
  }
  
  try {
    const settings = await getSettings();
    const apiKey = settings?.apiKey;
    
    if (!apiKey || apiKey.length < 10) {
      sendStatus('[错误: 请先在设置中配置智谱AI API密钥]');
      return;
    }
    
    sendStatus('[正在调用API...]');
    
    try {
      const transcript = await transcribeWithZhipuASR(audioBlob, apiKey);
      
      if (transcript && transcript.trim()) {
        chrome.runtime.sendMessage({
          type: 'TRANSCRIPT_UPDATE',
          text: transcript,
          timestamp: Date.now(),
          isFinal: true
        }).catch(() => {});
      } else {
        sendStatus('[API返回空结果]');
      }
    } catch (error) {
      sendStatus('[API错误: ' + error.message + ']');
    }
  } catch (error) {
    sendStatus('[处理错误: ' + error.message + ']');
  }
}

async function transcribeWithZhipuASR(audioBlob, apiKey) {
  const settings = await getSettings();
  const provider = settings?.apiProvider || 'zhipu';
  
  let endpoint, formData;
  
  if (provider === 'openai') {
    endpoint = 'https://api.openai.com/v1/audio/transcriptions';
    formData = new FormData();
    formData.append('model', 'whisper-1');
    formData.append('file', audioBlob, 'audio.wav');
    formData.append('language', 'zh');
  } else {
    endpoint = 'https://open.bigmodel.cn/api/paas/v4/audio/transcriptions';
    formData = new FormData();
    formData.append('model', 'glm-asr-2512');
    formData.append('file', audioBlob, 'recording.wav');
    formData.append('stream', 'false');
  }
  
  console.log('API Request:', {
    endpoint,
    blobSize: audioBlob.size,
    blobType: audioBlob.type
  });
  
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`
    },
    body: formData
  });
  
  const responseText = await response.text();
  console.log('API Response:', response.status, responseText.substring(0, 500));
  
  if (!response.ok) {
    throw new Error('HTTP ' + response.status + ': ' + responseText.substring(0, 200));
  }
  
  let data;
  try {
    data = JSON.parse(responseText);
  } catch (e) {
    return responseText;
  }
  
  if (data.choices && data.choices[0] && data.choices[0].message) {
    return data.choices[0].message.content || '';
  }
  
  if (data.text) {
    return data.text;
  }
  
  return '';
}

function stopAudioCapture() {
  isRecording = false;
  
  if (scriptProcessor) {
    scriptProcessor.disconnect();
    scriptProcessor = null;
  }
  
  if (audioElement) {
    audioElement.pause();
    audioElement.srcObject = null;
    if (audioElement.parentNode) {
      audioElement.parentNode.removeChild(audioElement);
    }
    audioElement = null;
  }
  
  if (sourceNode) {
    try {
      sourceNode.disconnect();
    } catch (e) {}
    sourceNode = null;
  }
  
  if (mediaStream) {
    mediaStream.getTracks().forEach(track => track.stop());
    mediaStream = null;
  }
  
  if (audioContext) {
    audioContext.close().catch(() => {});
    audioContext = null;
  }
  
  audioBufferList = [];
  
  sendStatus('[录制已停止]');
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_AUDIO_CAPTURE') {
    startAudioCapture(message.streamId)
      .then(() => sendResponse({ success: true }))
      .catch(error => {
        sendResponse({ success: false, error: error.message });
      });
    return true;
  }
  
  if (message.type === 'STOP_AUDIO_CAPTURE') {
    stopAudioCapture();
    sendResponse({ success: true });
    return true;
  }
});

console.log('Offscreen document loaded');
