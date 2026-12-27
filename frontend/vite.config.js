import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The Android and iOS apps are built with `vite build --mode mobile`
// (npm run build:mobile). They load the web files from inside the app, so API
// calls must go to the real backend instead of the relative "/api".
const MOBILE_API_URL = 'https://mizero-backend.onrender.com/api';

export default defineConfig(({ mode }) => ({
  plugins: [react()],
  define:
    mode === 'mobile'
      ? { 'import.meta.env.VITE_API_URL': JSON.stringify(MOBILE_API_URL) }
      : {},
  server: {
    port: 5173,
    proxy: {
      '/api': 'http://localhost:8000',
      '/uploads': 'http://localhost:8000',
    },
  },
}));
