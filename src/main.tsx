import '@fontsource/michroma/latin-400.css'
import '@fontsource-variable/instrument-sans/index.css'
import '@fontsource-variable/martian-mono/index.css'
import './styles/base.css'
import './styles/shell.css'
import './styles/home.css'
import './styles/calculator.css'
import './styles/tools.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { App } from './App'

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>)
