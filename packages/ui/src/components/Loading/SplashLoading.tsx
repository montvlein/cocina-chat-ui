import { Component, createEffect, onCleanup } from 'solid-js'
import './SplashLoading.css'

export interface SplashLoadingProps {
  statusMessages?: string[]
  appName?: string
}

const SplashLoading: Component<SplashLoadingProps> = (props) => {
  const messages = props.statusMessages || [
    'Iniciando sesión…',
    'Cargando conversaciones…',
    'Sincronizando mensajes…',
    'Casi listo…'
  ]
  
  const appName = props.appName || 'Conversa'
  
  let statusEl: HTMLSpanElement | undefined
  let intervalId: ReturnType<typeof setInterval> | null = null
  
  createEffect(() => {
    let currentIndex = 0
    
    // Cycle through status messages
    intervalId = setInterval(() => {
      if (statusEl) {
        currentIndex = (currentIndex + 1) % messages.length
        
        // Reset animation
        statusEl.style.animation = 'none'
        statusEl.offsetHeight // Force reflow
        statusEl.textContent = messages[currentIndex]
        statusEl.style.animation = ''
      }
    }, 2800)
    
    return () => {
      if (intervalId) {
        clearInterval(intervalId)
      }
    }
  })
  
  return (
    <div class="screen" role="region" aria-label="App loading screen">
      <h2 class="sr-only">Pantalla de carga principal de la aplicación</h2>

      <div class="logo-wrap">
        <div class="logo-icon">
          <i class="ti ti-message-circle" aria-hidden="true"></i>
        </div>
        <span class="logo-name">{appName}</span>
      </div>

      <div class="progress-area">
        <div class="track">
          <div class="fill"></div>
        </div>
        <div class="status-text">
          <span id="status-label" ref={statusEl}>Iniciando sesión…</span>
        </div>
        <div class="dots-row">
          <div class="d"></div>
          <div class="d"></div>
          <div class="d"></div>
          <div class="d"></div>
        </div>
      </div>

      <div class="shimmer-rows" aria-hidden="true">
        {[1, 2, 3].map(() => (
          <div class="srow">
            <div class="savatar"></div>
            <div class="slines">
              <div class="sline"></div>
              <div class="sline"></div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default SplashLoading
