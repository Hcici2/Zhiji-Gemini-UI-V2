/**
 * 知己 ZHIJI · Capacitor 7 手机端（iOS / Android）原生打包配置
 * 使用方式（需本机配置 Xcode / Android Studio）：
 *   npm i -D @capacitor/cli && npm i @capacitor/core @capacitor/haptics @capacitor/local-notifications @capacitor/status-bar
 *   npm run build && npx cap add android && npx cap add ios && npx cap sync
 */
const config = {
  appId: 'app.zhiji.mobile',
  appName: '知己 ZHIJI',
  webDir: 'dist',
  server: {
    androidScheme: 'https',
    iosScheme: 'capacitor'
  },
  plugins: {
    LocalNotifications: {
      smallIcon: 'ic_stat_icon_config_sample',
      iconColor: '#2f7d4d',
      sound: 'default'
    },
    StatusBar: {
      overlaysWebView: false,
      style: 'LIGHT',
      backgroundColor: '#f5f8f5'
    }
  }
}

export default config
