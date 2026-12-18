import { useState } from 'react';
import config from '../hq.config.json';
import { clearToken, getToken } from './api';
import { HqPage } from './HqPage';
import { Login } from './Login';
import { ResumePage } from './ResumePage';
import { SetupPage } from './SetupPage';

const path = window.location.pathname;

export function App() {
  const [loggedIn, setLoggedIn] = useState(Boolean(getToken()));
  const onSetupPage = path.startsWith('/setup');
  const onResumePage = path.startsWith('/resume');

  // The setup guide holds no private data, so it's readable before logging in.
  if (!loggedIn && !onSetupPage) return <Login onLogin={() => setLoggedIn(true)} />;

  const logOut = () => {
    clearToken();
    setLoggedIn(false);
  };

  let content = <HqPage onUnauthorized={logOut} />;
  if (onSetupPage) content = <SetupPage />;
  else if (onResumePage) content = <ResumePage onUnauthorized={logOut} />;

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <h1>{onSetupPage ? 'Set up Dev HQ' : 'Dev HQ'}</h1>
          <p className="muted">{config.tagline}</p>
        </div>
        <nav>
          <a href="/" aria-current={!onSetupPage && !onResumePage ? 'page' : undefined}>Projects</a>
          <a href="/resume" aria-current={onResumePage ? 'page' : undefined}>Resume</a>
          <a href="/setup" aria-current={onSetupPage ? 'page' : undefined}>Setup</a>
          {loggedIn && <button type="button" className="link" onClick={logOut}>Log out</button>}
        </nav>
      </header>
      {content}
    </div>
  );
}
