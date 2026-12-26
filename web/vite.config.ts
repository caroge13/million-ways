import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  plugins: [react(), tailwindcss()],
  // The browser calls /api/... on Vite's port; Vite forwards to local Python.
  // No CORS setup or hard-coded localhost URL in frontend components.
  server: { proxy: { '/api': 'http://127.0.0.1:8000' } },
})
