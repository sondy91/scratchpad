import type { CapacitorConfig } from '@capacitor/cli';
const config: CapacitorConfig = {
  appId: 'app.liftlog.local',
  appName: 'LiftLog',
  webDir: 'dist',
  backgroundColor: '#0d1117',
  zoomEnabled: true,
  android: { allowMixedContent: false, minWebViewVersion: 109, initialFocus: false },
  server: { androidScheme: 'https' },
};
export default config;
