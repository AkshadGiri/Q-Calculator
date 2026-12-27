import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base, so the build works on any static host, including GitHub Pages.
export default defineConfig({ base: './', plugins: [react()], worker: { format: 'es' } })
