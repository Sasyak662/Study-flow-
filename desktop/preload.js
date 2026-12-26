const { contextBridge, ipcRenderer } = require('electron');
if (location.origin === 'https://studystarx.app') contextBridge.exposeInMainWorld('SFDesktop', { canGoogle: () => true, googleSignIn: () => ipcRenderer.send('google'), platform: process.platform });
