import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { ApkUpdateNotice } from './components/ApkUpdateNotice';
import { StoreProvider } from './context/StoreContext';
import './index.css';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ApkUpdateNotice />
    <StoreProvider>
      <App />
    </StoreProvider>
  </React.StrictMode>
);
