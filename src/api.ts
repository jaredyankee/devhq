import { decodeEscapes } from '../lib/rules';
import type { Accomplishment, HqEvent, Project, ProjectColor, ResumeDocument, Visibility } from '../lib/types';

export type ProjectWithEvents = Project & { events: HqEvent[] };

const TOKEN_KEY = 'hq-token';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const saveToken = (token: string) => localStorage.setItem(TOKEN_KEY, token);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export class UnauthorizedError extends Error {}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const response = await fetch(path, {
    ...init,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${getToken()}`, ...init.headers },
  });
  if (response.status === 401) throw new UnauthorizedError();
  const body = await response.json();
  if (!response.ok) throw new Error(body.error ?? `Request failed (${response.status})`);
  return body as T;
}

export const api = {
  // Decoding here too fixes text that was stored before the server started cleaning it.
  projects: () => request<{ projects: ProjectWithEvents[] }>('/api/projects').then((body) => decodeEscapes(body.projects)),

  setVisibility: (id: string, visibility: Visibility) =>
    request<Project>('/api/projects', { method: 'PATCH', body: JSON.stringify({ id, visibility }) }),

  setColor: (id: string, color: ProjectColor) =>
    request<Project>('/api/projects', { method: 'PATCH', body: JSON.stringify({ id, color }) }),

  resume: () => request<{ document: ResumeDocument; accomplishments: Accomplishment[] }>('/api/resume'),

  saveResume: (markdown: string) =>
    request<ResumeDocument>('/api/resume', { method: 'PUT', body: JSON.stringify({ markdown }) }),

  review: (id: string, status: 'accepted' | 'rejected', text?: string) =>
    request<Accomplishment>('/api/resume', { method: 'POST', body: JSON.stringify({ id, status, text }) }),
};
