import { RuleError } from './rules.js';

export function json(data: unknown, status = 200): Response {
  return Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
}

/** Turns rule violations into 400s; anything else is a real server error. */
export async function handle(work: () => Promise<Response>): Promise<Response> {
  try {
    return await work();
  } catch (error) {
    if (error instanceof RuleError) return json({ error: error.message }, 400);
    throw error;
  }
}
