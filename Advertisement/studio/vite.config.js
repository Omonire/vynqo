import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The ad studio uses Vite only to run the Framer Motion composition.
// `npm run motion` opens the live preview. `npm run video` renders it with Playwright + ffmpeg.
export default defineConfig({
  plugins: [react()],
  server: { host: '127.0.0.1', port: 5179, strictPort: true },
});
