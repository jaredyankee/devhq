import { useState } from 'react';
import type { Accomplishment } from '../lib/types';
import { api } from './api';
import { timeAgo } from './format';
import { useLoader } from './useLoader';

export function ResumePage({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data, error, reload } = useLoader(api.resume, onUnauthorized);

  if (!data) return <p className="muted">{error ?? 'Loading…'}</p>;

  const proposed = data.accomplishments.filter((item) => item.status === 'proposed');
  const accepted = data.accomplishments.filter((item) => item.status === 'accepted');

  return (
    <main className="stack">
      <section className="stack-small">
        <h2>Proposed by Claude · {proposed.length}</h2>
        {proposed.length === 0 && <p className="muted">Nothing waiting. Claude proposes bullets here as work gets done.</p>}
        {proposed.map((item) => (
          <Proposal key={item.id} item={item} onReviewed={reload} />
        ))}
      </section>

      <section className="stack-small">
        <div className="section-title">
          <h2>Accepted · {accepted.length}</h2>
          {accepted.length > 0 && (
            <button type="button" onClick={() => navigator.clipboard.writeText(toMarkdown(accepted))}>
              Copy as Markdown
            </button>
          )}
        </div>
        <ul className="accepted">
          {accepted.map((item) => (
            <li key={item.id}>
              {item.text} <span className="mono muted">· {item.projectId}</span>
            </li>
          ))}
        </ul>
      </section>

      <ResumeDocumentEditor
        key={data.document.updatedAt ?? 'empty'}
        markdown={data.document.markdown}
        updatedAt={data.document.updatedAt}
        onSaved={reload}
      />
    </main>
  );
}

function Proposal({ item, onReviewed }: { item: Accomplishment; onReviewed: () => void }) {
  const [text, setText] = useState(item.text);

  async function review(status: 'accepted' | 'rejected') {
    await api.review(item.id, status, text);
    onReviewed();
  }

  return (
    <div className="card proposal">
      <span className="mono muted">
        {item.projectId} · {timeAgo(item.proposedAt)}
      </span>
      <textarea aria-label="Resume bullet" value={text} onChange={(event) => setText(event.target.value)} rows={2} />
      {item.impact && <p className="muted">Why: {item.impact}</p>}
      <div className="actions">
        <button type="button" className="primary" onClick={() => review('accepted')}>
          Accept
        </button>
        <button type="button" onClick={() => review('rejected')}>
          Reject
        </button>
      </div>
    </div>
  );
}

/** Remounted (via `key`) whenever a new version is saved, so the draft starts from it. */
function ResumeDocumentEditor({ markdown, updatedAt, onSaved }: { markdown: string; updatedAt?: string; onSaved: () => void }) {
  const [draft, setDraft] = useState(markdown);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    await api.saveResume(draft);
    onSaved();
  }

  return (
    <section className="stack-small">
      <div className="section-title">
        <h2>Resume</h2>
        <span className="muted">{updatedAt ? `Saved ${timeAgo(updatedAt)}` : 'Not saved yet'}</span>
      </div>
      <p className="muted">
        Paste your resume here (for example your CV master export). Claude reads it to write proposals that match your style.
        It's stored privately on your Netlify site.
      </p>
      <textarea aria-label="Resume" className="resume" value={draft} onChange={(event) => setDraft(event.target.value)} rows={16} />
      <button type="button" className="primary" onClick={save} disabled={saving || draft === markdown}>
        {saving ? 'Saving…' : 'Save resume'}
      </button>
    </section>
  );
}

function toMarkdown(accomplishments: Accomplishment[]): string {
  const byProject = new Map<string, Accomplishment[]>();
  for (const item of accomplishments) {
    byProject.set(item.projectId, [...(byProject.get(item.projectId) ?? []), item]);
  }
  return [...byProject]
    .map(([project, items]) => `### ${project}\n${items.map((item) => `- ${item.text}`).join('\n')}`)
    .join('\n\n');
}
