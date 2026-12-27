import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'it.gymduo.tracker',
  appName: 'GymDuo',
  webDir: 'dist',
  backgroundColor: '#09090b',
  android: {
    allowMixedContent: false,
    captureInput: true,
    webContentsDebuggingEnabled: false,
  },
  plugins: {
    StatusBar: {
      style: 'DARK',
      backgroundColor: '#09090b',
    },
    LocalNotifications: {
      smallIcon: 'ic_stat_gymduo',
      iconColor: '#10b981',
    },
  },
};

export default config;
