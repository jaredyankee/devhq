import { describe, expect, it } from 'vitest';
import { decodeEscapes, isStale, mergeMilestones, resolveEndStatus, RuleError, shouldPromote, toProjectId } from '../lib/rules.js';
import type { Project } from '../lib/types.js';

function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 'demo',
    name: 'Demo',
    stage: 'idea',
    status: 'paused',
    summary: '',
    resume: '',
    nextSteps: [],
    links: {},
    milestones: [],
    metrics: [],
    visibility: 'hidden',
    public: {},
    lastEventAt: '2026-01-01T00:00:00.000Z',
    createdAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('decodeEscapes', () => {
  it('turns literal unicode escapes into characters, in nested values too', () => {
    expect(decodeEscapes('PR #6 \\u2014 Retarget')).toBe('PR #6 — Retarget');
    expect(decodeEscapes({ steps: ['a \\u2192 b'], count: 2 })).toEqual({ steps: ['a → b'], count: 2 });
  });

  it('leaves ordinary text alone', () => {
    expect(decodeEscapes('C:\\path — fine')).toBe('C:\\path — fine');
  });
});

describe('resolveEndStatus', () => {
  it('keeps clean when nothing is left open', () => {
    expect(resolveEndStatus('clean', [])).toBe('clean');
  });

  it('downgrades clean to paused when next steps remain', () => {
    expect(resolveEndStatus('clean', ['Write tests'])).toBe('paused');
  });

  it('downgrades clean to paused when something is waiting on the owner', () => {
    expect(resolveEndStatus('clean', [], 'Pick a name')).toBe('paused');
  });

  it('requires waitingOn for needs_decision and in_review', () => {
    expect(() => resolveEndStatus('needs_decision', [])).toThrow(RuleError);
    expect(() => resolveEndStatus('in_review', [], '   ')).toThrow(RuleError);
    expect(resolveEndStatus('in_review', [], 'PR #3')).toBe('in_review');
  });
});

describe('shouldPromote', () => {
  it('promotes an idea on its first commit', () => {
    expect(shouldPromote(makeProject(), 'commit')).toBe(true);
    expect(shouldPromote(makeProject(), 'note')).toBe(false);
  });

  it('promotes an idea once it has a repo link', () => {
    expect(shouldPromote(makeProject({ links: { repo: 'https://github.com/a/b' } }))).toBe(true);
  });

  it('leaves projects alone', () => {
    expect(shouldPromote(makeProject({ stage: 'project' }), 'commit')).toBe(false);
  });
});

describe('isStale', () => {
  it('flags work running longer than six hours', () => {
    const project = makeProject({ status: 'working', workingSince: '2026-01-01T00:00:00.000Z' });
    expect(isStale(project, new Date('2026-01-01T05:00:00.000Z'))).toBe(false);
    expect(isStale(project, new Date('2026-01-01T07:00:00.000Z'))).toBe(true);
  });
});

describe('mergeMilestones', () => {
  it('keeps the original completion date when the list is re-sent', () => {
    const previous = [{ title: 'Ship v1', done: true, doneAt: '2026-01-01T00:00:00.000Z' }];
    const merged = mergeMilestones(previous, [{ title: 'Ship v1', done: true }, { title: 'Docs', done: true }], 'later');
    expect(merged).toEqual([
      { title: 'Ship v1', done: true, doneAt: '2026-01-01T00:00:00.000Z' },
      { title: 'Docs', done: true, doneAt: 'later' },
    ]);
  });
});

describe('toProjectId', () => {
  it('turns folder names into slugs', () => {
    expect(toProjectId('Dev_HQ ')).toBe('dev-hq');
    expect(() => toProjectId('!!!')).toThrow(RuleError);
  });
});
