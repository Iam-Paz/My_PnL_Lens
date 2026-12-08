import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import StorageSafetyGate from './component/StorageSafetyGate.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <StorageSafetyGate>
      <App />
    </StorageSafetyGate>
  </StrictMode>,
)