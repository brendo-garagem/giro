import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

/** Só na demonstração (npm run demo): abre com os dados de demo/dados.json, com as datas trazidas para hoje (demo/abrir.js). Com ?zerar no endereço, volta a eles. */
const demo = (): Plugin => ({
  name: 'giro-demo', apply: 'serve',
  configureServer(s) { s.middlewares.use('/__demo.json', (_q, r) => { r.setHeader('Content-Type', 'application/json'); r.end(readFileSync('demo/dados.json')) }) },
  transformIndexHtml: () => [{ tag: 'script', injectTo: 'head-prepend', children: readFileSync('demo/abrir.js', 'utf8') }],
})

// base './' para o app funcionar dentro do Tauri (arquivos locais)
export default defineConfig(({ mode }) => ({ base: './', define: { __APP_VERSION__: JSON.stringify(pkg.version) }, plugins: [react(), ...(mode === 'demo' ? [demo()] : [])], server: { port: 5173, strictPort: true, host: '127.0.0.1' } }))
