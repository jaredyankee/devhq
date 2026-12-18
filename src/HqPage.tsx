import { useState, type CSSProperties } from 'react';
import { STATUSES } from '../lib/types';
import { api, type ProjectWithEvents } from './api';
import { COLOR_HEX, projectColor, STATUS_STYLE } from './format';
import { ProjectCard } from './ProjectCard';
import { useLoader } from './useLoader';

export function HqPage({ onUnauthorized }: { onUnauthorized: () => void }) {
  const { data: projects, error, reload } = useLoader(api.projects, onUnauthorized);
  const [openId, setOpenId] = useState<string>();

  if (!projects) return <p className="muted">{error ?? 'Loading…'}</p>;

  const active = projects.filter((project) => project.stage === 'project');
  const ideas = projects.filter((project) => project.stage === 'idea');
  const needsYou = projects.filter((project) => project.status === 'needs_decision' || project.status === 'in_review');

  function openProject(id: string) {
    setOpenId(id);
    document.getElementById(`project-${id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const renderCard = (project: ProjectWithEvents) => (
    <ProjectCard
      key={project.id}
      project={project}
      open={openId === project.id}
      onToggle={() => setOpenId(openId === project.id ? undefined : project.id)}
      onChanged={reload}
    />
  );

  return (
    <main className="stack">
      {error && <p className="error">Couldn't refresh: {error}</p>}

      <div className="counts">
        {STATUSES.map((status) => (
          <span key={status} className="count">
            <span className="dot" style={{ background: STATUS_STYLE[status].color }} aria-hidden="true" />
            <strong>{projects.filter((project) => project.status === status).length}</strong>
            <span className="muted">{STATUS_STYLE[status].label}</span>
          </span>
        ))}
      </div>

      {needsYou.length > 0 && (
        <section className="stack-small">
          <h2>Needs you</h2>
          {needsYou.map((project) => (
            <button
              key={project.id}
              type="button"
              className="needs-you"
              style={{ '--accent': COLOR_HEX[projectColor(project)] } as CSSProperties}
              onClick={() => openProject(project.id)}
            >
              <strong>{project.name}</strong>
              <span className="muted grow">{project.waitingOn}</span>
              <span className="pill" style={{ background: STATUS_STYLE[project.status].background, color: STATUS_STYLE[project.status].color }}>
                {STATUS_STYLE[project.status].label}
              </span>
            </button>
          ))}
        </section>
      )}

      <section className="stack-small">
        <h2>Projects</h2>
        {active.length === 0 && <p className="muted">No projects yet. Start a Claude session with the HQ tools connected.</p>}
        {active.map(renderCard)}
      </section>

      {ideas.length > 0 && (
        <section className="stack-small">
          <div className="section-title">
            <h2>Ideas</h2>
            <span className="muted">Becomes a project at its first commit</span>
          </div>
          {ideas.map(renderCard)}
        </section>
      )}
    </main>
  );
}
