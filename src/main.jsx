import React from 'react';
import '@/lib/installPwa.js';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from '@/App.jsx'; // ✅ Ajout de .jsx
import '@/index.css';
import { Toaster } from '@/components/ui/toaster';

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster /> {/* ✅ Ajout du Toaster pour les notifications */}
    </BrowserRouter>
  </React.StrictMode>
);
// Service worker : rend l'application installable (PWA). Uniquement sur le site publié.
if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => console.warn('Service worker non enregistré :', err));
  });
}
