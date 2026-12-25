import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true }, plugins: [{ name: 'tema-versao', transformIndexHtml: (h: string) => h.replace('./tema.js', './tema.js?v=' + createHash('sha1').update(readFileSync('public/tema.js')).digest('hex').slice(0, 8)) }, react()] })
