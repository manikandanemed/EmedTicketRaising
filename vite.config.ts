import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy target. Default = local backend on :5298.
// To test against the live backend, set in .env.local:
//   VITE_DEV_PROXY_TARGET=https://icdextract.emedlogix.com
// The app is served from the site root (no /ticket-system sub-path).
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const target = env.VITE_DEV_PROXY_TARGET?.replace(/\/$/, '') || 'http://127.0.0.1:5298'

  return {
    plugins: [react()],
    base: '/',
    server: {
      proxy: {
        '/api': { target, changeOrigin: true, secure: true },
        '/uploads': { target, changeOrigin: true, secure: true },
      },
    },
  }
})
