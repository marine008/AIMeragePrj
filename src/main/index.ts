import { app, BrowserWindow, session, ipcMain } from 'electron';
import * as path from 'path';
import * as fs from 'fs';

const isDev = !app.isPackaged;

// ---------- File-based logger ----------
function appDataDir() {
  return path.join(app.getPath('userData'), '.aimerge');
}

function logFilePath(): string {
  const date = new Date().toISOString().slice(0, 10);
  const dir = path.join(appDataDir(), 'log');
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
  return path.join(dir, `${date}.log`);
}

function log(level: string, ...args: any[]): void {
  const line = `[${new Date().toISOString()}] [${level}] ${args.map(a => String(a)).join(' ')}\n`;
  try {
    fs.appendFileSync(logFilePath(), line, 'utf-8');
  } catch {
    // silent — don't crash because of logging
  }
}

// ---------- Cookie / Model types ----------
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

interface ModelEntry {
  name: string;
  url: string;
  cookies: CookieEntry[];
}

interface CookiesFile {
  models: Record<string, ModelEntry>;
}

// ---------- Default models (same as renderer types) ----------
const DEFAULT_MODEL_ENTRIES: Array<{ id: string; name: string; url: string }> = [
  { id: 'deepseek', name: 'DeepSeek', url: 'https://chat.deepseek.com' },
  { id: 'kimi', name: 'Kimi', url: 'https://kimi.moonshot.cn' },
  { id: 'doubao', name: '豆包', url: 'https://www.doubao.com/chat/' },
  { id: 'qwen', name: 'Qwen', url: 'https://tongyi.aliyun.com/qianwen' },
  { id: 'chatgpt', name: 'ChatGPT', url: 'https://chat.openai.com' },
  { id: 'claude', name: 'Claude', url: 'https://claude.ai' },
];

// ---------- Cookie domain allowlist ----------
// Only cookies whose domain matches one of these patterns are kept for the model.
const COOKIE_DOMAIN_ALLOWLIST: Record<string, string[]> = {
  deepseek: ['deepseek.com'],
  kimi: ['kimi.com', 'moonshot.cn'],
  doubao: ['doubao.com', 'bytedance.com', 'volcengine.com'],
  qwen: ['aliyun.com', 'alibaba-inc.com'],
  chatgpt: ['openai.com', 'chatgpt.com'],
  claude: ['claude.ai', 'anthropic.com'],
};

function cookieDomainAllowed(cookieDomain: string, modelId: string): boolean {
  const patterns = COOKIE_DOMAIN_ALLOWLIST[modelId];
  if (!patterns || patterns.length === 0) return true; // If no pattern defined, allow all
  const d = cookieDomain.startsWith('.') ? cookieDomain.slice(1) : cookieDomain;
  return patterns.some(p => d === p || d.endsWith('.' + p));
}

function filterCookiesByModel(cookies: CookieEntry[], modelId: string): CookieEntry[] {
  return cookies.filter(c => cookieDomainAllowed(c.domain, modelId));
}

const ALL_PARTITIONS = DEFAULT_MODEL_ENTRIES.map(m => `persist:${m.id}`);

// ---------- cookies.json path (userData, not appPath) ----------
function cookiesFilePath(): string {
  return path.join(appDataDir(), 'cookies.json');
}

// ---------- Load / Save ----------
function loadCookiesFile(): CookiesFile {
  try {
    const fp = cookiesFilePath();
    if (fs.existsSync(fp)) {
      const raw = fs.readFileSync(fp, 'utf-8');
      return JSON.parse(raw);
    }
  } catch (e) {
    log('WARN', 'Failed to load cookies.json:', e);
  }
  return { models: {} };
}

function saveCookiesFile(file: CookiesFile): void {
  try {
    const fp = cookiesFilePath();
    const dir = path.dirname(fp);
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
      log('INFO', 'Created directory:', dir);
    }
    log('INFO', 'Writing cookies.json to:', fp);
    fs.writeFileSync(fp, JSON.stringify(file, null, 2), 'utf-8');
  } catch (e) {
    log('ERROR', 'Failed to write cookies.json:', e);
  }
}

/** Ensure every default model exists in cookies.json on first launch */
function ensureDefaultModels(file: CookiesFile): boolean {
  let changed = false;
  for (const m of DEFAULT_MODEL_ENTRIES) {
    if (!file.models[m.id]) {
      file.models[m.id] = { name: m.name, url: m.url, cookies: [] };
      changed = true;
    }
  }
  return changed;
}

// ---------- Cookie fingerprint / equality ----------
function cookieFingerprint(c: CookieEntry): string {
  return [c.name, c.domain, c.path, c.value, c.secure, c.httpOnly, c.sameSite].join('|');
}

function cookiesEqual(a: CookieEntry[], b: CookieEntry[]): boolean {
  if (a.length !== b.length) return false;
  const aPrints = a.map(cookieFingerprint).sort();
  const bPrints = b.map(cookieFingerprint).sort();
  return aPrints.every((v, i) => v === bPrints[i]);
}

