import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'

// Dev proxy target. Default = local backend on :5298.
// To test against the live backend, set in .env.local:
//   VITE_DEV_PROXY_TARGET=https://icdextract.emedlogix.com
// The live server is mounted under /ticket-system, so the prefix is kept for a remote target
// and stripped for the local one.
export default defineConfig(({ command, mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const remote = env.VITE_DEV_PROXY_TARGET?.replace(/\/$/, '')
  const local = 'http://127.0.0.1:5298'
  const stripPrefix = (path: string) => path.replace(/^\/ticket-system/, '')

  return {
    plugins: [react()],
    base: command === 'serve' ? '/' : '/ticket-system/',
    server: {
      proxy: {
        '/ticket-system/api': {
          target: remote || local,
          changeOrigin: true,
          secure: true,
          rewrite: remote ? undefined : stripPrefix,
        },
        '/ticket-system/uploads': {
          target: remote || local,
          changeOrigin: true,
          secure: true,
          rewrite: remote ? undefined : stripPrefix,
        },
        '/api': {
          target: remote ? `${remote}/ticket-system` : local,
          changeOrigin: true,
          secure: true,
        },
        '/uploads': {
          target: remote ? `${remote}/ticket-system` : local,
          changeOrigin: true,
          secure: true,
        },
      },
    },
  }
})
