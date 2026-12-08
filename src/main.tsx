import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import App from './App'
import '@fontsource-variable/inter'
import './index.css'

registerSW({ immediate: true })
// Minta penyimpanan permanen agar antrean offline tidak dibersihkan browser
void navigator.storage?.persist?.()

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
