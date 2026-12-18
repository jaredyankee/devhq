import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import config from '../hq.config.json';

function App() {
  return (
    <main>
      <h1>Dev HQ</h1>
      <p>{config.tagline}</p>
    </main>
  );
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
