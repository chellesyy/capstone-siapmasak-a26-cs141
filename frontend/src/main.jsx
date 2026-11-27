import { createRoot } from 'react-dom/client'
import { BrowserRouter, HashRouter } from 'react-router-dom'
import '@fontsource-variable/plus-jakarta-sans'
import './index.css'
import App from './App'
// "preview" mode builds a single file that can be opened from disk.
const Router = import.meta.env.MODE === 'preview' ? HashRouter : BrowserRouter
createRoot(document.getElementById('root')).render(<Router><App /></Router>)
