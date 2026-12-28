/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    proxy: {
      // không đổi Host để máy chủ chấp nhận WebSocket cùng nguồn
      '/api': { target: 'http://localhost:8080', ws: true },
      // AI chạy trên cùng máy, chỉ nghe 127.0.0.1
      '/ai': { target: 'http://127.0.0.1:8000', rewrite: (path) => path.replace(/^\/ai/, '') },
    },
  },
  test: { environment: 'jsdom', setupFiles: './src/test/setup.ts' },
})
