import { contextBridge, ipcRenderer } from 'electron';

const supportMode = process.argv.includes('--mosque-support');

contextBridge.exposeInMainWorld('mosqueDesktop', {
  platform: process.platform,
  supportMode,
  isSupportMode: () => ipcRenderer.invoke('support-mode') as Promise<boolean>,
  getVersion: () => ipcRenderer.invoke('app-version') as Promise<string>,
  checkUpdate: () =>
    ipcRenderer.invoke('check-update') as Promise<{
      available: boolean;
      current?: string;
      version?: string;
      downloadUrl?: string;
      fileName?: string;
    }>,
  openExternal: (url: string) => {
    if (typeof url !== 'string') return Promise.resolve(false);
    return ipcRenderer.invoke('open-external', url) as Promise<boolean>;
  },
  loadStore: () => ipcRenderer.invoke('store-load') as Promise<Record<string, string>>,
  saveStore: (data: Record<string, string>) => {
    if (!data || typeof data !== 'object') return Promise.resolve(false);
    return ipcRenderer.invoke('store-save', data) as Promise<boolean>;
  },
  storePath: () => ipcRenderer.invoke('store-path') as Promise<string>,
  saveBackupFile: (name: string, json: string) => {
    if (typeof name !== 'string' || typeof json !== 'string') return Promise.resolve('');
    return ipcRenderer.invoke('save-backup-file', { name, json }) as Promise<string>;
  },
  saveRecoveryNote: (text: string) => {
    if (typeof text !== 'string') return Promise.resolve('');
    return ipcRenderer.invoke('save-recovery-note', text) as Promise<string>;
  },
  clearRecoveryNote: () => ipcRenderer.invoke('clear-recovery-note') as Promise<boolean>,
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
