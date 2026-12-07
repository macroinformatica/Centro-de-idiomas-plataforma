import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Todo lo que empiece con /api se manda al backend NestJS
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
})
