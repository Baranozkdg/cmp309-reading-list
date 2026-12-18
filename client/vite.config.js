import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// No proxy is configured: the client talks to the API directly and the server sends CORS headers.
export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
  },
});
