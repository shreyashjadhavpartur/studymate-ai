import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Forward /api calls to the Express server. The browser sees one origin,
    // so the auth cookie works without any CORS tricks.
    proxy: {
      '/api': 'http://localhost:5000',
    },
  },
});
