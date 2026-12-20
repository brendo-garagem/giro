import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/bricolage-grotesque'
import '@fontsource-variable/inter'
import './styles.css'
import { installTextures } from './textures'
import { App } from './App'

installTextures()
createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
