// Frontier Kart Racing - Electron Main Process (Windows Desktop App)
'use strict';

const path = require('path');
const { app, BrowserWindow, ipcMain, Menu, shell } = require('electron');

// Consistent application identity so localStorage persists permanently under %APPDATA%\Frontier Kart Racing
app.setName('Frontier Kart Racing');
if (process.platform === 'win32') {
  app.setAppUserModelId('com.frontierkart.racing');
}

// Keep WebGL smooth & sharp on Windows GPUs
app.commandLine.appendSwitch('enable-webgl');
app.commandLine.appendSwitch('ignore-gpu-blocklist');

let mainWindow = null;
let localHostServer = null;

function getServerModule() {
  return require(path.join(__dirname, '..', 'server', 'wsServer.js'));
}

async function stopLocalHostServer() {
  if (!localHostServer) return { ok: true, running: false };
  const srv = localHostServer;
  localHostServer = null;
  try {
    await srv.stop();
  } catch (_) { /* ignore */ }
  return { ok: true, running: false };
}

function createMainWindow() {
  const iconPath = path.join(__dirname, '..', 'build', 'icon.ico');

  mainWindow = new BrowserWindow({
    title: 'FRONTIER KART RACING',
    width: 1280,
    height: 760,
    minWidth: 960,
    minHeight: 600,
    resizable: true,
    maximizable: true,
    fullscreenable: true,
    backgroundColor: '#0c1c30',
    icon: iconPath,
    show: false,
    autoHideMenuBar: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
      backgroundThrottling: false
    }
  });

  // Hide default browser menu bar for clean native game presentation
  Menu.setApplicationMenu(null);
  mainWindow.setMenuBarVisibility(false);

  // Load local offline index.html directly (no manual localhost server needed)
  mainWindow.loadFile(path.join(__dirname, '..', 'index.html'));

  mainWindow.once('ready-to-show', () => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.show();
      mainWindow.focus();
    }
  });

  // Support F11 and Alt+Enter fullscreen toggle cleanly
  mainWindow.webContents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    const isF11 = input.key === 'F11';
    const isAltEnter = input.alt && input.key === 'Enter';
    if (isF11 || isAltEnter) {
      event.preventDefault();
      if (mainWindow && !mainWindow.isDestroyed()) {
        mainWindow.setFullScreen(!mainWindow.isFullScreen());
      }
    }
  });

  // Prevent unexpected popup windows or external navigation inside the game window
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('http://') || url.startsWith('https://')) {
      shell.openExternal(url).catch(() => {});
    }
    return { action: 'deny' };
  });

  mainWindow.webContents.on('will-navigate', (event, url) => {
    if (!url.startsWith('file://')) {
      event.preventDefault();
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

// Single-instance lock so double-clicking Desktop shortcut focuses existing window cleanly
const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (mainWindow) {
      if (mainWindow.isMinimized()) mainWindow.restore();
      mainWindow.focus();
    }
  });

  app.whenReady().then(() => {
    ipcMain.handle('fkr:toggle-fullscreen', () => {
      if (!mainWindow || mainWindow.isDestroyed()) return false;
      const next = !mainWindow.isFullScreen();
      mainWindow.setFullScreen(next);
      return next;
    });

    ipcMain.handle('fkr:is-fullscreen', () => {
      return Boolean(mainWindow && !mainWindow.isDestroyed() && mainWindow.isFullScreen());
    });

    ipcMain.handle('fkr:quit', () => {
      app.quit();
    });

    // Embedded Local Multiplayer LAN Server (Wi-Fi / Hotspot, 100% offline!)
    ipcMain.handle('fkr:start-local-host', async (_event, opts = {}) => {
      try {
        if (localHostServer) {
          return { ok: true, ...localHostServer.getStatus() };
        }
        const { createMultiplayerServer } = getServerModule();
        const requestedPort = Number(opts.port || 8765);
        const staticRoot = path.join(__dirname, '..');
        let srv = createMultiplayerServer({ port: requestedPort, mode: 'local', serveStatic: true, staticRoot });
        try {
          await srv.start();
        } catch (err) {
          if (err && err.code === 'EADDRINUSE') {
            srv = createMultiplayerServer({ port: 0, mode: 'local', serveStatic: true, staticRoot });
            await srv.start();
          } else {
            throw err;
          }
        }
        localHostServer = srv;
        return { ok: true, ...localHostServer.getStatus() };
      } catch (err) {
        return { ok: false, error: err ? err.message : 'Gagal menjalankan Local Host Server' };
      }
    });

    ipcMain.handle('fkr:stop-local-host', async () => {
      return await stopLocalHostServer();
    });

    ipcMain.handle('fkr:get-local-host-status', () => {
      if (localHostServer) {
        return { ok: true, ...localHostServer.getStatus() };
      }
      const { getLanAddresses } = getServerModule();
      return { ok: true, running: false, port: 8765, lan: getLanAddresses(8765) };
    });

    ipcMain.handle('fkr:get-lan-info', (_event, port = 8765) => {
      const { getLanAddresses } = getServerModule();
      return { ok: true, lan: getLanAddresses(Number(port) || 8765) };
    });

    createMainWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) {
        createMainWindow();
      }
    });
  });
}

app.on('before-quit', () => {
  stopLocalHostServer();
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
