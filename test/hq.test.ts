import { beforeEach, describe, expect, it } from 'vitest';
import { Hq } from '../lib/hq.js';
import { RuleError } from '../lib/rules.js';
import { createMemoryStore } from '../lib/storage.js';

let hq: Hq;

beforeEach(() => {
  hq = new Hq(createMemoryStore());
});

describe('start_work', () => {
  it('creates a hidden idea the first time a project is seen', async () => {
    const project = await hq.startWork({ project: 'Seyona', summary: 'Split agent queues' });
    expect(project).toMatchObject({ id: 'seyona', stage: 'idea', status: 'working', visibility: 'hidden' });
    expect(project.workingSince).toBeDefined();
  });

  it('logs a start event', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Split agent queues' });
    const events = await hq.getEvents('seyona');
    expect(events.map((event) => event.type)).toEqual(['start']);
  });
});

describe('end_work', () => {
  it('stores paused instead of clean when next steps remain, and clears workingSince', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    const project = await hq.endWork({
      project: 'seyona',
      status: 'clean',
      summary: 'Queues split',
      resume: 'Queues are split. Checkout is next.',
      nextSteps: ['Wire checkout'],
    });
    expect(project.status).toBe('paused');
    expect(project.workingSince).toBeUndefined();
  });

  it('rejects needs_decision without waitingOn', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    await expect(
      hq.endWork({ project: 'seyona', status: 'needs_decision', summary: 's', resume: 'r', nextSteps: [] }),
    ).rejects.toThrow(RuleError);
  });

  it('fails for a project that was never started', async () => {
    await expect(
      hq.endWork({ project: 'ghost', status: 'paused', summary: 's', resume: 'r', nextSteps: [] }),
    ).rejects.toThrow(/start_work/);
  });
});

describe('log_event', () => {
  it('promotes an idea to a project on its first commit', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    const project = await hq.logEvent({ project: 'seyona', type: 'commit', text: 'Initial commit' });
    expect(project.stage).toBe('project');
  });

  it('keeps only the last 50 events, newest first', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    for (let index = 0; index < 60; index++) {
      await hq.logEvent({ project: 'seyona', type: 'note', text: `note ${index}` });
    }
    const events = await hq.getEvents('seyona');
    expect(events).toHaveLength(50);
    expect(events[0].text).toBe('note 59');
  });
});

describe('update_project', () => {
  it('sets the project color', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    expect((await hq.getProject('seyona')).color).toBeUndefined();
    const project = await hq.updateProject({ project: 'seyona', color: 'teal' });
    expect(project.color).toBe('teal');
  });

  it('promotes an idea when a repo link is set', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    const project = await hq.updateProject({ project: 'seyona', links: { repo: 'https://github.com/a/seyona' } });
    expect(project.stage).toBe('project');
  });

  it('logs a milestone event when a milestone is first completed', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    await hq.updateProject({ project: 'seyona', milestones: [{ title: 'Beta launch', done: false }] });
    await hq.updateProject({ project: 'seyona', milestones: [{ title: 'Beta launch', done: true }] });
    await hq.updateProject({ project: 'seyona', milestones: [{ title: 'Beta launch', done: true }] });

    const milestoneEvents = (await hq.getEvents('seyona')).filter((event) => event.type === 'milestone');
    expect(milestoneEvents).toHaveLength(1);
  });
});

describe('resume', () => {
  it('holds proposals until the owner reviews them', async () => {
    await hq.startWork({ project: 'seyona', summary: 'Work' });
    const proposal = await hq.proposeAccomplishment({ project: 'seyona', text: 'Cut queue latency by 40%' });
    expect(proposal.status).toBe('proposed');

    await hq.reviewAccomplishment(proposal.id, 'accepted', 'Cut agent queue latency 40% by splitting workers');
    const { accomplishments } = await hq.getResume();
    expect(accomplishments[0]).toMatchObject({
      status: 'accepted',
      text: 'Cut agent queue latency 40% by splitting workers',
    });
  });
});
