import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource-variable/host-grotesk'
import '@fontsource/dm-mono/latin-400.css'
import './index.css'
import { Root } from './Root'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Root />
  </StrictMode>,
)
