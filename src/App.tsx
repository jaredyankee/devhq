import { useState } from 'react';
import config from '../hq.config.json';
import { clearToken, getToken } from './api';
import { HqPage } from './HqPage';
import { Login } from './Login';
import { ResumePage } from './ResumePage';

export function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(getToken()));
  const onResumePage = window.location.pathname.startsWith('/resume');

  if (!loggedIn) return <Login onLogin={() => setLoggedIn(true)} />;

  const logOut = () => {
    clearToken();
    setLoggedIn(false);
  };

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>Dev HQ</h1>
          <p className="muted">{config.tagline}</p>
        </div>
        <nav>
          <a href="/" aria-current={!onResumePage ? 'page' : undefined}>Projects</a>
          <a href="/resume" aria-current={onResumePage ? 'page' : undefined}>Resume</a>
          <button type="button" className="link" onClick={logOut}>Log out</button>
        </nav>
      </header>
      {onResumePage ? <ResumePage onUnauthorized={logOut} /> : <HqPage onUnauthorized={logOut} />}
    </div>
  );
}
