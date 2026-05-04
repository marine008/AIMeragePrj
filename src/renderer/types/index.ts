export interface AIModel {
  id: string
  name: string
  url: string
  color: string       // accent color for the model
  partition: string    // session partition key
  icon?: string        // optional icon letter/emoji
}

export interface PanelState {
  id: string
  modelId: string | null  // which model is assigned
  isLoading: boolean
  title: string           // session title
  closing: boolean        // true while flushing cookies before destroy
}

export type LayoutMode = 'single' | 'horizontal' | 'vertical' | 'quad'

export const DEFAULT_MODELS: AIModel[] = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    url: 'https://chat.deepseek.com',
    color: '#22c55e',
    partition: 'persist:deepseek',
    icon: 'D',
  },
  {
    id: 'kimi',
    name: 'Kimi',
    url: 'https://kimi.moonshot.cn',
    color: '#3b82f6',
    partition: 'persist:kimi',
    icon: 'K',
  },
  {
    id: 'doubao',
    name: '豆包',
    url: 'https://www.doubao.com/chat/',
    color: '#f59e0b',
    partition: 'persist:doubao',
    icon: '豆',
  },
  {
    id: 'qwen',
    name: 'Qwen',
    url: 'https://tongyi.aliyun.com/qianwen',
    color: '#8b5cf6',
    partition: 'persist:qwen',
    icon: 'Q',
  },
  {
    id: 'chatgpt',
    name: 'ChatGPT',
    url: 'https://chat.openai.com',
    color: '#10b981',
    partition: 'persist:chatgpt',
    icon: 'G',
  },
  {
    id: 'claude',
    name: 'Claude',
    url: 'https://claude.ai',
    color: '#ef4444',
    partition: 'persist:claude',
    icon: 'C',
  },
]
