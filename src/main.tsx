import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import { ProjectionPage } from './ProjectionPage.tsx'
import { instaleazaPunteaPrevizualizarii } from './projectionPreview'
import './index.css'

// Check if we're in projection mode (opened by Electron's createProjectionWindow)
const mode = new URLSearchParams(window.location.search).get('mode')
// `preview` = aceeași pagină de proiecție, micșorată în Setări (`projectionPreview.ts`)
const isProjection = mode === 'projection' || mode === 'preview'

if (isProjection) {
  document.documentElement.classList.add('projection-mode')
  document.body.classList.add('projection-mode')
}
if (mode === 'preview') {
  document.documentElement.classList.add('projection-preview')
  instaleazaPunteaPrevizualizarii()
}

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    {isProjection ? <ProjectionPage /> : <App />}
  </React.StrictMode>,
)

// Use contextBridge
window.ipcRenderer?.on('main-process-message', (_event, message) => {
  console.log(message)
})
