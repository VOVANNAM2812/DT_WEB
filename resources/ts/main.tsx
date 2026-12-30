import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import { initImageLogoPlaceholder } from './utils/imagePlaceholder';
import '../css/tailwind.css';
import '../css/index.css';
import '../css/admin.css';
import '../css/factory.css';

initImageLogoPlaceholder();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
