import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { registerServiceWorker, requestPersistentStorage } from './lib/pwa';
import './index.css';

// Initialize PWA
if (process.env.NODE_ENV === 'production') {
  registerServiceWorker().catch(console.error);
  requestPersistentStorage().catch(console.error);
}

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);