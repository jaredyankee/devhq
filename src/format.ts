import type { Status } from '../lib/types';

export const STATUS_STYLE: Record<Status, { label: string; background: string; color: string }> = {
  working: { label: 'Working', background: '#E6F0FF', color: '#1F4FB8' },
  needs_decision: { label: 'Needs decision', background: '#FFEBD9', color: '#9A4300' },
  in_review: { label: 'In review', background: '#EFE7FF', color: '#5B34B0' },
  paused: { label: 'Paused', background: '#FFF4CC', color: '#7A5A00' },
  clean: { label: 'Clean', background: '#E3F5E8', color: '#1E6B3A' },
};

export function timeAgo(iso: string, now = Date.now()): string {
  const minutes = Math.floor((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 14) return `${days}d ago`;
  return `${Math.floor(days / 7)}w ago`;
}
