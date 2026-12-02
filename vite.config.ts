import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/worker-proxy.js': {
        target: 'https://matlite.vercel.app',
        changeOrigin: true,
        rewrite: () => '/assets/worker-CR_AHLfN.js',
      },
    },
  },
});
