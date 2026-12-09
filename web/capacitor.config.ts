import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'id.kalakas.app',
  appName: 'KalaKas',
  webDir: 'dist',
  server: {
    // Mode Auto-Update: Aplikasi Android selalu memuat versi terbaru dari Railway Pro
    // tanpa perlu build & download ulang .apk setiap kali ada update tampilan/fitur!
    url: 'https://kalakas-app-production.up.railway.app',
    androidScheme: 'https',
    cleartext: false,
    allowNavigation: [
      'kalakas-app-production.up.railway.app',
      'oyccgbhlzfksttksdvyd.supabase.co',
    ],
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#143D32',
      sound: 'default',
    },
    PushNotifications: {
      presentationOptions: ['badge', 'sound', 'alert'],
    },
  },
};

export default config;
