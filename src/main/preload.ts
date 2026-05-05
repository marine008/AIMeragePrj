import { contextBridge, ipcRenderer } from 'electron';

contextBridge.exposeInMainWorld('electronAPI', {
  // Window controls for frameless window
  minimize: () => ipcRenderer.send('window-minimize'),
  maximize: () => ipcRenderer.send('window-maximize'),
  close: () => ipcRenderer.send('window-close'),
  // Platform info
  platform: process.platform,
  // Cookie persistence — read → compare → write snapshot + flush only on change
  saveCookies: (modelId: string, partition: string): Promise<{ success: boolean; changed?: boolean; error?: string }> =>
    ipcRenderer.invoke('session:saveCookies', modelId, partition),
  // Cookie restoration — inject saved cookies into the session
  restoreCookies: (modelId: string, partition: string): Promise<{ success: boolean; restored?: number; error?: string }> =>
    ipcRenderer.invoke('session:restoreCookies', modelId, partition),
  // Register a new model in cookies.json (called when user adds a custom model)
  registerModel: (modelId: string, name: string, url: string): Promise<{ success: boolean; error?: string }> =>
    ipcRenderer.invoke('model:register', modelId, name, url),
});