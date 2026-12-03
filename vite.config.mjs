import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { createApp } from './server/app.js';

export default defineConfig({
  plugins: [
    react(),
    {
      name: 'fitmax-api',
      configureServer(server) {
        const api = createApp({ serveStatic: false, startScheduling: true });
        server.middlewares.use((req, res, next) => {
          if (req.url.startsWith('/api/') || req.url.startsWith('/uploads/')) {
            return api(req, res, next);
          }
          next();
        });
      },
    },
  ],
  build: {
    outDir: 'dist/client',
    emptyOutDir: true,
  },
});
