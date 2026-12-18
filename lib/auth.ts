import { createHash, timingSafeEqual } from 'node:crypto';

const digest = (value: string) => createHash('sha256').update(value).digest();

/**
 * Checks the request's Bearer token against HQ_TOKEN in constant time.
 * Both sides are hashed first so their lengths always match.
 */
export function isAuthorized(request: Request, expectedToken = process.env.HQ_TOKEN): boolean {
  if (!expectedToken) return false;
  const header = request.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  return timingSafeEqual(digest(match[1].trim()), digest(expectedToken));
}

export function unauthorized(): Response {
  return new Response('Unauthorized', { status: 401 });
}
