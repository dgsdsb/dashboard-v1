import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './index.css';

const rootHtml = document.documentElement;
if (!rootHtml.classList.contains('dark')) {
  rootHtml.classList.add('dark');
  rootHtml.style.colorScheme = 'dark';
}

ReactDOM.createRoot(document.getElementById('root') as HTMLElement).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
