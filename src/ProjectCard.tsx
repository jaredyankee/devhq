import type { CSSProperties } from 'react';
import { isStale } from '../lib/rules';
import { PROJECT_COLORS, VISIBILITIES, type ProjectColor, type Visibility } from '../lib/types';
import { api, type ProjectWithEvents } from './api';
import { COLOR_HEX, projectColor, STATUS_STYLE, timeAgo } from './format';

interface Props {
  project: ProjectWithEvents;
  open: boolean;
  onToggle: () => void;
  onChanged: () => void;
}

export function ProjectCard({ project, open, onToggle, onChanged }: Props) {
  const status = STATUS_STYLE[project.status];
  const stale = isStale(project);
  const lastActivity = stale ? `Working · started ${timeAgo(project.workingSince!)}` : timeAgo(project.lastEventAt);
  const milestonesDone = project.milestones.filter((milestone) => milestone.done).length;
  const color = projectColor(project);
  const accentStyle = { '--accent': COLOR_HEX[color] } as CSSProperties;

  async function changeVisibility(visibility: Visibility) {
    await api.setVisibility(project.id, visibility);
    onChanged();
  }

  async function changeColor(newColor: ProjectColor) {
    await api.setColor(project.id, newColor);
    onChanged();
  }

  return (
    <article
      id={`project-${project.id}`}
      className={`card ${project.stage} ${open ? 'open' : ''} ${stale ? 'stale' : ''}`}
      style={accentStyle}
    >
      <button type="button" className="card-header" aria-expanded={open} onClick={onToggle}>
        <span className="avatar" aria-hidden="true">
          {project.name.trim().charAt(0).toUpperCase()}
        </span>
        <span className="card-title">
          <span className="card-name">{project.name}</span>
          <span className="card-summary">{project.summary}</span>
        </span>
        <span className="card-meta">
          <span className="pill" style={{ background: status.background, color: status.color }}>
            <span className="dot" style={{ background: status.color }} aria-hidden="true" />
            {status.label}
          </span>
          <span className="mono muted">{lastActivity}</span>
        </span>
        <span className="chevron" aria-hidden="true" />
      </button>

      {open && (
        <div className="card-body">
          <div className="full-width panel resume-panel">
            <h3>Resume: where it left off</h3>
            <p>{project.resume || 'No notes yet.'}</p>
            {project.links.session && (
              <a className="button primary" href={project.links.session} target="_blank" rel="noreferrer">
                Open session →
              </a>
            )}
          </div>

          {project.waitingOn && (
            <div className="full-width waiting">
              <h3>Waiting on you</h3>
              <p>{project.waitingOn}</p>
            </div>
          )}

          <div className="panel">
            <h3>Next steps</h3>
            {project.nextSteps.length === 0 && <p className="muted">Nothing queued.</p>}
            <ol className="steps">
              {project.nextSteps.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </div>

          {project.milestones.length > 0 && (
            <div className="panel">
              <h3>
                Milestones · {milestonesDone}/{project.milestones.length}
              </h3>
              <progress value={milestonesDone} max={project.milestones.length} />
              <ul className="checklist">
                {project.milestones.map((milestone) => (
                  <li key={milestone.title} className={milestone.done ? 'done' : ''}>
                    <span aria-hidden="true">{milestone.done ? '✓' : '○'}</span> {milestone.title}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {project.metrics.length > 0 && (
            <div className="panel">
              <h3>Metrics</h3>
              <dl className="metrics">
                {project.metrics.map((metric) => (
                  <div key={metric.label}>
                    <dt className="muted">{metric.label}</dt>
                    <dd>{metric.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          <div className="panel">
            <h3>Recent activity</h3>
            {project.events.map((event) => (
              <div key={event.id} className="event">
                <span className="mono muted">{timeAgo(event.at)}</span>
                <span>{event.text}</span>
              </div>
            ))}
          </div>

          <div className="full-width card-footer">
            {project.links.session && <a href={project.links.session} target="_blank" rel="noreferrer">Session</a>}
            {project.links.repo && <a href={project.links.repo} target="_blank" rel="noreferrer">Repo</a>}
            {project.links.deploy && <a href={project.links.deploy} target="_blank" rel="noreferrer">Deploy</a>}
            <div className="color-picker" role="group" aria-label="Card color">
              {PROJECT_COLORS.map((option) => (
                <button
                  key={option}
                  type="button"
                  className="swatch"
                  title={option}
                  aria-label={option}
                  aria-pressed={option === color}
                  style={{ background: COLOR_HEX[option] }}
                  onClick={() => changeColor(option)}
                />
              ))}
            </div>
            <label className="visibility">
              Public page:
              <select value={project.visibility} onChange={(event) => changeVisibility(event.target.value as Visibility)}>
                {VISIBILITIES.map((visibility) => (
                  <option key={visibility} value={visibility}>
                    {visibility[0].toUpperCase() + visibility.slice(1)}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </div>
      )}
    </article>
  );
}
