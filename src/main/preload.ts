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
});
