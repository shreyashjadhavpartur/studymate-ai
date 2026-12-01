import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router';
import { Toaster } from 'react-hot-toast';
import '@fontsource-variable/manrope';
import '@fontsource-variable/bricolage-grotesque';
import './index.css';
import App from './App';
import { AuthProvider } from './context/AuthContext';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
        <Toaster
          position="bottom-right"
          toastOptions={{ style: { fontSize: '14px', color: '#1b2a4e' } }}
        />
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>
);
