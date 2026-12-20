import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

// base './' para o app funcionar dentro do Tauri (arquivos locais)
export default defineConfig({ base: './', define: { __APP_VERSION__: JSON.stringify(pkg.version) }, plugins: [react()], server: { port: 5173, strictPort: true, host: '127.0.0.1' } })
