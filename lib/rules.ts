import type { EndStatus, EventType, Milestone, Project, Status } from './types.js';

export const STALE_WORKING_HOURS = 6;

export class RuleError extends Error {}

export function toProjectId(input: string): string {
  const id = input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  if (!id) throw new RuleError('Project id must contain at least one letter or number.');
  return id;
}

/**
 * Turns literal escape sequences such as `\u2014` into the characters they
 * stand for. Some clients escape a string twice, and the dashboard would
 * otherwise show the backslash text instead of the dash.
 */
export function decodeEscapes<T>(value: T): T {
  if (typeof value === 'string') {
    return value.replace(/\\u([0-9a-fA-F]{4})/g, (_, hex: string) => String.fromCharCode(parseInt(hex, 16))) as T;
  }
  if (Array.isArray(value)) return value.map(decodeEscapes) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, decodeEscapes(item)])) as T;
  }
  return value;
}

/**
 * Decides which status to store when work ends.
 * `clean` means nothing is left to do, so it is downgraded to `paused`
 * whenever next steps or an open question remain.
 */
export function resolveEndStatus(requested: EndStatus, nextSteps: string[], waitingOn?: string): Status {
  const hasWaitingOn = Boolean(waitingOn?.trim());

  if ((requested === 'needs_decision' || requested === 'in_review') && !hasWaitingOn) {
    throw new RuleError(`Status "${requested}" requires waitingOn: the question or PR the owner needs to look at.`);
  }

  if (requested === 'clean' && (nextSteps.length > 0 || hasWaitingOn)) {
    return 'paused';
  }

  return requested;
}

/** An idea becomes a project at its first commit or once it has a repo. */
export function shouldPromote(project: Project, eventType?: EventType): boolean {
  if (project.stage === 'project') return false;
  return eventType === 'commit' || Boolean(project.links.repo);
}

export function isStale(project: Project, now = new Date()): boolean {
  if (project.status !== 'working' || !project.workingSince) return false;
  const hoursWorking = (now.getTime() - new Date(project.workingSince).getTime()) / 3_600_000;
  return hoursWorking > STALE_WORKING_HOURS;
}

/**
 * Replaces the milestone list while keeping the date each milestone was
 * first marked done, so re-sending the whole list does not reset history.
 */
export function mergeMilestones(previous: Milestone[], incoming: { title: string; done: boolean }[], now: string): Milestone[] {
  return incoming.map(({ title, done }) => {
    const earlier = previous.find((milestone) => milestone.title === title);
    if (!done) return { title, done };
    return { title, done, doneAt: earlier?.doneAt ?? now };
  });
}
