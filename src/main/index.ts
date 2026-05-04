import { app, BrowserWindow, session, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

const isDev = !app.isPackaged;

// ---------- Cookie snapshot types & helpers ----------
interface CookieEntry {
  name: string;
  domain: string;
  path: string;
  value: string;
  secure: boolean;
  httpOnly: boolean;
  sameSite: string;
  expirationDate?: number;
}

interface CookieSnapshot {
  [modelId: string]: CookieEntry[];
}

function cookiesFilePath(): string {
  // store in the application directory (alongside package.json in dev, or app root in prod)
  return path.join(app.getAppPath(), 'cookies.json');
}

function loadSnapshot(): CookieSnapshot {
  try {
    if (fs.existsSync(cookiesFilePath())) {
      const raw = fs.readFileSync(cookiesFilePath(), 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    console.warn('Failed to load cookies.json:', e);
  }
  return {};
}

function saveSnapshot(snapshot: CookieSnapshot): void {
  try {
    fs.writeFileSync(cookiesFilePath(), JSON.stringify(snapshot, null, 2), 'utf-8');
  } catch (e) {
    console.error('Failed to write cookies.json:', e);
  }
}

function cookieFingerprint(c: CookieEntry): string {
  return [c.name, c.domain, c.path, c.value, c.secure, c.httpOnly, c.sameSite].join('|');
}

function cookiesEqual(a: CookieEntry[], b: CookieEntry[]): boolean {
  if (a.length !== b.length) return false;
  const aPrints = a.map(cookieFingerprint).sort();
  const bPrints = b.map(cookieFingerprint).sort();
  return aPrints.every((v, i) => v === bPrints[i]);
}

const ALL_PARTITIONS = [
  'persist:deepseek',
  'persist:kimi',
  'persist:doubao',
  'persist:qwen',
  'persist:chatgpt',
  'persist:claude',
];

function modelIdFromPartition(partition: string): string {
  // 'persist:deepseek' → 'deepseek'
  return partition.replace(/^persist:/, '');
}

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

// ---------- Cookie persistence IPC handlers ----------

/**
 * Save cookies for a model: read from partition, compare with snapshot,
 * write snapshot + flush only when there are changes.
 */
ipcMain.handle('session:saveCookies', async (_event, modelId: string, partition: string) => {
  try {
    const ses = session.fromPartition(partition);
    const rawCookies = await ses.cookies.get({});
    const current: CookieEntry[] = rawCookies.map(c => ({
      name: c.name,
      domain: c.domain ?? '',
      path: c.path ?? '/',
      value: c.value,
      secure: c.secure ?? false,
      httpOnly: c.httpOnly ?? false,
      sameSite: (c.sameSite as string) ?? 'unspecified',
      expirationDate: c.expirationDate,
    }));

    const snapshot = loadSnapshot();
    const previous = snapshot[modelId] || [];

    if (cookiesEqual(current, previous)) {
      return { success: true, changed: false };
    }

    // Write snapshot
    snapshot[modelId] = current;
    saveSnapshot(snapshot);

    // Flush Chromium's cookie store to disk
    await ses.cookies.flushStore();

    return { success: true, changed: true };
  } catch (err: any) {
    console.error(`Failed to save cookies for ${modelId}:`, err);
    return { success: false, error: err.message };
  }
});

/**
 * Restore cookies for a model: read from cookies.json and inject into the session.
 */
ipcMain.handle('session:restoreCookies', async (_event, modelId: string, partition: string) => {
  try {
    const snapshot = loadSnapshot();
    const cookies = snapshot[modelId];
    if (!cookies || cookies.length === 0) {
      return { success: true, restored: 0 };
    }

    const ses = session.fromPartition(partition);
    for (const c of cookies) {
      await ses.cookies.set({
        url: `https://${c.domain}${c.path}`,
        name: c.name,
        domain: c.domain,
        path: c.path,
        value: c.value,
        secure: c.secure,
        httpOnly: c.httpOnly,
        sameSite: c.sameSite as any,
        expirationDate: c.expirationDate,
      });
    }

    return { success: true, restored: cookies.length };
  } catch (err: any) {
    console.error(`Failed to restore cookies for ${modelId}:`, err);
    return { success: false, error: err.message };
  }
});

/**
 * Flush all persisted partition cookies to disk (called on app quit).
 */
ipcMain.handle('session:flushAllCookies', async () => {
  try {
    for (const partition of ALL_PARTITIONS) {
      const ses = session.fromPartition(partition);
      await ses.cookies.flushStore();
    }
    return { success: true };
  } catch (err: any) {
    console.error('Failed to flush all cookies:', err);
    return { success: false, error: err.message };
  }
});

// ---------- App lifecycle ----------

app.on('before-quit', async (event) => {
  event.preventDefault();
  // Flush all partition cookies to disk before quitting
  for (const partition of ALL_PARTITIONS) {
    try {
      const ses = session.fromPartition(partition);
      await ses.cookies.flushStore();
    } catch (e) {
      console.error(`Failed to flush ${partition} on quit:`, e);
    }
  }
  app.exit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
