/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  const component: DefineComponent<{}, {}, any>
  export default component
}

interface Window {
  electronAPI: {
    minimize: () => void
    maximize: () => void
    close: () => void
    platform: string
    saveCookies: (modelId: string, partition: string) => Promise<{ success: boolean; changed?: boolean; error?: string }>
    restoreCookies: (modelId: string, partition: string) => Promise<{ success: boolean; restored?: number; error?: string }>
    registerModel: (modelId: string, name: string, url: string) => Promise<{ success: boolean; error?: string }>
  }
}
