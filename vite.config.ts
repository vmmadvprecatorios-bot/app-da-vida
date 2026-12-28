import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
export default defineConfig({ base: './', build: { outDir: 'docs', emptyOutDir: true, chunkSizeWarningLimit: 700,
  // as montanhas e as estrelas do fundo vão dentro do estilo: o fundo já nasce inteiro
  assetsInlineLimit: (f: string) => /src\/fundo\/[\w-]+\.svg$/.test(f) ? true : undefined,
  // o que quase nunca muda (React, Supabase) fica num arquivo próprio: versão nova do app não baixa isso de novo
  rollupOptions: { output: { manualChunks: (id: string) => /node_modules\/(react|react-dom|scheduler|@supabase)\//.test(id) ? 'base' : undefined } } }, plugins: [{ name: 'tema-versao', transformIndexHtml: (h: string) => h.replace('./tema.js', './tema.js?v=' + createHash('sha1').update(readFileSync('public/tema.js')).digest('hex').slice(0, 8)) }, {
  // atualizar a página: o navegador segura o desenho até o app montar a barra e o menu, e as letras já chegam junto (nada muda de tamanho à vista)
  name: 'primeiro-quadro', transformIndexHtml: { order: 'post', handler: (h: string, x: { bundle?: object }) => { const letra = (n: RegExp) => Object.keys(x.bundle || {}).find(f => n.test(f))
    const usa = [/montserrat-latin-wght-normal.*woff2$/, /cormorant-garamond-latin-600-normal.*woff2$/].map(letra).filter(Boolean).map(f => `<link rel="preload" as="font" type="font/woff2" crossorigin href="./${f}">`).join('')
    // a letra redonda só é pedida por quem usa a cor dela (tema.js lê o endereço daqui)
    const redonda = letra(/nunito-latin-wght-normal.*woff2$/); if (redonda) h = h.replace('<script src="./tema.js', `<meta name="letra-redonda" content="./${redonda}"><script src="./tema.js`)
    return h.replace('<script type="module" crossorigin', usa + '<script type="module" blocking="render" crossorigin') } } }, react()] })
