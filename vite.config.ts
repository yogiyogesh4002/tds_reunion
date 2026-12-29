import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'
import { vercelApiPlugin } from './dev/vercel-api-plugin'

export default defineConfig(({ mode }) => {
  // The api/ handlers read process.env, so mirror .env into it during dev.
  Object.assign(process.env, loadEnv(mode, process.cwd(), ''))

  return {
    plugins: [react(), vercelApiPlugin()],
    resolve: {
      alias: { '@': path.resolve(__dirname, './src') },
    },
    server: { port: 5173, host: true },
  }
})
