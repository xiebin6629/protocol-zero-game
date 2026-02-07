import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  // Base path for GitHub Pages - change 'protocol-zero-game' to your repo name
  base: process.env.GITHUB_ACTIONS ? '/protocol-zero-game/' : '/',
  plugins: [react()],
  resolve: {
    dedupe: ['react', 'react-dom'],
  },
  optimizeDeps: {
    include: ['react/jsx-runtime', 'framer-motion'],
  },
})
