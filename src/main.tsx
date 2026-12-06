import React, { useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { initStore } from './store';
import './styles.css';

function Boot() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    void initStore().finally(() => setReady(true));
  }, []);
  if (!ready) return <div className="boot-screen" aria-busy="true" />;
  return <App />;
}

createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <Boot />
  </React.StrictMode>
);
