import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import path from 'node:path'

// Saat VITE_USE_MOCK=false, permintaan /api dan gambar unggahan /uploads diteruskan ke backend lokal.
const backend = process.env.VITE_BACKEND_URL || 'http://localhost:3000'
const proxy = { '/api': backend, '/uploads': backend }

export default defineConfig({
  plugins: [react()],
  resolve: { alias: { '@': path.resolve(import.meta.dirname, 'src') } },
  server: { proxy },
  preview: { proxy },
})
