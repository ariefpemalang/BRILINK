import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.brilink.app',
  appName: 'BRILINK',
  webDir: 'out',
  // Jika aplikasi di-host di server (untuk fitur next-auth/nodemailer),
  // aktifkan baris di bawah dan ganti dengan URL hosting Anda:
  // server: {
  //   url: 'https://your-brilink-domain.vercel.app',
  //   cleartext: false,
  // },
};

export default config;
