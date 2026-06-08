import { render } from 'solid-js/web'
import App from './App'
import './chat.css'

document.addEventListener('contextmenu', (e) => {
  const target = e.target as HTMLElement
  if (!target.closest('[data-context-menu]')) {
    e.preventDefault()
  }
})

// Mount the app to the DOM using Solid's render function
const root = document.getElementById('root')
if (root) {
  try {
    console.log('Mounting App component...')
    
    // Create a timeout to prevent eternal loading if something fails
    const mountTimeout = setTimeout(() => {
      console.error('App mounting timed out after 10 seconds')
      const errorMessage = document.getElementById('errorMessage')
      const errorDetails = document.getElementById('errorDetails')
      if (errorMessage && errorDetails) {
        errorMessage.classList.add('visible')
        errorDetails.textContent = 'The app failed to mount within 10 seconds. Check the console for errors.'
      }
    }, 10000)

    render(() => <App />, root)
    
    clearTimeout(mountTimeout)
    console.log('App mounted successfully')
  } catch (error) {
    console.error('Failed to mount App:', error)
    const errorMessage = document.getElementById('errorMessage')
    const errorDetails = document.getElementById('errorDetails')
    if (errorMessage && errorDetails) {
      errorMessage.classList.add('visible')
      errorDetails.textContent = String(error)
    }
  }
}
