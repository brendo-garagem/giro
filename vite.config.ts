import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// base './' para o app funcionar dentro do Tauri (arquivos locais)
export default defineConfig({ base: './', plugins: [react()], server: { port: 5173, strictPort: true, host: '127.0.0.1' } })
