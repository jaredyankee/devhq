import { useState } from 'react';
import config from '../hq.config.json';
import protocol from '../protocol/HQ.md?raw';
import { getToken } from './api';

const TOKEN_PLACEHOLDER = '<your HQ_TOKEN>';

export function SetupPage() {
  const savedToken = getToken();
  const [fillToken, setFillToken] = useState(false);
  const token = fillToken && savedToken ? savedToken : TOKEN_PLACEHOLDER;
  const site = window.location.origin;
  const deployUrl = `https://app.netlify.com/start/deploy?repository=${config.sourceRepo}`;

  return (
    <main className="stack setup">
      <p>
        Dev HQ is a dashboard Claude keeps up to date while it works. Each person runs their own copy on Netlify, and
        their data stays on their own site. Setup takes about 10 minutes and needs one secret.
      </p>

      <Step number={1} title="Deploy your own copy">
        <p>
          This copies the repo into your GitHub account and deploys it to Netlify. You'll need free accounts on both.
        </p>
        <a className="button primary" href={deployUrl} target="_blank" rel="noreferrer">
          Deploy to Netlify →
        </a>
      </Step>

      <Step number={2} title="Set your access token">
        <p>Make a long random string. On a Mac or Linux terminal:</p>
        <CodeBlock code="openssl rand -hex 32" />
        <p>
          In Netlify, open your site's <strong>Site configuration → Environment variables</strong>, add{' '}
          <code>HQ_TOKEN</code> with that value, then redeploy. This token is the password for your dashboard and for
          Claude's reports, so keep it private.
        </p>
      </Step>

      <Step number={3} title="Make it yours">
        <p>
          In your copy of the repo, edit <code>hq.config.json</code> with your name, tagline and links, then push. The
          site redeploys on its own.
        </p>
      </Step>

      <Step number={4} title="Connect Claude Code">
        <p>Run this once in a terminal. It adds the Dev HQ tools to Claude Code in every project.</p>
        {savedToken && (
          <label className="checkbox">
            <input type="checkbox" checked={fillToken} onChange={(event) => setFillToken(event.target.checked)} />
            Fill in my token (only on this screen; don't share a screenshot)
          </label>
        )}
        <CodeBlock
          code={`claude mcp add --scope user --transport http hq ${site}/api/mcp --header "Authorization: Bearer ${token}"`}
        />
      </Step>

      <Step number={5} title="Tell Claude how to report">
        <p>
          Paste these rules into <code>~/.claude/CLAUDE.md</code> (create the file if it doesn't exist). They tell
          Claude when to report, how to write next steps you can act on, and when to suggest resume bullets.
        </p>
        <CodeBlock code={protocol} />
      </Step>

      <Step number={6} title="Add your resume (optional)">
        <p>
          Open the <a href="/resume">Resume</a> page and paste your resume, for example a CV master export. Claude reads
          it to suggest new bullets as you work, and you approve each one there. It's stored privately on your site,
          never in the repo.
        </p>
      </Step>

      <Step number={7} title="Check it works">
        <p>
          Start a Claude Code session in any repo and ask it to do something small. A card should appear under Ideas on
          your <a href="/">dashboard</a>. New projects start hidden from the public page; change that on each card.
        </p>
      </Step>

      <p className="muted">
        Using Claude in the browser or desktop app instead of Claude Code isn't supported yet. It needs a sign-in flow
        that's still to come.
      </p>
    </main>
  );
}

function Step({ number, title, children }: { number: number; title: string; children: React.ReactNode }) {
  return (
    <section className="stack-small">
      <h2>
        Step {number} · {title}
      </h2>
      {children}
    </section>
  );
}

function CodeBlock({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);

  async function copy() {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <div className="code-block">
      <pre>
        <code>{code}</code>
      </pre>
      <button type="button" onClick={copy}>
        {copied ? 'Copied' : 'Copy'}
      </button>
    </div>
  );
}
