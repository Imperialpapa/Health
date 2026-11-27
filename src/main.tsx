import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// 한글은 두 굵기만, 큰 숫자에 쓰는 가는 굵기는 라틴 글자만 싣는다
import '@fontsource/ibm-plex-sans-kr/latin-300.css'
import '@fontsource/ibm-plex-sans-kr/latin-400.css'
import '@fontsource/ibm-plex-sans-kr/latin-600.css'
import '@fontsource/ibm-plex-sans-kr/korean-400.css'
import '@fontsource/ibm-plex-sans-kr/korean-600.css'
import './styles.css'
import { App } from './App'

createRoot(document.getElementById('app')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
