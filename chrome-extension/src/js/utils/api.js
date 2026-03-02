const APIUtil = {
  defaultEndpoints: {
    zhipu: 'https://open.bigmodel.cn/api/paas/v4/chat/completions',
    openai: 'https://api.openai.com/v1/chat/completions'
  },

  defaultModels: {
    zhipu: 'glm-4-flash',
    openai: 'gpt-3.5-turbo'
  },

  async generateSummary(transcript, settings) {
    const { apiProvider, apiKey, apiEndpoint, apiModel, summaryStyle } = settings;
    
    if (!apiKey) {
      throw new Error('请先配置API密钥');
    }

    const endpoint = apiEndpoint || this.defaultEndpoints[apiProvider] || this.defaultEndpoints.zhipu;
    const model = apiModel || this.defaultModels[apiProvider] || this.defaultModels.zhipu;
    
    const text = transcript.map(t => t.text).join('\n');
    
    const systemPrompt = `你是一位专业的会议记录专家和学术写作顾问，擅长将会议内容整理成结构化、可用于会后学习的专业纪要文档。

你的任务是：
1. 深入理解会议内容的逻辑脉络和知识体系
2. 将口语化的讨论转化为规范的书面表达
3. 提取核心观点、论据和结论
4. 按照学术论文的结构组织内容
5. 生成可用于学习和复习的结构化纪要`;

    const userPrompt = `请根据以下会议/视频的转写内容，生成一份结构化的学习纪要文档。

## 转写内容：
${text}

## 输出要求：
请生成一份专业的结构化纪要，格式如下（以JSON返回）：

{
  "title": "纪要标题（简洁概括主题）",
  "metadata": {
    "duration": "预估时长",
    "topic": "主题分类",
    "difficulty": "难度等级（入门/中级/高级）"
  },
  "abstract": "摘要（200-300字，概括核心内容和学习价值）",
  "background": "背景与上下文（介绍讨论的背景、起因和目的）",
  "sections": [
    {
      "title": "章节标题",
      "content": "章节内容（详细的知识点、观点、论据）",
      "keyTakeaways": ["要点1", "要点2"]
    }
  ],
  "keyPoints": [
    {
      "point": "核心观点",
      "explanation": "详细解释",
      "evidence": "支持论据或例子"
    }
  ],
  "conclusions": ["结论1", "结论2", "结论3"],
  "actionItems": [
    {
      "action": "后续行动",
      "details": "具体说明"
    }
  ],
  "glossary": [
    {
      "term": "专业术语",
      "definition": "术语解释"
    }
  ],
  "furtherReading": ["推荐进一步学习的主题或资源"],
  "keywords": ["关键词1", "关键词2", "关键词3", "关键词4", "关键词5"]
}

## 注意事项：
1. 将口语内容转化为书面语，保持专业性和可读性
2. 章节划分要逻辑清晰，便于系统性学习
3. 提取的专业术语要给出简明解释
4. 核心观点要有论据支撑
5. 如果是技术内容，保留关键的技术细节
6. 如果有不同观点的讨论，要客观呈现各方论点`;

    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${apiKey}`
        },
        body: JSON.stringify({
          model: model,
          messages: [
            { role: 'system', content: systemPrompt },
            { role: 'user', content: userPrompt }
          ],
          temperature: 0.5,
          max_tokens: 4000
        })
      });

      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        throw new Error(errorData.error?.message || `API请求失败: ${response.status}`);
      }

      const data = await response.json();
      const content = data.choices?.[0]?.message?.content;
      
      if (!content) {
        throw new Error('API返回内容为空');
      }

      return this.parseSummaryResult(content);
    } catch (error) {
      console.error('Summary generation error:', error);
      throw error;
    }
  },

  parseSummaryResult(content) {
    try {
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const result = JSON.parse(jsonMatch[0]);
        return {
          title: result.title || '会议纪要',
          metadata: result.metadata || {},
          abstract: result.abstract || '',
          background: result.background || '',
          sections: Array.isArray(result.sections) ? result.sections : [],
          keyPoints: Array.isArray(result.keyPoints) ? result.keyPoints : [],
          conclusions: Array.isArray(result.conclusions) ? result.conclusions : [],
          actionItems: Array.isArray(result.actionItems) ? result.actionItems : [],
          glossary: Array.isArray(result.glossary) ? result.glossary : [],
          furtherReading: Array.isArray(result.furtherReading) ? result.furtherReading : [],
          keywords: Array.isArray(result.keywords) ? result.keywords : [],
          summary: result.abstract || result.summary || ''
        };
      }
    } catch (e) {
      console.warn('Failed to parse JSON result:', e);
    }

    return {
      title: '会议纪要',
      metadata: {},
      abstract: content,
      background: '',
      sections: [],
      keyPoints: [],
      conclusions: [],
      actionItems: [],
      glossary: [],
      furtherReading: [],
      keywords: [],
      summary: content
    };
  },

  async testConnection(settings) {
    const { apiProvider, apiKey, apiEndpoint, apiModel } = settings;
    
    if (!apiKey) {
      throw new Error('请输入API密钥');
    }

    const endpoint = apiEndpoint || this.defaultEndpoints[apiProvider] || this.defaultEndpoints.zhipu;
    const model = apiModel || this.defaultModels[apiProvider] || this.defaultModels.zhipu;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${apiKey}`
      },
      body: JSON.stringify({
        model: model,
        messages: [
          { role: 'user', content: '你好，请回复"连接成功"' }
        ],
        max_tokens: 50
      })
    });

    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new Error(errorData.error?.message || `连接失败: ${response.status}`);
    }

    return true;
  }
};

export default APIUtil;
