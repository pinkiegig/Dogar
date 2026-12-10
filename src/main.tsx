import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Unregister any previously installed Service Workers and clear Cache Storage
if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
  navigator.serviceWorker
    .getRegistrations()
    .then((registrations) => {
      for (const reg of registrations) {
        reg.unregister().catch(() => {});
      }
    })
    .catch(() => {});
}

if (typeof window !== 'undefined' && 'caches' in window) {
  window.caches
    .keys()
    .then((keys) => Promise.all(keys.map((key) => window.caches.delete(key))))
    .catch(() => {});
}

createRoot(document.getElementById('root')!).render(<App />);
