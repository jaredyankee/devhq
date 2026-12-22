import { decodeEscapes, mergeMilestones, resolveEndStatus, RuleError, shouldPromote, toProjectId } from './rules.js';
import type { KeyValueStore } from './storage.js';
import type {
  Accomplishment,
  EndStatus,
  EventType,
  HqEvent,
  Links,
  Metric,
  Project,
  ProjectColor,
  PublicFields,
  ResumeDocument,
  Stage,
  Visibility,
} from './types.js';

const EVENTS_KEPT_PER_PROJECT = 50;
const RESUME_DOCUMENT_KEY = 'resume/document.json';
const ACCOMPLISHMENTS_KEY = 'resume/accomplishments.json';

const projectKey = (id: string) => `projects/${id}.json`;
const eventsKey = (id: string) => `events/${id}.json`;

export interface StartWorkInput {
  project: string;
  summary: string;
  sessionUrl?: string;
  name?: string;
}

export interface LogEventInput {
  project: string;
  type: EventType;
  text: string;
  publicText?: string;
  sessionUrl?: string;
}

export interface EndWorkInput {
  project: string;
  status: EndStatus;
  summary: string;
  resume: string;
  nextSteps: string[];
  waitingOn?: string;
  public?: Pick<PublicFields, 'blurb' | 'now'>;
  metrics?: Metric[];
}

export interface UpdateProjectInput {
  project: string;
  name?: string;
  color?: ProjectColor;
  links?: Links;
  stage?: Stage;
  milestones?: { title: string; done: boolean }[];
  metrics?: Metric[];
}

export interface ProposeAccomplishmentInput {
  project: string;
  text: string;
  impact?: string;
}

/**
 * All reads and writes go through here, so the status rules are enforced
 * the same way for the MCP tools and the dashboard.
 */
export class Hq {
  constructor(private store: KeyValueStore) {}

  async listProjects(): Promise<Project[]> {
    const keys = await this.store.list('projects/');
    const projects = await Promise.all(keys.map((key) => this.store.get<Project>(key)));
    return projects
      .filter((project): project is Project => project !== null)
      .sort((a, b) => b.lastEventAt.localeCompare(a.lastEventAt));
  }

  async getProject(id: string): Promise<Project> {
    const project = await this.store.get<Project>(projectKey(toProjectId(id)));
    if (!project) throw new RuleError(`No project "${id}". Call start_work to create it.`);
    return project;
  }

  async getEvents(id: string, limit = EVENTS_KEPT_PER_PROJECT): Promise<HqEvent[]> {
    const events = (await this.store.get<HqEvent[]>(eventsKey(toProjectId(id)))) ?? [];
    return events.slice(-limit).reverse();
  }

  async getContext(id: string) {
    const project = await this.getProject(id);
    const recentEvents = await this.getEvents(project.id, 10);
    return { project, recentEvents };
  }

  async startWork(rawInput: StartWorkInput): Promise<Project> {
    const input = decodeEscapes(rawInput);
    const id = toProjectId(input.project);
    const now = new Date().toISOString();
    const existing = await this.store.get<Project>(projectKey(id));

    const project: Project = existing ?? {
      id,
      name: input.name?.trim() || input.project.trim(),
      stage: 'idea',
      status: 'working',
      summary: '',
      resume: '',
      nextSteps: [],
      links: {},
      milestones: [],
      metrics: [],
      visibility: 'hidden',
      public: {},
      lastEventAt: now,
      createdAt: now,
    };

    if (input.name?.trim()) project.name = input.name.trim();
    if (input.sessionUrl) project.links.session = input.sessionUrl;
    project.status = 'working';
    project.summary = input.summary;
    project.workingSince = now;

    await this.appendEvent(project, { type: 'start', text: input.summary, sessionUrl: input.sessionUrl });
    return this.getProject(id);
  }

  async logEvent(rawInput: LogEventInput): Promise<Project> {
    const input = decodeEscapes(rawInput);
    const project = await this.getProject(input.project);
    if (shouldPromote(project, input.type)) project.stage = 'project';
    await this.appendEvent(project, input);
    return this.getProject(project.id);
  }

  async endWork(rawInput: EndWorkInput): Promise<Project> {
    const input = decodeEscapes(rawInput);
    const project = await this.getProject(input.project);
    const waitingOn = input.waitingOn?.trim() || undefined;

    project.status = resolveEndStatus(input.status, input.nextSteps, waitingOn);
    project.summary = input.summary;
    project.resume = input.resume;
    project.nextSteps = input.nextSteps;
    project.waitingOn = waitingOn;
    project.workingSince = undefined;
    if (input.public) project.public = { ...project.public, ...input.public };
    if (input.metrics) project.metrics = input.metrics;

    await this.appendEvent(project, { type: 'end', text: input.summary });
    return this.getProject(project.id);
  }