// ---------- Window creation ----------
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
      sandbox: false,
    },
  });

  // Remove anti-embed headers so webviews can load AI sites
  session.defaultSession.webRequest.onHeadersReceived((details, callback) => {
    const headers: Record<string, string[]> = { ...details.responseHeaders } as any;
    delete headers['x-frame-options'];
    delete headers['X-Frame-Options'];
    const cspKeys = ['content-security-policy', 'Content-Security-Policy'];
    for (const key of cspKeys) {
      if (headers[key]) {
        headers[key] = headers[key]!.map((v: string) =>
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
          headers[key] = headers[key]!.map((v: string) =>
            v.replace(/frame-ancestors[^;]*(;|$)/gi, '')
          );
        }
      }
      callback({ responseHeaders: headers });
    });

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

// ---------- IPC handlers ----------
app.whenReady().then(() => {
  // 1. Ensure cookies.json exists with all default models
  const file = loadCookiesFile();
  if (ensureDefaultModels(file)) {
    saveCookiesFile(file);
    log('INFO', 'cookies.json initialised with', DEFAULT_MODEL_ENTRIES.length, 'default models');
  } else {
    log('INFO', 'cookies.json already exists, models count:', Object.keys(file.models).length);
  }

  // 2. Register IPC handlers
  // Window controls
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

  // Cookie persistence
  ipcMain.handle('session:saveCookies', async (_event, modelId: string, partition: string) => {
    try {
      log('INFO', 'saveCookies START modelId:', modelId, 'partition:', partition);
      const ses = session.fromPartition(partition);
      const rawCookies = await ses.cookies.get({});
      log('INFO', `saveCookies rawCookies count: ${rawCookies.length} modelId: ${modelId}`);

      const current: CookieEntry[] = filterCookiesByModel(
        rawCookies.map(c => ({
          name: c.name,
          domain: c.domain ?? '',
          path: c.path ?? '/',
          value: c.value,
          secure: c.secure ?? false,
          httpOnly: c.httpOnly ?? false,
          sameSite: (c.sameSite as string) ?? 'unspecified',
          expirationDate: c.expirationDate,
        })),
        modelId,
      );

      log('INFO', `saveCookies filtered count: ${current.length} modelId: ${modelId}`);

      const file = loadCookiesFile();
      const modelEntry = file.models[modelId];
      if (!modelEntry) {
        log('WARN', `saveCookies model ${modelId} not found in cookies.json, skipping`);
        return { success: false, error: `Model ${modelId} not registered in cookies.json` };
      }

      const previous = modelEntry.cookies || [];
      if (cookiesEqual(current, previous)) {
        log('INFO', `saveCookies no change, skip write for: ${modelId}`);
        return { success: true, changed: false };
      }

      modelEntry.cookies = current;
      saveCookiesFile(file);
      await ses.cookies.flushStore();

      return { success: true, changed: true };
    } catch (err: any) {
      log('ERROR', `Failed to save cookies for ${modelId}:`, err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('session:restoreCookies', async (_event, modelId: string, partition: string) => {
    try {
      const file = loadCookiesFile();
      const modelEntry = file.models[modelId];
      const cookies = modelEntry?.cookies || [];
      if (cookies.length === 0) {
        log('INFO', `restoreCookies no cookies to restore for: ${modelId}`);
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

      log('INFO', `restoreCookies restored ${cookies.length} cookies for: ${modelId}`);
      return { success: true, restored: cookies.length };
    } catch (err: any) {
      log('ERROR', `Failed to restore cookies for ${modelId}:`, err);
      return { success: false, error: err.message };
    }
  });

  ipcMain.handle('session:flushAllCookies', async () => {
    try {
      for (const partition of ALL_PARTITIONS) {
        const ses = session.fromPartition(partition);
        await ses.cookies.flushStore();
      }
      return { success: true };
    } catch (err: any) {
      log('ERROR', 'Failed to flush all cookies:', err);
      return { success: false, error: err.message };
    }
  });

  // New model registration (called when user adds a custom model in UI)
  ipcMain.handle('model:register', async (_event, modelId: string, name: string, url: string) => {
    try {
      log('INFO', `model:register id=${modelId} name=${name} url=${url}`);
      const file = loadCookiesFile();

      // Only add if not already present; never overwrite existing cookies
      if (!file.models[modelId]) {
        file.models[modelId] = { name, url, cookies: [] };
        saveCookiesFile(file);
        log('INFO', `model:register saved new entry for ${modelId}`);
      } else {
        log('INFO', `model:register ${modelId} already exists, skipped`);
      }

      // Also add to partition list for flush-on-quit
      const partition = `persist:${modelId}`;
      if (!ALL_PARTITIONS.includes(partition)) {
        ALL_PARTITIONS.push(partition);
      }

      return { success: true };
    } catch (err: any) {
      log('ERROR', `Failed to register model ${modelId}:`, err);
      return { success: false, error: err.message };
    }
  });

  // 3. Create the window
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

// ---------- App lifecycle ----------
app.on('before-quit', async (event) => {
  event.preventDefault();
  for (const partition of ALL_PARTITIONS) {
    try {
      const ses = session.fromPartition(partition);
      await ses.cookies.flushStore();
    } catch (e) {
      log('ERROR', `Failed to flush ${partition} on quit:`, e);
    }
  }
  app.exit();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});