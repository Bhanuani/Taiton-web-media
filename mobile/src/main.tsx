import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './styles/index.css';
import {
  dismissNativeSplashAfterFirstPaint,
  initCapacitorBridge,
} from './native/capacitorBridge';

initCapacitorBridge();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

dismissNativeSplashAfterFirstPaint();

if (import.meta.env.DEV) {
  void import('./utils/devPerfMonitor').then((m) => m.initDevPerfMonitor());
}
