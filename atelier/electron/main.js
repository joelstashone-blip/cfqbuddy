// Atelier: macOS app shell. Loads the studio and gives it native menus and file dialogs.
const { app, BrowserWindow, Menu, dialog, ipcMain, shell } = require('electron');
const path = require('path');
const fs = require('fs');

// keep 3D (WebGL) available on every Mac: without this, a Mac whose graphics chip is on Chromium's
// blocklist, or whose graphics process restarted, can show an empty 3D view
app.commandLine.appendSwitch('ignore-gpu-blocklist');

let win = null;
let pendingOpen = null; // a file double-clicked in Finder before the window was ready

const FILTERS = {
  json: [{ name: 'Atelier collection', extensions: ['json', 'atelier'] }],
  png: [{ name: 'PNG image', extensions: ['png'] }],
  jpg: [{ name: 'JPEG image', extensions: ['jpg', 'jpeg'] }],
  pdf: [{ name: 'PDF document', extensions: ['pdf'] }],
  svg: [{ name: 'SVG vector', extensions: ['svg'] }],
};

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 900,
    minWidth: 960,
    minHeight: 600,
    title: 'Atelier',
    backgroundColor: '#1c1c20',
    titleBarStyle: 'default',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  win.loadFile(path.join(__dirname, '..', 'index.html'));

  // links open in the real browser, never inside the app
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https:\/\//.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  win.webContents.on('will-prevent-unload', (e) => {
    const choice = dialog.showMessageBoxSync(win, {
      type: 'question',
      buttons: ['Close anyway', 'Keep working'],
      defaultId: 1,
      message: 'This collection has changes that are not saved to a file.',
      detail: 'Atelier autosaves and will reopen your work next time, but press ⌘S to keep a file you can back up or share.',
    });
    if (choice === 0) e.preventDefault();
  });

  win.webContents.on('did-finish-load', () => {
    if (pendingOpen) {
      sendOpen(pendingOpen);
      pendingOpen = null;
    }
  });
  win.on('closed', () => (win = null));
}

function sendOpen(file) {
  try {
    const text = fs.readFileSync(file, 'utf8');
    win.webContents.send('open-file', { path: file, name: path.basename(file), text });
  } catch (e) {
    dialog.showErrorBox('Could not open file', String(e.message || e));
  }
}

const send = (cmd) => () => win && win.webContents.send('menu', cmd);

function buildMenu() {
  const template = [
    {
      label: 'Atelier',
      submenu: [
        { role: 'about' },
        { type: 'separator' },
        { role: 'services' },
        { type: 'separator' },
        { role: 'hide' },
        { role: 'hideOthers' },
        { role: 'unhide' },
        { type: 'separator' },
        { role: 'quit' },
      ],
    },
    {
      label: 'File',
      submenu: [
        { label: 'New Collection…', accelerator: 'CmdOrCtrl+N', click: send('new') },
        { label: 'Open…', accelerator: 'CmdOrCtrl+O', click: send('open') },
        { type: 'separator' },
        { label: 'Save', accelerator: 'CmdOrCtrl+S', click: send('save') },
        { label: 'Save As…', accelerator: 'Shift+CmdOrCtrl+S', click: send('saveAs') },
        { type: 'separator' },
        { label: 'Place Image…', accelerator: 'Shift+CmdOrCtrl+P', click: send('place') },
        { label: 'Import Garment Photo (to Scale)…', click: send('importPhoto') },
        { label: 'Add Ruler Scale Bar', click: send('scaleBar') },
        { label: 'Export…', accelerator: 'CmdOrCtrl+E', click: send('export') },
        { label: 'Tech Pack…', accelerator: 'Shift+CmdOrCtrl+T', click: send('techpack') },
        { label: 'Sewing Pattern…', click: send('sewingPattern') },
        { label: 'Switch 2D / 3D', accelerator: 'Shift+CmdOrCtrl+F', click: send('fitting') },
        { label: 'Custom Figure from Measurements…', click: send('figure') },
        { type: 'separator' },
        { role: 'close' },
      ],
    },
    {
      // cut / copy / paste use native roles so they work in text fields and on the canvas
      label: 'Edit',
      submenu: [{ role: 'cut' }, { role: 'copy' }, { role: 'paste' }],
    },
    {
      label: 'Garment',
      submenu: [
        { label: 'Make Into Garment…', click: send('makeGarment') },
        { label: 'Cut Shape Out of Garment', click: send('cutShape') },
        { type: 'separator' },
        { label: 'Reshape Tool (W)', click: send('reshapeTool') },
        { label: 'Cut Away Tool (C)', click: send('scissorsTool') },
        { label: 'Distress Tool (D)', click: send('distressTool') },
        { type: 'separator' },
        { label: 'Clear Reshaping', click: send('clearReshape') },
        { label: 'Remove Cut-outs', click: send('clearCuts') },
        { label: 'Remove Distressing', click: send('clearWear') },
      ],
    },
    {
      label: 'View',
      submenu: [
        { label: 'Fit Page', click: send('fit') },
        { label: 'Actual Size', click: send('actual') },
        { type: 'separator' },
        { role: 'togglefullscreen' },
        { type: 'separator' },
        { role: 'reload' },
        { role: 'toggleDevTools' },
      ],
    },
    { role: 'windowMenu' },
    {
      role: 'help',
      submenu: [
        { label: 'Atelier Tutorial', click: send('tutorial') },
        { label: 'Keyboard Shortcuts', click: send('shortcuts') },
        { label: 'Quick Start', click: send('welcome') },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

ipcMain.handle('save-file', async (_e, opts) => {
  let target = opts.path;
  if (!target) {
    const r = await dialog.showSaveDialog(win, {
      defaultPath: path.join(app.getPath('documents'), opts.defaultPath || 'Untitled'),
      filters: FILTERS[opts.ext] || [],
    });
    if (r.canceled || !r.filePath) return null;
    target = r.filePath;
  }
  await fs.promises.writeFile(target, Buffer.from(opts.data, opts.encoding === 'base64' ? 'base64' : 'utf8'));
  return { path: target, name: path.basename(target) };
});

app.on('open-file', (e, file) => {
  e.preventDefault();
  if (win && !win.webContents.isLoading()) sendOpen(file);
  else pendingOpen = file;
});

app.whenReady().then(() => {
  app.setAboutPanelOptions({ applicationName: 'Atelier', applicationVersion: app.getVersion(), copyright: 'A fashion design studio' });
  buildMenu();
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
