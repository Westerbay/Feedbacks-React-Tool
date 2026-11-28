import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@westerbay/react-feedback/style.css'
import './styles.css'
import { App } from './App'

const root = document.getElementById('root')
if (!root) throw new Error('Application root missing')

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
