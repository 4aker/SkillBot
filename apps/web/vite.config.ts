import { fileURLToPath } from 'node:url';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

const contractsSource = fileURLToPath(
  new URL('../../packages/contracts/src/index.ts', import.meta.url),
);

export default defineConfig({
  plugins: [react()],
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true,
    allowedHosts: ['127.0.0.1'],
    proxy: {
      '^/api/v1(?:/|$)': {
        target: 'http://127.0.0.1:3000',
        changeOrigin: false,
        xfwd: false,
        ws: false,
        // Preserve Origin/Cookie/Set-Cookie. No rewrite, CORS or cache layer.
      },
    },
  },
  resolve: {
    alias: {
      '@skillbot/contracts': contractsSource,
    },
  },
  test: {
    environment: 'jsdom',
    globals: false,
    setupFiles: ['./src/setupTests.ts'],
    include: ['src/**/*.test.tsx'],
  },
});
