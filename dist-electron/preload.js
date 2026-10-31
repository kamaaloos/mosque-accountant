"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const electron_1 = require("electron");
const supportMode = process.argv.includes('--mosque-support');
electron_1.contextBridge.exposeInMainWorld('mosqueDesktop', {
    platform: process.platform,
    supportMode,
    isSupportMode: () => electron_1.ipcRenderer.invoke('support-mode'),
    saveRecoveryNote: (text) => {
        if (typeof text !== 'string')
            return Promise.resolve('');
        return electron_1.ipcRenderer.invoke('save-recovery-note', text);
    },
    recoveryFileStatus: () => electron_1.ipcRenderer.invoke('recovery-file-status'),
    setChrome: (payload) => {
        if (!payload || typeof payload !== 'object')
            return;
        electron_1.ipcRenderer.send('set-chrome', {
            titleBar: typeof payload.titleBar === 'string' ? payload.titleBar : '',
            symbol: typeof payload.symbol === 'string' ? payload.symbol : '',
            icon: typeof payload.icon === 'string' ? payload.icon : ''
        });
    }
});
