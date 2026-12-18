import React from 'react';
import ReactDOM from 'react-dom/client';
import { initAutoUpdate } from './utils/autoUpdate';
import { App } from './App';
import { LanguageProvider } from './i18n';
import './styles/index.css';

initAutoUpdate();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <LanguageProvider>
      <App />
    </LanguageProvider>
  </React.StrictMode>
);
