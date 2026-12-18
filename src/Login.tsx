import { useState, type FormEvent } from 'react';
import { saveToken } from './api';

export function Login({ onLogin }: { onLogin: () => void }) {
  const [token, setToken] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    saveToken(token.trim());
    onLogin();
  }

  return (
    <form className="login" onSubmit={submit}>
      <h1>Dev HQ</h1>
      <label htmlFor="token">Access token</label>
      <input id="token" type="password" value={token} onChange={(event) => setToken(event.target.value)} autoFocus />
      <p className="muted">The HQ_TOKEN set on your Netlify site. It's kept in this browser only.</p>
      <button type="submit" className="primary" disabled={!token.trim()}>
        Log in
      </button>
      <p className="muted">
        New here? Read the <a href="/setup">installation guide</a>.
      </p>
    </form>
  );
}
