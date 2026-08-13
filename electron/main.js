const { app, BrowserWindow } = require('electron');
const path = require('path');

// Boot the same Express server used by the web version. Requiring it starts
// app.listen(4000) immediately, so by the time we open the window it's ready.
require(path.join(__dirname, '..', 'backend', 'server.js'));

function createWindow() {
  const win = new BrowserWindow({
    width: 1200,
    height: 800,
    title: 'Missing Person Network (MPN)',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false
    }
  });
  win.loadURL('http://localhost:4000');
}

app.whenReady().then(() => {
  createWindow();
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
