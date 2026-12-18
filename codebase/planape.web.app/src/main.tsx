import React from 'react';
import ReactDOM from 'react-dom/client';
import { initPwaInstall } from '@/lib/pwaInstall';
import App from './App';
import './styles/globals.css';

initPwaInstall();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
);
