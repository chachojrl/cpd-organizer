import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { pluginPing } from './scripts/ping.ts'

// `--mode archivo` genera un único .html que se abre con doble clic, sin servidor.
export default defineConfig(({ mode }) => ({
  plugins: [react(), pluginPing(), ...(mode === 'archivo' ? [viteSingleFile()] : [])],
  build: { outDir: mode === 'archivo' ? 'dist-archivo' : 'dist', chunkSizeWarningLimit: 2000 },
}))
