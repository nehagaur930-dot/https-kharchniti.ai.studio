import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

if (import.meta.env.DEV && typeof window !== 'undefined') {
  try {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.getRegistrations().then((registrations) => {
        for (const registration of registrations) {
          void registration.unregister();
        }
      }).catch(() => {});
    }
    if ('caches' in window) {
      window.caches.keys().then((keys) => {
        for (const key of keys) {
          void window.caches.delete(key);
        }
      }).catch(() => {});
    }
  } catch {
    // Ignore storage/SW errors on restricted WebViews
  }
}

if (typeof window !== 'undefined') {
  document.addEventListener(
    'touchmove',
    (event) => {
      if (event.touches.length > 1) {
        event.preventDefault();
      }
    },
    { passive: false },
  );
  document.addEventListener('gesturestart', (event) => {
    event.preventDefault();
  });
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
