import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/lalezar';
import '@fontsource-variable/vazirmatn';
import './index.css';
import App from './App';
import { startPwa } from './pwa';

startPwa();
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