  async updateProject(rawInput: UpdateProjectInput): Promise<Project> {
    const input = decodeEscapes(rawInput);
    const project = await this.getProject(input.project);
    const now = new Date().toISOString();

    if (input.name?.trim()) project.name = input.name.trim();
    if (input.color) project.color = input.color;
    if (input.links) project.links = { ...project.links, ...input.links };
    if (input.stage) project.stage = input.stage;
    if (input.metrics) project.metrics = input.metrics;

    const newlyDone: string[] = [];
    if (input.milestones) {
      const merged = mergeMilestones(project.milestones, input.milestones, now);
      for (const milestone of merged) {
        const wasDone = project.milestones.some((m) => m.title === milestone.title && m.done);
        if (milestone.done && !wasDone) newlyDone.push(milestone.title);
      }
      project.milestones = merged;
    }

    if (shouldPromote(project)) project.stage = 'project';

    await this.saveProject(project);
    for (const title of newlyDone) {
      await this.appendEvent(project, { type: 'milestone', text: `Milestone reached: ${title}` });
    }
    return this.getProject(project.id);
  }

  /** Dashboard only. Never exposed as an MCP tool. */
  async setVisibility(id: string, visibility: Visibility, publicFields?: PublicFields): Promise<Project> {
    const project = await this.getProject(id);
    project.visibility = visibility;
    if (publicFields) project.public = { ...project.public, ...publicFields };
    await this.saveProject(project);
    return project;
  }

  /** Dashboard: the owner picks a card color. Claude sets it through update_project. */
  async setColor(id: string, color: ProjectColor): Promise<Project> {
    const project = await this.getProject(id);
    project.color = color;
    await this.saveProject(project);
    return project;
  }

  async getResume() {
    const document = (await this.store.get<ResumeDocument>(RESUME_DOCUMENT_KEY)) ?? { markdown: '' };
    const accomplishments = await this.getAccomplishments();
    return { document, accomplishments };
  }

  async setResumeDocument(markdown: string): Promise<ResumeDocument> {
    const document = { markdown, updatedAt: new Date().toISOString() };
    await this.store.set(RESUME_DOCUMENT_KEY, document);
    return document;
  }

  async proposeAccomplishment(rawInput: ProposeAccomplishmentInput): Promise<Accomplishment> {
    const input = decodeEscapes(rawInput);
    const project = await this.getProject(input.project);
    const accomplishment: Accomplishment = {
      id: crypto.randomUUID(),
      projectId: project.id,
      text: input.text.trim(),
      impact: input.impact?.trim() || undefined,
      status: 'proposed',
      proposedAt: new Date().toISOString(),
    };
    const all = await this.getAccomplishments();
    await this.store.set(ACCOMPLISHMENTS_KEY, [...all, accomplishment]);
    return accomplishment;
  }

  /** Dashboard only: the owner accepts (optionally rewording) or rejects a proposal. */
  async reviewAccomplishment(id: string, status: 'accepted' | 'rejected', text?: string): Promise<Accomplishment> {
    const all = await this.getAccomplishments();
    const accomplishment = all.find((item) => item.id === id);
    if (!accomplishment) throw new RuleError(`No accomplishment "${id}".`);
    accomplishment.status = status;
    accomplishment.reviewedAt = new Date().toISOString();
    if (text?.trim()) accomplishment.text = text.trim();
    await this.store.set(ACCOMPLISHMENTS_KEY, all);
    return accomplishment;
  }

  private async getAccomplishments(): Promise<Accomplishment[]> {
    return (await this.store.get<Accomplishment[]>(ACCOMPLISHMENTS_KEY)) ?? [];
  }

  private async saveProject(project: Project): Promise<void> {
    await this.store.set(projectKey(project.id), project);
  }

  /** Records an event and saves the project with its new `lastEventAt`. */
  private async appendEvent(project: Project, event: Omit<HqEvent, 'id' | 'projectId' | 'at'>): Promise<void> {
    const at = new Date().toISOString();
    const events = (await this.store.get<HqEvent[]>(eventsKey(project.id))) ?? [];
    events.push({ ...event, id: crypto.randomUUID(), projectId: project.id, at });
    await this.store.set(eventsKey(project.id), events.slice(-EVENTS_KEPT_PER_PROJECT));

    project.lastEventAt = at;
    await this.saveProject(project);
  }
}
