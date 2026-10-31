import { contextBridge, ipcRenderer } from 'electron';

const supportMode = process.argv.includes('--mosque-support');

contextBridge.exposeInMainWorld('mosqueDesktop', {
  platform: process.platform,
  supportMode,
  isSupportMode: () => ipcRenderer.invoke('support-mode') as Promise<boolean>,
  saveRecoveryNote: (text: string) => {
    if (typeof text !== 'string') return Promise.resolve('');
    return ipcRenderer.invoke('save-recovery-note', text) as Promise<string>;
  },
  recoveryFileStatus: () => ipcRenderer.invoke('recovery-file-status') as Promise<boolean>,
  setChrome: (payload: { titleBar: string; symbol: string; icon: string }) => {
    if (!payload || typeof payload !== 'object') return;
    ipcRenderer.send('set-chrome', {
      titleBar: typeof payload.titleBar === 'string' ? payload.titleBar : '',
      symbol: typeof payload.symbol === 'string' ? payload.symbol : '',
      icon: typeof payload.icon === 'string' ? payload.icon : ''
    });
  }
});
