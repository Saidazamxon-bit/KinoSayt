import React from 'react';
import ReactDOM from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import '@fontsource-variable/outfit';
import './styles/tokens.css';
import './styles/base.css';
import './styles/components.css';
import './styles/pages.css';
import './styles/player.css';
import App from './App';
import { AuthProvider } from './store/AuthContext';
import { LibraryProvider } from './store/LibraryContext';
import { ToastProvider } from './store/ToastContext';
import { catalogMode } from './services/catalog';

// Decide the catalogue source (site database / TMDB / offline demo) and load the
// database genres before the first paint, so menus and filters never flash TMDB data.
catalogMode().finally(() => ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <LibraryProvider>
            <App />
          </LibraryProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  </React.StrictMode>,
));
