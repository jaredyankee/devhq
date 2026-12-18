export const STATUSES = ['working', 'needs_decision', 'in_review', 'paused', 'clean'] as const;
export type Status = (typeof STATUSES)[number];

export const END_STATUSES = ['needs_decision', 'in_review', 'paused', 'clean'] as const;
export type EndStatus = (typeof END_STATUSES)[number];

export const VISIBILITIES = ['hidden', 'washed', 'shown'] as const;
export type Visibility = (typeof VISIBILITIES)[number];

/** Accent colors a project can use on the dashboard. The hex values live in src/format.ts. */
export const PROJECT_COLORS = ['blue', 'indigo', 'violet', 'pink', 'red', 'orange', 'amber', 'green', 'teal', 'slate'] as const;
export type ProjectColor = (typeof PROJECT_COLORS)[number];

export const EVENT_TYPES = ['start', 'end', 'commit', 'pr_opened', 'pr_merged', 'deploy', 'milestone', 'note'] as const;
export type EventType = (typeof EVENT_TYPES)[number];

/** Event types Claude logs directly; `start` and `end` come from start_work and end_work. */
export const LOGGABLE_EVENT_TYPES = ['commit', 'pr_opened', 'pr_merged', 'deploy', 'milestone', 'note'] as const;

export type Stage = 'idea' | 'project';

export interface Links {
  repo?: string;
  deploy?: string;
  session?: string;
}

export interface Milestone {
  title: string;
  done: boolean;
  doneAt?: string;
}

export interface Metric {
  label: string;
  value: string;
}

export interface PublicFields {
  name?: string;
  blurb?: string;
  now?: string;
}

export interface Project {
  id: string;
  name: string;
  /** Unset until Claude or the owner picks one; the dashboard then falls back to a color derived from the id. */
  color?: ProjectColor;
  stage: Stage;
  status: Status;
  summary: string;
  resume: string;
  nextSteps: string[];
  waitingOn?: string;
  links: Links;
  milestones: Milestone[];
  metrics: Metric[];
  visibility: Visibility;
  public: PublicFields;
  workingSince?: string;
  lastEventAt: string;
  createdAt: string;
}

export interface HqEvent {
  id: string;
  projectId: string;
  at: string;
  type: EventType;
  text: string;
  publicText?: string;
  sessionUrl?: string;
}

export type AccomplishmentStatus = 'proposed' | 'accepted' | 'rejected';

export interface Accomplishment {
  id: string;
  projectId: string;
  text: string;
  impact?: string;
  status: AccomplishmentStatus;
  proposedAt: string;
  reviewedAt?: string;
}

export interface ResumeDocument {
  markdown: string;
  updatedAt?: string;
}
