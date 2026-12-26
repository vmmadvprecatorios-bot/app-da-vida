import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true, chunkSizeWarningLimit: 700,
  // o que quase nunca muda (React, Supabase) fica num arquivo próprio: versão nova do app não baixa isso de novo
  rollupOptions: { output: { manualChunks: (id: string) => /node_modules\/(react|react-dom|scheduler|@supabase)\//.test(id) ? 'base' : undefined } } }, plugins: [{ name: 'tema-versao', transformIndexHtml: (h: string) => h.replace('./tema.js', './tema.js?v=' + createHash('sha1').update(readFileSync('public/tema.js')).digest('hex').slice(0, 8)) }, react()] })
