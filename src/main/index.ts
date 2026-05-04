import { app, BrowserWindow, session, ipcMain } from 'electron';
import * as path from 'path';

const isDev = !app.isPackaged;

function createWindow(): BrowserWindow {
  const mainWindow = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 400,
    minHeight: 300,
    frame: false,
    titleBarStyle: 'hidden',
    backgroundColor: '#09090b',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      webviewTag: true,
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false, // need false for preload to work with webview
    },
  });

  // Remove anti-embed headers so webviews can load AI sites
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string[]> = { ...details.responseHeaders } as any;

    // Remove X-Frame-Options
    delete headers['x-frame-options'];
    delete headers['X-Frame-Options'];

    // Remove frame-ancestors from CSP
    const cspKeys = ['content-security-policy', 'Content-Security-Policy'];
    for (const key of cspKeys) {
      if (headers[key]) {
        headers[key] = headers[key].map((v: string) =>
          v.replace(/frame-ancestors[^;]*(;|$)/gi, '')
        );
      }
    }

    callback({ responseHeaders: headers });
  });

  // Also handle persisted partition sessions
  const partitions = [
    'persist:deepseek',
    'persist:kimi',
    'persist:doubao',
    'persist:qwen',
    'persist:chatgpt',
    'persist:claude',
  ];

  for (const partition of partitions) {
    const ses = session.fromPartition(partition);
    ses.webRequest.onHeadersReceived((details, callback) => {
      const headers: Record<string, string[]> = { ...details.responseHeaders } as any;
      delete headers['x-frame-options'];
      delete headers['X-Frame-Options'];
      const cspKeys = ['content-security-policy', 'Content-Security-Policy'];
      for (const key of cspKeys) {
        if (headers[key]) {
          headers[key] = headers[key].map((v: string) =>
            v.replace(/frame-ancestors[^;]*(;|$)/gi, '')
          );
        }
      }
      callback({ responseHeaders: headers });
    });

    // Set a standard desktop User-Agent to avoid bot detection
    ses.setUserAgent(
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36'
    );
  }

  if (isDev) {
    mainWindow.loadURL('http://127.0.0.1:5173');
    mainWindow.webContents.openDevTools({ mode: 'detach' });
  } else {
    mainWindow.loadFile(path.join(__dirname, '../renderer/index.html'));
  }

  return mainWindow;
}

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// Window control IPC handlers
ipcMain.on('window-minimize', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.minimize();
});
ipcMain.on('window-maximize', (event) => {
  const win = BrowserWindow.fromWebContents(event.sender);
  if (win?.isMaximized()) {
    win.unmaximize();
  } else {
    win?.maximize();
  }
});
ipcMain.on('window-close', (event) => {
  BrowserWindow.fromWebContents(event.sender)?.close();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
